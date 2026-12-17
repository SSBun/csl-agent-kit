import { getMarkdownTheme, type Theme } from "@earendil-works/pi-coding-agent";
import { Markdown, visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";
import type { Task } from "./current-plan.ts";
import { badgeWidth, running, stateStyle, statusBadge } from "./task-dag.ts";

type Node = Task["nodes"][number];
type Block = { node: Node; name: string; state: string; start?: string; end?: string; waiting?: string;
	progress?: Task["progress"]; review?: string; result?: string; reason?: string; refs: string[] };
const safe = (s: string) => s.replace(/[\x00-\x1f\x7f-\x9f]/g, " ");
const prose = (s: string) => s.replace(/\r\n?/g, "\n").replaceAll("\t", "    ").replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, " ");
const reference = (e: Task["executions"][number]) => `Plan ${e.planRevision} · ${e.nodeId ?? "Task"} · ${e.provider} · ${e.executionId}`;

export function executionData(t: Task, children: Map<string, Task>) {
	const refs = new Map(t.nodes.map(n => [n.id, [] as string[]]));
	const other: string[] = [];
	for (const e of t.executions) {
		const local = e.planRevision === t.planRevision && e.nodeId ? refs.get(e.nodeId) : undefined;
		(local ?? other).push(reference(e));
	}
	const counts = new Map<string, number>();
	const blocks: Block[] = t.nodes.map((node, i) => {
		const child = node.taskId ? children.get(node.taskId) : undefined;
		const state = node.status.replaceAll("_", " ");
		counts.set(state, (counts.get(state) ?? 0) + 1);
		const waiting = node.waitingFor?.length ? `Waiting for ${node.waitingFor.join(", ")}` : undefined;
		const review = child?.review;
		return { node, state, name: `${node.taskId ? "Task" : "Step"} ${i + 1}  ${node.title}`,
			start: node.startedAt ?? child?.startedAt, end: node.finishedAt ?? child?.completedAt,
			waiting, reason: node.reason !== waiting ? node.reason : undefined,
			result: node.result ?? (state === "completed" ? child?.summary : undefined),
			progress: child?.progress.total && state !== "completed" ? child.progress : undefined,
			review: state === "in review" && review ? [review.grade, review.status,
				child.reviewLedger && `${child.reviewLedger.entries.length} open findings`].filter(Boolean).join(" · ") : undefined,
			refs: refs.get(node.id)! };
	});
	const summary = [`${blocks.length} ${blocks.length === 1 ? "node" : "nodes"}`, ...Array.from(counts, ([s, count]) => `${count} ${s}`)].join(" · ");
	const markdown = [summary];
	for (const b of blocks) markdown.push(`## ${b.name} · ${b.state} · ${b.node.id}`, [b.start, b.end].filter(Boolean).join(" → "),
		b.waiting ?? "", b.reason ?? "", b.result ?? "", b.progress ? `${b.progress.completed}/${b.progress.total} steps` : "", b.review ?? "", ...b.refs);
	if (other.length) markdown.push("## Other execution references", ...other);
	return { title: t.title, summary, blocks, other, markdown };
}

function timeLine(b: Block, now: number) {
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

type Line = { text: string; badge?: string };
export function executionLayout(data: ReturnType<typeof executionData>, width: number, theme: Theme) {
	const inner = Math.max(2, width - 3);
	const wrap = (text: string, size = inner) => wrapTextWithAnsi(safe(text), Math.max(2, size));
	const lines: Line[] = [];
	const muted = (s: string) => theme.fg("muted", s);
	for (const s of wrap(data.title, width)) lines.push({ text: theme.bold(s) });
	for (const s of wrap(data.summary, width)) lines.push({ text: muted(s) });
	const now = Date.now();
	for (const b of data.blocks) {
		lines.push({ text: "" });
		const rail = theme.fg(stateStyle(b.state, 0)[1], "▌") + " ";
		const add = (s: string, badge?: string) => lines.push({ text: rail + s, badge });
		const meta = (s: string) => { for (const part of wrap(s)) add(muted(part)); };
		const header = wrap(b.name);
		if (visibleWidth(header.at(-1)!) + badgeWidth(b.state) + 2 > inner) header.push("");
		header.forEach((s, i) => add(theme.bold(s), i === header.length - 1 ? b.state : undefined));
		const time = timeLine(b, now);
		if (time) meta(time);
		if (b.waiting) meta(b.waiting);
		function body(label: string, text: string) {
			add(""); add(theme.bold(label));
			try {
				const rows = new Markdown(prose(text), 0, 0, getMarkdownTheme()).render(inner);
				for (const row of rows) add(row);
			} catch {
				for (const part of wrap(text)) add(part);
			}
		}
		if (b.reason) body(b.state === "blocked" ? "Blocker" : "Reason", b.reason);
		if (b.result) body("Result", b.result);
		if (b.progress) {
			const { completed, total } = b.progress;
			const count = `${completed}/${total} steps`;
			const length = Math.min(18, inner - count.length - 2);
			const filled = Math.max(0, Math.min(length, Math.round(length * completed / total)));
			add(""); add(theme.bold("Progress"));
			add(length >= 5 ? theme.fg("accent", "█".repeat(filled)) + muted("░".repeat(length - filled)) + "  " + count : count);
		}
		if (b.review) body("Review", b.review);
		for (const ref of b.refs) meta(ref);
	}
	if (data.other.length) {
		lines.push({ text: "" }, ...wrap("Other execution references").map(s => ({ text: theme.bold(s) })));
		for (const ref of data.other) for (const part of wrap(ref)) lines.push({ text: muted(part) });
	}
	return lines;
}
export function paintExecution(line: Line, frame: number, theme: Theme) {
	return line.text + (line.badge ? `  ${statusBadge(line.badge, frame, theme)}` : "");
}
