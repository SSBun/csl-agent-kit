import type { ExtensionAPI, ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import type { AssessmentInput } from "./guard-goal.ts";
import { SessionRuns } from "./subagent-runtime.ts";

// Guard owns the result. Keep it out of the parent chat delivery queue and
// never reuse a conversation or accept a report from an unrelated run.
export async function assessWithEvaluator(
	ctx: ExtensionToolContext,
	thinking: ReturnType<ExtensionAPI["getThinkingLevel"]>,
	input: AssessmentInput,
	signal: AbortSignal,
) {
	signal.throwIfAborted();
	const runs = new SessionRuns();
	try {
		const run = await runs.spawn(
			ctx,
			thinking,
			{
				role: "evaluator",
				task: "Assess the original goal against the current task snapshot.",
				directories: ["."],
				panelTaskId: input.taskId,
				input,
			},
			signal,
		);
		const result = await runs.wait(run.runId, signal);
		signal.throwIfAborted();
		if (result.status !== "completed" || !("output" in result) || !result.output)
			throw Error(`Evaluator ${result.status}: ${"error" in result ? result.error : "no complete report"}`);
		return { ...JSON.parse(result.output), runId: run.runId, model: run.model };
	} finally {
		runs.shutdown();
	}
}
