import type { AgentRole } from "./subagent-registry.ts";
import { rolePrompt } from "./subagent-roles.ts";
import { workspaceTools, evidence } from "./subagent-workspace.ts";
import { store } from "./task-store.ts";
import { evaluate, progressSeq, reportSchema, type AssessmentInput } from "./guard-goal.ts";
export { evaluationRequest } from "./guard-goal.ts";

// The host supplies the task snapshot. A caller cannot submit substitute evidence.
export const evaluatorPlan: AgentRole["plan"] = ({ input, files, directories }) => {
	const request = input as AssessmentInput;
	return {
		taskId: request.taskId,
		title: "Goal evaluation",
		async prepare({ ctx, signal }) {
			const access = await workspaceTools(ctx, files, directories, signal, true);
			function current() {
				const task = store(ctx.cwd, "context", "task", request.taskId, { verifyChildren: true });
				if (
					task.version !== request.taskVersion || progressSeq(task) !== request.progressSeq ||
					(task.status === "completed") !== (request.phase === "final") ||
					task.hold ||
					task.stale?.length ||
					task.topicCurrent === false
				)
					throw Error("Stale goal evidence");
				return task;
			}
			const t = current();
			const snapshot = {
				targets: t.targets,
				stages: t.nodes,
				results: t.results,
				verification: t.verification,
				artifacts: t.deliverables,
				review: t.review?.feedback?.checks,
				summary: t.summary,
			};
			const reviewed = (t.review?.files ?? []).map((entry: { file: string }) => entry.file);
			if (JSON.stringify({ snapshot, reviewed }).length > 80000) throw Error("Goal evidence exceeds input budget");
			function check() {
				current();
				access.checkDirectories();
				evidence.verifyAccess(ctx.cwd, [...access.observed.values()]);
			}
			return {
				prompt: rolePrompt("evaluator"),
				tools: access.tools,
				input: { request, snapshot, reviewed, files, directories, schema: reportSchema },
				validation: {
					check,
					finalize(text) {
						try {
							check();
							const { report } = evaluate(request, JSON.parse(text));
							for (const item of [...report.criteria, ...report.gaps, ...report.resolved]) {
								for (const { source } of item.evidence) {
									if (access.inspected.has(source)) continue;
									if (source === "verification" && t.verification?.status === "passed" && t.verification.evidence)
										continue;
									if (source === "results" && Object.keys(t.results ?? {}).length) continue;
									if (
										("reason" in item || ("status" in item && item.status !== "passed")) &&
										((source === "targets" && t.targets?.length) || (source === "stages" && t.nodes?.length))
									)
										continue;
									throw Error("Unverified evidence source");
								}
							}
							if (
								report.verdict === "achieved" &&
								reviewed.length &&
								!reviewed.some((file: string) => access.inspected.has(file))
							)
								throw Error("Unverified evidence source: inspect the reviewed work");
							return { output: JSON.stringify({ report, observations: [...access.observed.values()] }) };
						} catch (error) {
							return { error: `Invalid evaluation: ${String(error)}` };
						}
					},
				},
			};
		},
	};
};
