import { checkpointDetails, checkpointQuantity } from "./task-checkpoint.ts";
import type { Task } from "./current-plan.ts";
import type { AgentActivity } from "./workspace-preview.ts";

export type StepRow = { nodeId?: string; activity?: string; historical?: boolean; id: string; title: string; state: string; meta: string; details: string[]; depth: number };
const text = (s: string) =>
	s
		.replace(/[\x00-\x1f\x7f-\x9f]/g, " ")
		.replace(/\s+/g, " ")
		.trim();

export function stepRows(
	root: Task,
	children: Map<string, Task>,
	agents: AgentActivity[],
	duration: (start?: string, end?: string) => string,
) {
	const rows: StepRow[] = [];
	const seen = new Set<string>();
	const byId = new Map(agents.map((a) => [a.id, a]));
	function visit(t: Task, depth: number, parentNode?: string) {
		if (seen.has(t.id)) return;
		seen.add(t.id);
		const previous = t.revisions?.at(-1);
		const prior = new Set((previous?.graph?.nodes ?? previous?.steps ?? []).map((n) => n.id));
		const linked = new Set(t.executions.map(e => e.executionId));
		const reports = [...(t.reports ?? []), ...(t.review?.feedback ? [t.review.feedback] : [])];
		function run(id: string, level: number, provider?: string, revision?: number, scope?: string, nodeId = parentNode) {
			const candidate = byId.get(id);
			const agent = !candidate?.taskId || candidate.taskId === t.id ? candidate : undefined;
			const report = reports.find((r) => r.runId === id);
			const state = agent?.status ?? "unavailable";
			const title = [
				revision && revision !== t.planRevision && `Plan v${revision}`,
				agent?.role ?? (report ? "reviewer" : provider),
				agent?.title || (report ? `Report ${reports.indexOf(report) + 1} · ${report.outcome}` : id),
			]
				.filter(Boolean)
				.join(" · ");
			const details = [id, scope, report?.model, report?.outcome, agent && `Turns ${agent.turns}`, agent?.tool, provider].filter(
				(s): s is string => !!s,
			);
			rows.push({
				id: `run:${JSON.stringify([t.id, provider, scope, id])}`,
				depth: level, nodeId, historical: revision !== undefined && revision !== t.planRevision,
				activity: agent?.tool && text(agent.tool),
				title: text(title),
				state: text(state),
				meta: text(state.replaceAll("_", " ")),
				details: details.map(text),
			});
		}
		const attached = new Set<Task["executions"][number]>();
		for (const n of t.nodes) {
			const child = n.taskId && children.get(n.taskId);
			const title = `${n.taskId ? "Task · " : ""}${n.title}`;
			const elapsed =
				n.finishedAt || (!t.hold && ["in_progress", "running", "in_review"].includes(n.status))
					? duration(n.startedAt, n.finishedAt)
					: "";
			const meta = [previous && !prior.has(n.id) && "+ Added", n.status.replaceAll("_", " "),
				n.checkpoint && checkpointQuantity(n.checkpoint.progress, n.checkpoint.unit), elapsed]
				.filter(Boolean)
				.join(" · ");
			const details = [
				n.id,
				n.taskId,
				n.taskId && !child && "Child details unavailable",
				n.reason,
				n.waitingFor?.length && `Waiting for ${n.waitingFor.join(", ")}`,
				n.result || (child && child.summary),
				...(n.checkpoint ? checkpointDetails(n.checkpoint) : []),
				n.startedAt && `Started ${n.startedAt}`,
				n.finishedAt && `Finished ${n.finishedAt}`,
			].filter((s): s is string => !!s);
			rows.push({
				id: t === root ? `node:${n.id}` : `node:${t.id}:${n.id}`,
				depth, nodeId: parentNode ?? n.id,
				activity: n.reason || n.checkpoint?.activity || n.checkpoint?.summary,
				title: text(title),
				state: n.status,
				meta,
				details: details.map(text),
			});
			for (const e of t.executions)
				if (e.planRevision === t.planRevision && e.nodeId === n.id) {
					attached.add(e);
					run(e.executionId, depth + 1, e.provider, e.planRevision, e.scope, parentNode ?? n.id);
				}
			if (child) visit(child, depth + 1, parentNode ?? n.id);
		}
		for (const e of t.executions)
			if (!attached.has(e)) run(e.executionId, depth, e.provider, e.planRevision, e.scope);
		for (const report of reports)
			if (!linked.has(report.runId) && byId.get(report.runId)?.taskId !== t.id) run(report.runId, depth);
		for (const a of agents) if (a.taskId === t.id && !linked.has(a.id)) run(a.id, depth);
	}
	visit(root, 1);
	return rows;
}
