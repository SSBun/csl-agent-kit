import { progressDetails } from "./task-progress.ts";
import { route, running } from "./task-dag.ts";
import type { Task } from "./current-plan.ts";


type Node = Task["nodes"][number];
type Block = { node: Node; flow: ReturnType<typeof route>[number]; progressLines: string[]; state: string; start?: string; end?: string; waiting?: string;
	progress?: Task["progress"]; review?: string; result?: string; reason?: string; refs: string[] };
const reference = (e: Task["executions"][number]) => `Plan ${e.planRevision} · ${e.nodeId ?? "Task"} · ${e.provider} · ${e.executionId}`;

export function executionData(t: Task, children: Map<string, Task>, notice?: string) {
	const refs = new Map(t.nodes.map(n => [n.id, [] as string[]]));
	const other: string[] = [];
	for (const e of t.executions) {
		const local = e.planRevision === t.planRevision && e.nodeId ? refs.get(e.nodeId) : undefined;
		(local ?? other).push(reference(e));
	}
	const counts = new Map<string, number>();
	const flows = route(t.nodes.map(n => n.id), t.edges, !t.graphHash);
	const blocks: Block[] = t.nodes.map((node, i) => {
		const child = node.taskId ? children.get(node.taskId) : undefined;
		const state = node.status.replaceAll("_", " ");
		counts.set(state, (counts.get(state) ?? 0) + 1);
		const waiting = node.waitingFor?.length ? `Waiting for ${node.waitingFor.join(", ")}` : undefined;
		const review = child?.review;
		return { node, state, flow: flows[i], progressLines: node.progress ? progressDetails(node.progress) : [],
			start: node.startedAt ?? child?.startedAt, end: node.finishedAt ?? child?.completedAt,
			waiting, reason: node.reason !== waiting ? node.reason : undefined,
			result: node.result ?? (state === "completed" ? child?.summary : undefined),
			progress: child?.progress.total && state !== "completed" ? child.progress : undefined,
			review: state === "in review" && review ? [review.status,
				child.reviewLedger && `${child.reviewLedger.entries.length} open findings`].filter(Boolean).join(" · ") : undefined,
			refs: refs.get(node.id)! };
	});
	const summary = Array.from(counts, ([s, count]) => `${count} ${s}`).join(" · ");
	return { atomicReason: t.atomicReason, title: t.title, notice, summary, blocks, other, revision: t.planRevision, progress: t.progress,
		state: t.status.replaceAll("_", " "), start: t.startedAt, end: t.completedAt ?? (t.status === "cancelled" ? t.updatedAt : undefined),
		revisions: t.revisions?.length ?? 0, graph: !!t.graphHash };
}

export function timeLine(b: Pick<Block, "start" | "end" | "state">, now: number) {
	const start = Date.parse(b.start ?? ""), end = Date.parse(b.end ?? "");
	if (!Number.isFinite(start)) return "";
	const pad = (n: number) => String(n).padStart(2, "0");
	const date = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
	const showDate = date(new Date(start)) !== date(new Date(now)) || (Number.isFinite(end) && date(new Date(start)) !== date(new Date(end)));
	const format = (ms: number) => {
		const d = new Date(ms);
		return (showDate ? date(d) + " " : "") + `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
	};
	const finished = Number.isFinite(end) && end >= start;
	const range = finished ? `${format(start)} → ${format(end)}` : `Started ${format(start)}`;
	if (!finished && (!running(b.state) || start > now)) return range;
	const seconds = Math.floor(((finished ? end : now) - start) / 1000);
	return `${range} · ${seconds >= 3600 ? `${Math.floor(seconds / 3600)}h ` : ""}${seconds >= 60 ? `${Math.floor(seconds / 60) % 60}m ` : ""}${seconds % 60}s`;
}

export type PlanData = ReturnType<typeof executionData>;
