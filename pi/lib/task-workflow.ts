import type { Theme } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";
import type { Task } from "./current-plan.ts";
import { stateStyle } from "./task-dag.ts";
import { stepRows } from "./task-steps.ts";
import { columns, type AgentActivity } from "./workspace-preview.ts";

export type OverviewAction = { section: "Plan"; node?: string } | { section: "Review" | "Results"; verification?: boolean }
	| { file: number } | { tab: number; key: string };
type Entry = {
	id: string; title: string; state?: string; meta?: string; action?: OverviewAction;
	open?: boolean; details?: string[]; children?: Entry[]; preview?: string;
};
const clean = (s: string) => s.replace(/[\x00-\x1f\x7f-\x9f]/g, " ").replace(/\s+/g, " ").trim();
const join = (...parts: (string | number | undefined | false)[]) => parts.filter(v => v !== undefined && v !== false && v !== "").join(" · ");
const active = (s: string) => ["in_progress", "in_review", "running", "queued"].includes(s);
const attention = (s: string) => ["blocked", "paused", "needs reply", "failed", "timed_out", "interrupted", "limit_reached"].includes(s);
function elapsed(start?: string, end?: string) {
	if (!start) return "";
	const seconds = Math.floor(((end ? Date.parse(end) : Date.now()) - Date.parse(start)) / 1000);
	if (!Number.isFinite(seconds) || seconds < 0) return "";
	return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}
const plan = (node?: string): OverviewAction => ({ section: "Plan", node });
const results: OverviewAction = { section: "Results" };
const link = (key: string, tab = 0): OverviewAction => ({ tab, key });
function targets(t: Task): Entry[] {
	return t.targets.map(a => {
		const value = Object.hasOwn(t.results ?? {}, a.id) ? t.results?.[a.id] : undefined;
		const details = (a.acceptanceCriteria ?? []).map(c => `• ${c}`);
		if (typeof value === "string") details.push(value);
		else if (value) {
			details.push(value.summary);
			for (const e of value.evidence) details.push(join(e.kind, e.command, e.exitCode !== undefined && `exit ${e.exitCode}`, e.deliverableId, e.observed, e.criteria?.join(", ")));
			details.push(...value.limitations ?? []);
		}
		return { id: `target:${a.id}`, title: a.description, state: value ? "completed" : "pending",
			details: [`${a.id} · ${value ? "Evidence recorded" : "Pending evidence"}`, ...details] };
	});
}
function quality(t: Task, count: number): Entry[] {
	const gate = t.review, findings = t.reviewLedger?.entries ?? [];
	const exempt = gate?.status === "not_required" || (gate?.status === "passed" && !t.required && gate.grade !== "R2");
	const skipped = exempt || gate?.status === "skipped";
	const runningReview = t.status === "in_review" && !gate?.feedback && !findings.length && !skipped && gate?.status !== "passed";
	const state = gate?.feedback ? "ready" : findings.length ? "blocked" : skipped ? "skipped" : gate?.status === "passed" ? "completed" : runningReview ? "in_review" : gate?.status ?? "pending";
	const review = gate?.feedback ? "Awaiting confirmation" : findings.length ? `${findings.length} open` : exempt ? "Not required" : skipped ? "Skipped" : state === "completed" ? "Passed" : runningReview ? "In review" : gate?.status ?? (t.required ? "Required" : "Undetermined");
	const checks = t.verification;
	return [
		{ id: "check", title: "Target evidence", state: count === t.targets.length ? "completed" : "pending", meta: `${count}/${t.targets.length}`, action: count ? results : undefined },
		{ id: "review", title: "Independent review", state, meta: join(gate?.grade, review), action: { section: "Review" },
			details: [gate?.reason, gate?.feedback?.outcome, ...findings.map(f => f.finding), ...(t.reports ?? []).map((r,i) => `Report ${i+1} · ${r.outcome}`)].filter((s): s is string => !!s) },
		{ id: "verify", title: "Verification", state: checks ? "completed" : "pending", meta: checks ? "Passed" : "Pending",
			action: checks && { section: "Results", verification: true }, details: checks && [checks.evidence, ...(checks.checks ?? []).map(c => join(c.status, c.name, c.observed)), ...checks.limitations ?? []] },
	];
}

export function workflowData(task: Task, warning?: string, children = new Map<string, Task>(), agents: AgentActivity[] = []) {
	const terminal = ["completed", "cancelled"].includes(task.status);
	const t = task;
	const { total, completed } = t.progress;
	const rows: Entry[] = [];
	const goals = targets(t);
	const answers = goals.filter(a => a.state === "completed").length;
	const checks = quality(t, answers);
	const steps = stepRows(t, children, agents, elapsed);
	const activity: Entry[] = [], urgent: Entry[] = [];
	for (const step of steps) {
		if (step.historical || (terminal && !(step.id.startsWith("run:") && (active(step.state) || step.state === "needs reply")))) continue;
		if (active(step.state) || attention(step.state)) {
			const issue = attention(step.state);
			const action = step.nodeId ? plan(step.nodeId) : undefined;
			(issue ? urgent : activity).push({ ...step, preview: step.activity, action });
		}
	}
	const needsAttention = !!warning || urgent.length > 0 || attention(t.status) || t.status === "cancelled";
	const transition = t.status === "blocked" ? "task.block" : t.status === "paused" ? "task.pause" : undefined;
	const index = transition ? t.timeline?.findLastIndex(e => e.type === transition) : undefined;
	const prior = index && index > 0 ? t.timeline?.[index - 1]?.change?.status : undefined;
	if (needsAttention) rows.push({ id: "attention", title: t.status === "cancelled" ? "Cancelled" : t.status === "paused" ? "Paused" : "Attention required",
		state: ["paused", "cancelled"].includes(t.status) ? t.status : "blocked", open: true, preview: warning,
		details: prior ? [`Previous status  ${prior.replaceAll("_", " ")}`] : [], children: urgent, action: urgent.find(a => a.action)?.action });
	const reviewFirst = t.status === "in_review" || !!t.reviewLedger?.entries.length || !!t.review?.feedback;
	if (reviewFirst && !terminal) rows.push({ ...checks[1], open: true });
	if (activity.length) rows.push({ id: "activity", title: "Current activity", meta: String(activity.length), open: true, children: activity, action: activity.find(a => a.action)?.action });
	const latest = t.nodes.filter(n => n.result || n.checkpoint).sort((a,b) => (b.finishedAt ?? b.checkpoint?.at ?? "").localeCompare(a.finishedAt ?? a.checkpoint?.at ?? ""))[0];
	const summary = t.summary || ((terminal || needsAttention) && (latest?.result || latest?.checkpoint?.summary));
	if (summary) rows.push({ id: "summary", title: t.summary ? "Summary" : "Latest progress", open: true, details: [summary], action: t.summary ? undefined : plan(latest?.id) });
	const files = (t.deliverables ?? []).map((d, file): Entry => {
		const path = d.path ?? d.url ?? d.proposalId ?? d.id ?? d.kind;
		const mark = d.change === "created" ? "+ " : d.change === "modified" ? "~ " : "";
		return { id: `file:${file}`, title: mark + (d.label ?? d.path?.split("/").at(-1) ?? path),
			details: [join(d.kind, path, d.change, d.version && `v${d.version}`), d.targetIds.join(", ")], action: d.proposalId ? link(d.proposalId, 1) : { file } };
	});
	const outputs: Entry = { id: "files", title: "Deliverables", meta: String(files.length), open: terminal, action: results,
		children: files.length <= 4 ? files : [...files.slice(0, 4), { id: "more", title: `${files.length - 4} more`, children: files.slice(4) }] };
	if (terminal && files.length) rows.push(outputs);
	if (terminal) rows.push({ id: "quality", title: "Quality", open: true, children: checks });
	rows.push({ id: "targets", title: "Task target", meta: `${answers}/${goals.length} with evidence`, open: !terminal, children: goals });
	const background = Object.entries(t.background ?? {}).map(([key,value]) => `${key === "expectedValue" ? "Expected value" : key}  ${value}`);
	const scope = typeof t.scope === "string" ? [t.scope] : Object.entries(t.scope ?? {}).map(([k, v]) => `${k}  ${v.join(", ")}`);
	const context: Entry[] = [];
	if (background.length) context.push({ id: "background", title: "Background", open: t.status === "pending", details: background });
	if (scope.length) context.push({ id: "scope", title: "Scope", open: t.status === "pending", details: scope });
	if (t.status === "pending") rows.push(...context);
	const stepState = !total ? terminal ? "skipped" : "pending" : completed === total ? "completed"
		: warning || t.status === "blocked" ? "blocked" : terminal || t.status === "paused" ? t.status
		: t.nodes.some(n => active(n.status)) ? "running" : urgent.length ? "blocked" : "pending";
	const phases: Entry[] = [
		{ id: "start", title: "Start", state: t.startedAt ? "completed" : "pending", meta: t.startedAt },
		{ id: "build", title: "Steps", state: stepState,
			meta: total ? `${completed}/${total} · Plan v${t.planRevision}` : "No steps", action: plan(),
			children: steps.map(s => ({ ...s, action: s.nodeId ? plan(s.nodeId) : undefined })) },
	];
	if (t.integration || t.nodes.some(n => n.taskId)) phases.push({ id: "integration", title: "Integration", state: t.integration ? "completed" : "pending", details: t.integration ? [t.integration] : [] });
	phases.push(checks[0], { id: "assessment", title: "Assessment", state: t.review ? "completed" : "pending", meta: t.review?.grade, details: t.review ? [t.review.reason] : [] }, checks[1], checks[2],
		{ id: "finish", title: t.status === "cancelled" ? "Cancelled" : "Finish", state: terminal ? t.status : "pending", meta: t.completedAt });
	rows.push({ id: "workflow", title: "Workflow", children: phases });
	if (!terminal && files.length) rows.push(outputs);
	if (t.status !== "pending") rows.push(...context);
	const related: Entry[] = [];
	if (t.parentId) related.push({ id: "parent", title: `Parent · ${t.parentId}`, action: link(t.parentId) });
	for (const n of t.nodes) if (n.taskId) related.push({ id: `child:${n.id}`, title: n.title, meta: n.taskId, action: link(n.taskId) });
	if (related.length) rows.push({ id: "related", title: "Related tasks", children: related, meta: String(related.length) });
	const refs: Entry[] = [];
	if (t.proposalId) refs.push({ id: "proposal", title: `Proposal · ${t.proposalId}`, action: link(t.proposalId, 1) });
	if (t.topic) refs.push({ id: "topic", title: `Legacy topic · ${t.topic.id}`, details: [t.topic.specHash] });
	for (const [i,r] of (t.references ?? []).entries()) refs.push({ id: `ref:${i}`, title: join(r.kind, r.label, r.path ?? r.url ?? r.id), action: r.id && ["task", "proposal"].includes(r.kind) ? link(r.id, r.kind === "task" ? 0 : 1) : undefined });
	if (refs.length) rows.push({ id: "refs", title: "References", children: refs, meta: String(refs.length) });
	rows.push({ id: "metadata", title: "Metadata", details: [t.title, t.id, join(t.intent, `v${t.version}`, `Plan v${t.planRevision}`),
		...Object.entries({ Created: t.createdAt, Started: t.startedAt, Updated: t.updatedAt, Completed: t.completedAt }).flatMap(([k,v]) => v ? [`${k}  ${v}`] : [])] });
	const live = steps.some(s => s.id.startsWith("run:") && (active(s.state) || s.state === "needs reply"));
	return { task, rows, phases, live, focus: rows[0].id };
}
export type Workflow = ReturnType<typeof workflowData>;

export function overviewText(w: Workflow) {
	const t = w.task;
	const lines = [`# ${t.title}`, join(t.id, t.status.replaceAll("_", " "), t.progress.total ? `${t.progress.completed}/${t.progress.total} steps` : undefined, elapsed(t.startedAt, t.completedAt ?? (t.status === "cancelled" ? t.updatedAt : undefined)))];
	function append(row: Entry, level: number) {
		lines.push(`${"#".repeat(Math.min(6, level))} ${join(row.title, row.state?.replaceAll("_", " "), row.meta)}`);
		if (row.preview && !row.details?.includes(row.preview)) lines.push(row.preview);
		lines.push(...row.details ?? []);
		row.children?.forEach(child => append(child, level + 1));
	}
	w.rows.forEach(r => append(r, 2));
	return lines.join("\n\n");
}

function icon(state: string, frame: number, theme: Theme) {
	if (state === "skipped") return theme.fg("muted", "–");
	const [mark,color] = stateStyle(attention(state) && state !== "paused" ? "blocked" : state.replaceAll("_", " "), frame);
	return theme.fg(color, mark);
}
const expandable = (r: Entry) => !!(r.children?.length || r.details?.length);
type Line = { key: string; row: Entry; text: string; open: boolean };
export class WorkflowView {
	private expanded = new Map<string, boolean>();
	private lines: Line[] = [];
	private cursor = 0;
	private pin = 0;
	private top = 0;
	private compact = false;
	private follow = true;
	private previousFocus = "";
	private get selected() { return this.lines[this.cursor]; }
	get action() { return this.selected?.row.action; }
	locate(w: Workflow) {
		this.follow = true;
		this.previousFocus = "";
		this.expanded.set(w.focus, true);
	}
	move(delta: number) {
		this.follow = false;
		this.cursor = Math.max(0, Math.min(this.lines.length - 1, this.cursor + delta));
	}
	toggle(line?: number) {
		if (line !== undefined) {
			if (line < this.pin || !this.lines[this.top + line - this.pin]) return;
			this.cursor = this.top + line - this.pin;
		}
		const current = this.selected;
		if (!current) return;
		this.follow = false;
		if (expandable(current.row)) {
			this.expanded.set(current.key, !current.open);
			this.cursor = this.lines.findIndex(l => l.key === current.key);
		}
	}
	all(w: Workflow, open: boolean) {
		this.follow = false;
		const visit = (entries: Entry[], prefix: string) => {
			for (const r of entries) {
				const key = prefix + r.id;
				this.expanded.set(key, open);
				if (r.children) visit(r.children, key + "/");
			}
		};
		visit(w.rows, "");
	}
	fold() { this.compact = !this.compact; }
	render(w: Workflow, width: number, size: number, frame: number, theme: Theme) {
		const t = w.task, muted = (s: string) => theme.fg("muted", s);
		const state = t.status.replaceAll("_", " ");
		const pin = [columns(theme.bold(clean(t.title)), `${icon(t.status, frame, theme)} ${state}`, width)];
		const time = elapsed(t.startedAt, t.completedAt ?? (t.status === "cancelled" ? t.updatedAt : undefined));
		if (!this.compact) {
			pin.push(columns(muted(clean(t.id)), time, width));
			const { completed, total } = t.progress;
			if (total) {
				const label = `${completed}/${total} steps  ${Math.floor(100 * completed / total)}%`;
				const length = Math.min(32, Math.max(0, width - label.length - 2));
				const filled = Math.min(length, Math.floor(length * completed / total));
				pin.push(theme.fg("accent", "█".repeat(filled)) + muted("░".repeat(length - filled)) + "  " + label);
			}
		}
		pin.splice(Math.max(0, size - 2));
		this.pin = pin.length;
		const capacity = Math.max(1, size - pin.length);
		const lines: Line[] = [];
		const append = (row: Entry, prefix = "", level = 0) => {
			const key = prefix + row.id;
			const open = this.expanded.get(key) ?? !!row.open;
			const indent = "  ".repeat(level);
			const add = (text: string) => lines.push({ key, row, open, text: indent + text });
			const available = Math.max(4, width - indent.length - 2);
			const arrow = expandable(row) ? open ? "▾ " : "▸ " : row.action ? "↗ " : "  ";
			const mark = row.state ? `${icon(row.state, frame, theme)} ` : "";
			const title = clean(row.title);
			const label = mark + arrow + (level ? title : theme.bold(title));
			const meta = muted(clean(row.meta ?? ""));
			if (visibleWidth(label) + visibleWidth(meta) + 2 <= available) add(columns(label, meta, available));
			else {
				wrapTextWithAnsi(label, available).forEach(add);
				if (meta) wrapTextWithAnsi(meta, available).forEach(add);
			}
			const detail = (s: string) => wrapTextWithAnsi(clean(s), Math.max(2, available - 2)).forEach(p => add("  " + muted(p)));
			if (row.preview) detail(row.preview);
			if (!open && row.id === "workflow") {
				const stages = w.phases.filter(p => !["assessment", "finish"].includes(p.id)).map(p => `${icon(p.state!, frame, theme)} ${p.id === "check" ? "Check" : p.id === "review" ? "Review" : p.id === "verify" ? "Verify" : p.title}`);
				const strip = stages.join(muted(" ─ "));
				if (visibleWidth(strip) <= available) add(strip); else stages.forEach(s => add("  " + s));
			}
			if (open) {
				row.details?.filter(s => s !== row.preview).forEach(detail);
				row.children?.forEach(r => append(r, key + "/", level + 1));
			}
		};
		w.rows.forEach(r => append(r));
		const old = this.selected;
		const screen = this.cursor - this.top;
		let key = old?.key ?? w.focus;
		const refocus = this.follow && w.focus !== this.previousFocus;
		if (refocus) key = w.focus;
		this.previousFocus = w.focus;
		const within = !refocus && old && key === old.key ? this.cursor - this.lines.findIndex(l => l.key === key) : 0;
		let first = lines.findIndex(l => l.key === key);
		while (first < 0 && key.includes("/")) {
			key = key.slice(0, key.lastIndexOf("/"));
			first = lines.findIndex(l => l.key === key);
		}
		this.cursor = first < 0 ? 0 : lines[first + within]?.key === key ? first + within : first;
		this.lines = lines;
		const limit = Math.max(0, lines.length - capacity);
		this.top = Math.max(0, Math.min(limit, this.cursor - Math.max(0, Math.min(screen, capacity - 1))));
		const body = lines.slice(this.top, this.top + capacity).map((l,i) => (this.top + i === this.cursor ? theme.fg("accent", "› ") : "  ") + l.text);
		return { offset: this.top, limit, content: [...pin, ...body].map(s => truncateToWidth(s, width)), lineIndex: pin.length + this.cursor - this.top };
	}
}
