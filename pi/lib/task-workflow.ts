import type { Theme } from "@earendil-works/pi-coding-agent";
import { wrapTextWithAnsi } from "@earendil-works/pi-tui";
import type { Task } from "./current-plan.ts";
import { stepRows } from "./task-steps.ts";
import { columns, type AgentActivity } from "./workspace-preview.ts";

type Row = { id: string; title: string; state: string; meta: string; details: string[]; child: boolean; depth?: number };
const clean = (s: string) => s.replace(/[\x00-\x1f\x7f-\x9f]/g, " ").replace(/\s+/g, " ").trim();
const running = (state: string) => ["in_progress", "in_review", "running"].includes(state);
const symbols: Record<string, string> = { "needs reply": "!", queued: "○", unavailable: "?", completed: "✓", pending: "○", ready: "◇", blocked: "!", paused: "Ⅱ", failed: "✗", cancelled: "−", skipped: "−", retrying: "↻", stale: "↺" };
function duration(start?: string, end?: string) {
	if (!start) return "";
	const seconds = Math.floor(((end ? Date.parse(end) : Date.now()) - Date.parse(start)) / 1000);
	if (!Number.isFinite(seconds) || seconds < 0) return "";
	return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}
function build(t: Task, warning: string | undefined, children: Map<string, Task>, agents: AgentActivity[]) {
	const rows: Row[] = [];
	function add(id: string, title: string, state: string, meta: string, ...details: (string | undefined)[]) {
		rows.push({ id, title: clean(title), state, meta: clean(meta), child: id.startsWith("node:"), details: details.filter((s): s is string => !!s).map(clean) });
	}
	const { total, completed } = t.progress;
	const answers = t.targets.filter(a => Object.hasOwn(t.results ?? {}, a.id)).length;
	const previous = t.revisions?.at(-1);
	const steps = stepRows(t, children, agents, duration);
	const live = (running(t.status) && !t.hold && t.topicCurrent !== false && !t.stale?.length) || steps.some(s => s.id.startsWith("run:") && running(s.state));
	const halted = ["blocked", "paused", "cancelled"].includes(t.status);
	const active = t.nodes.find(n => running(n.status)) ?? t.nodes.find(n => ["blocked", "paused", "ready"].includes(n.status));
	const targets = t.targets.map(a => `${Object.hasOwn(t.results ?? {}, a.id) ? "✓" : "○"} ${a.id} ${a.description}`);
	const scope = typeof t.scope === "string" ? t.scope : Object.entries(t.scope ?? {}).map(([k, v]) => `${k}: ${v.join(", ")}`).join(" · ");
	const last = t.nodes.filter(n => n.result).sort((a,b) => (b.finishedAt ?? "").localeCompare(a.finishedAt ?? ""))[0];
	const result = warning || t.summary || last?.result || (live && active && running(active.status) ? `Working on ${active.title}` : "No result recorded");
	const preview = t.background?.problem || t.background?.expectedValue || t.targets.map(a => a.description).join(" · ");
	add("start", "Started", t.startedAt ? "completed" : "pending", t.startedAt?.slice(11,19) ? `${t.startedAt.slice(11,19)} UTC` : "", t.id, t.createdAt && `Created  ${t.createdAt}`, t.startedAt && `Started  ${t.startedAt}`, `Updated  ${t.updatedAt}`, warning, ...Object.entries(t.background ?? {}).map(([k,v]) => `${k}  ${v}`), ...[t.parentId && `Parent  ${t.parentId}`,t.proposalId && `Proposal  ${t.proposalId}`,t.topic && `Legacy topic  ${t.topic.id}`], ...(t.references ?? []).map(r => `Reference  ${r.label ?? ""} ${r.path ?? r.url ?? r.id}`));
	const state = total && completed === total ? "completed" : halted ? t.status : warning ? "blocked" : active?.status ?? "pending";
	add("build", "Steps", state, total ? `${completed}/${total} · Plan v${t.planRevision}` : "No planned steps", previous?.reason && `Revision  ${previous.reason}`);
	for (const step of steps) rows.push({ ...step, child: true });
	const integration = t.nodes.some(n => n.taskId) || !!t.integration;
	if (integration) add("integration", "Integration", t.integration ? "completed" : "pending", "", t.integration ?? "Awaiting integration evidence");
	add("check", "Self-check", answers === t.targets.length ? "completed" : "pending", `${answers}/${t.targets.length} targets`, ...t.targets.flatMap((a,i) => {
		const evidence = t.results?.[a.id];
		return [targets[i], ...(a.acceptanceCriteria ?? []), typeof evidence === "string" ? evidence : evidence?.summary];
	}));
	const r = t.review, findings = t.reviewLedger?.entries ?? [];
	add("assessment", "Review assessment", r ? "completed" : "pending", r?.grade ?? "", r?.reason ?? "No current assessment");
	const exempt = r?.status === "passed" && r.grade !== "R2";
	const required = t.required || r?.status === "required" || findings.length;
	add("review", "Independent review", exempt ? "skipped" : r?.status === "passed" ? "completed" : r?.feedback ? "ready" : findings.length ? "blocked" : "pending",
		exempt ? "Not required" : r?.status === "passed" ? "Passed" : r?.feedback ? "Awaiting confirmation" : findings.length ? `${findings.length} open` : required ? "Required" : "Undetermined",
		...(t.reports ?? []).map((report,i) => `Report ${i+1}  ${report.outcome}`), r?.feedback?.outcome, ...findings.map(f => f.finding), r?.reason ?? "Awaiting assessment");
	add("verify", "Final verification", t.verification ? "completed" : "pending", t.verification ? "Passed" : "", t.verification?.evidence ?? "Awaiting verification", ...(t.verification?.checks ?? []).map(c => `${c.status}  ${c.name} · ${c.observed}`));
	add("finish", t.status === "cancelled" ? "Cancelled" : "Completion", ["cancelled", "completed"].includes(t.status) ? t.status : "pending", t.completedAt?.slice(11,19) ? `${t.completedAt.slice(11,19)} UTC` : "", result, t.completedAt);
	const focus = ["completed", "cancelled"].includes(t.status) ? "finish" : !t.startedAt ? "start" : active && completed < total ? `node:${active.id}` : rows.find(row => !row.child && row.id !== "plan" && !["completed", "skipped"].includes(row.state))?.id ?? "finish";
	return { rows, focus, targets, preview, result, scope, live, answers };
}
export type Workflow = ReturnType<typeof build> & { task: Task };
export function workflowData(task: Task, warning?: string, children = new Map<string, Task>(), agents: AgentActivity[] = []): Workflow { return { task, ...build(task, warning, children, agents) }; }

export class WorkflowView {
	private expanded = new Set<string>();
	private selected = "";
	private follow = true;
	private reveal = true;
	private compact = false;
	private hits: string[] = [];
	private previousFocus = "";
	private previousWidth = 0;
	private anchor?: { record: Workflow; id: string; line: number; offset: number };
	private capacity = 0;
	private rows(w: Workflow) { return w.rows.filter(r => !r.child || this.expanded.has("build")); }
	locate(w: Workflow) {
		this.follow = this.reveal = true;
		this.selected = this.previousFocus = w.focus;
		this.expanded.clear();
		this.expanded.add("build");
		if (w.live) this.expanded.add(w.focus);
	}
	manual() { this.follow = this.reveal = false; }
	move(w: Workflow, delta: number) {
		const rows = this.rows(w);
		this.selected = rows[Math.max(0, Math.min(rows.length - 1, rows.findIndex(r => r.id === this.selected) + delta))].id;
		this.follow = false; this.reveal = true;
	}
	toggle(line?: number) {
		const id = line === undefined ? this.selected : this.hits[line];
		if (!id) return;
		this.selected = id;
		this.follow = false; this.reveal = true;
		if (this.expanded.has(id)) this.expanded.delete(id); else this.expanded.add(id);
	}
	fold() { this.compact = !this.compact; this.reveal = true; }
	render(w: Workflow, width: number, size: number, offset: number, frame: number, theme: Theme) {
		const t = w.task;
		if (!this.selected || (this.follow && this.previousFocus !== w.focus)) this.locate(w);
		const muted = (s: string) => theme.fg("muted", s), accent = (s: string) => theme.fg("accent", s);
		const elapsed = duration(t.startedAt, t.completedAt ?? (t.status === "cancelled" ? t.updatedAt : undefined));
		const pin = [columns(theme.bold(clean(t.title)), accent([clean(t.status.replaceAll("_", " ")), elapsed].filter(Boolean).join(" · ")), width)];
		if (!this.compact && size >= 13) {
			const field = (name: string, text: string) => accent(name.padEnd(10)) + clean(text);
			pin.push(muted(clean(`${t.id} · ${t.intent ?? "execute"} · v${t.version} · Plan v${t.planRevision}`)), field("Preview", w.preview), field("Result", w.result), field("Targets", w.targets.join("    ")), field("Scope", w.scope || "—"));
		} else if (size > 5) pin.push(columns(clean(w.result), muted(`${w.answers}/${t.targets.length} targets`), width));
		if (size > 4) pin.push(theme.fg("border", "─".repeat(width)));
		pin.splice(Math.max(0,size-1));
		const capacity = size - pin.length;
		const rows = this.rows(w);
		if (!rows.some(r => r.id === this.selected)) this.selected = rows.find(r => r.id === "build")?.id ?? "start";
		const lines: { id: string; text: string }[] = [];
		for (const row of rows) {
			const open = this.expanded.has(row.id);
			const pad = "  ".repeat(Math.min(6, (row.depth ?? 1) - 1));
			const prefix = row.child ? pad + (row.id.startsWith("run:") ? "  ↳ " : "  • ") : "";
			const spin = running(row.state) && w.live;
			const icon = spin ? "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏"[frame % 10] : symbols[row.state] ?? "·";
			const color = row.state === "completed" ? "success" : row.state === "failed" ? "error" : ["blocked","paused","stale","needs reply"].includes(row.state) ? "warning" : spin || row.state === "ready" ? "accent" : "muted";
			const label = muted(prefix) + theme.fg(color, icon) + (open ? " ▾ " : " ▸ ") + (row.id === this.selected ? accent(theme.bold(row.title)) : row.title);
			lines.push({ id: row.id, text: columns(label, theme.fg(color, row.child && width < 60 ? row.state : row.meta), width) });
			if (open) {
				const indent = row.child ? pad + "      " : "    ";
				const details = row.child && row.title.length * 2 + prefix.length + row.meta.length + 8 > width ? [row.title, ...row.details] : row.details;
				for (const text of details) for (const part of wrapTextWithAnsi(text, Math.max(2,width-indent.length))) lines.push({ id: row.id, text: muted(indent + part) });
			}
		}
		const limit = Math.max(0,lines.length-capacity);
		if (!this.follow && !this.reveal && this.anchor && this.anchor.record !== w && this.anchor.offset === offset) {
			const first = lines.findIndex(l => l.id === this.anchor!.id);
			if (first >= 0) offset = first + Math.min(this.anchor.line, lines.filter(l => l.id === this.anchor!.id).length - 1);
		}
		if (this.reveal || width !== this.previousWidth || capacity !== this.capacity) {
			this.capacity = capacity;
			const first = lines.findIndex(l => l.id === this.selected);
			const last = first + lines.filter(l => l.id === this.selected).length - 1;
			offset = Math.max(0, Math.min(first, Math.max(offset,last-capacity+1)));
			this.reveal = false; this.previousWidth = width;
		}
		offset = Math.min(limit,offset);
		const body = lines.slice(offset,offset+capacity);
		if (body.length) this.anchor = { record: w, id: body[0].id, line: offset - lines.findIndex(l => l.id === body[0].id), offset };
		this.hits = [...pin.map(() => ""), ...body.map(l => l.id)];
		return { offset, limit, content: [...pin,...body.map(l => l.text)] };
	}
}
