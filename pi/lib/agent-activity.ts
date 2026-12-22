import type { Theme } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";
import { columns, taskHeading, type AgentActivity, type AgentPanel, type TaskSummary } from "./workspace-preview.ts";

const clean = (text: string) => text.replace(/[\x00-\x1f\x7f-\x9f]/g, " ");
const pad = (s: string, width: number) => {
	const text = truncateToWidth(s, Math.max(1, width));
	return text + " ".repeat(Math.max(0, width - visibleWidth(text)));
};
const failed = (a: AgentActivity) => ["failed", "timed_out", "interrupted", "limit_reached"].includes(a.status ?? "");
const priority = (a: AgentActivity) => a.status === "needs reply" ? 0 : failed(a) ? 1 : a.queued ? 3 : a.finished == null ? 2 : 4;
const tokens = (n: number) => n < 1000 ? String(n) : `${(n / 1000).toFixed(1)}k`;
export function duration(start: number, end = Date.now()) {
	const seconds = Math.max(0, Math.floor((end - start) / 1000));
	return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

export type TaskRuntime = (id: string) => "running" | "needs reply" | "idle";
export type TaskRegion = {
	runtime?: TaskRuntime;
	animating?: boolean;
	summary?: TaskSummary;
	proposals?: { id: string; title: string; status: string }[];
	taskAt?(x: number, y: number): string | undefined;
	topicAt?(x: number, y: number): string | undefined;
	openTask?(id: string, destination?: { section: "Plan" | "Review"; node?: string }): void;
	openTopic?(key: string): void;
	render(width: number, showStatusText?: boolean, translate?: (text: string) => string, runningIcon?: string): readonly string[];
};
type Hit = { key: string; open: () => void };

export class ActivityView {
	private offset = 0;
	private limit = 0;
	private expanded = false;
	private focus?: string;
	private firstUrgent?: string;
	private pressed?: string;
	private hit?: (x: number, y: number) => Hit | undefined;
	private overAgents?: (x: number, y: number) => boolean;

	scroll(delta: number) {
		this.offset = Math.max(0, Math.min(this.limit, this.offset + delta));
	}

	mouse(event: { type: string; button: string; x: number; y: number; wheelDelta?: number }) {
		const { x, y } = event;
		if (event.type === "wheel" && this.overAgents?.(x, y)) {
			this.scroll(event.wheelDelta ?? 0);
			return { handled: true, render: true };
		}
		if (event.button !== "left") return;
		const target = this.hit?.(x, y);
		if (event.type === "press") this.pressed = target?.key;
		if (!target) return;
		if (event.type === "click" && this.pressed === target.key) {
			this.pressed = undefined;
			target.open();
		}
		return { handled: true, render: event.type === "click" };
	}

	render(component: TaskRegion, panel: AgentPanel | undefined, width: number, theme: Theme, empty: boolean, showUsage = true, t = (text: string) => text) {
		this.hit = this.overAgents = undefined;
		if (width < 2) return [];
		const task = component.summary;
		if (this.focus !== task?.id) {
			this.focus = task?.id;
			this.expanded = false;
			this.offset = 0;
		}
		const linked = (a: AgentActivity) => !!task && a.taskId === task.id;
		const agents = (panel?.agents ?? []).filter(a => linked(a) || a.finished == null)
			.sort((a, b) => priority(a) - priority(b) || Number(linked(b)) - Number(linked(a)) || (b.finished ?? 0) - (a.finished ?? 0));
		const urgent = agents.find(a => priority(a) < 2)?.id;
		if (urgent && urgent !== this.firstUrgent) this.offset = 0;
		this.firstUrgent = urgent;
		const foldable = task?.complete && !urgent && agents.every(a => a.finished != null);
		if (!foldable) this.expanded = false;
		const folded = foldable && !this.expanded;
		const wide = agents.length > 0 && width >= 100 && !empty && !folded;
		const leftWidth = wide ? Math.floor(width * .36) : width;
		const left = empty ? [] : task ? taskHeading(task, leftWidth, theme) : [...component.render(leftWidth, undefined, t)];
		const plan = task?.complete ? undefined : task?.plan;
		const showPlan = !!plan?.length;
		if (wide && task) {
			const heading = theme.bold(theme.fg("accent", t(showPlan ? "Task plan" : "Task")));
			const title = truncateToWidth(clean(task.title), leftWidth);
			const progress = theme.fg("muted", task.progress);
			if (showPlan) left.splice(0, 1, columns(heading, progress, leftWidth), title);
			else left.splice(0, 1, heading, title, progress);
		}
		const titleY = wide ? 1 : 0;
		const planRows: string[] = [];
		const planNodes: (string | undefined)[] = [];
		if (showPlan) {
			const count = wide || !agents.length ? 4 : 2;
			const active = plan.findIndex(step => step.state === "active" || step.state === "blocked");
			const first = active < 0 ? plan.findIndex(step => step.state === "pending") : active;
			const start = Math.max(0, Math.min(first, plan.length - count));
			for (const [i, step] of plan.slice(start, start + count).entries()) {
				const icon = step.state === "done" ? theme.fg("success", "✓") : step.state === "active" ? theme.fg("accent", "▶")
					: step.state === "blocked" ? theme.fg("warning", "!") : theme.fg("muted", step.state === "pending" ? "○" : "·");
				const number = plan.length > count ? `${start + i + 1}/${plan.length} ` : "";
				planNodes.push(step.nodeId);
				planRows.push(truncateToWidth(`  ${icon} ${number}${clean(step.title)}`, leftWidth));
			}
			left.splice(titleY + 1, 0, ...planRows);
		}
		const topicY = left.length - 1;
		const leftHit = (x: number, y: number): Hit | undefined => {
			if (y >= left.length || x >= leftWidth) return;
			const planLine = planRows[y - titleY - 1];
			const hitTitle = task && y === titleY && x < visibleWidth(task.title) + (wide ? 0 : 2);
			const hitPlan = planLine && x >= 2 && x < visibleWidth(planLine);
			const id = task ? hitTitle || hitPlan ? task.id : undefined : component.taskAt?.(x, y);
			const node = hitPlan ? planNodes[y - titleY - 1] : undefined;
			if (id && component.openTask) return { key: `task:${id}:${node ?? ""}`, open: () => component.openTask!(id, hitPlan ? { section: "Plan", node } : undefined) };
			const topic = task ? task.topic && y === topicY && x < visibleWidth(task.topic) + 2 ? task.topicKey : undefined : component.topicAt?.(x, y);
			if (topic && component.openTopic) return { key: `topic:${topic}`, open: () => component.openTopic!(topic) };
		};
		this.hit = leftHit;
		if (!agents.length) { this.offset = 0; return left; }
		const startX = wide ? leftWidth + 3 : 0, startY = wide ? 0 : left.length;
		const w = width - startX;
		const full = width >= 140 && w >= 84;
		const compact = width < 70;
		const dim = (s: string) => theme.fg("muted", s);
		const right: string[] = [];
		const page = 4;
		this.limit = Math.max(0, agents.length - page);
		this.offset = Math.min(this.offset, this.limit);
		const visible = agents.slice(this.offset, this.offset + page);
		const active = agents.filter(a => !a.queued && a.finished == null).length;
		const summary = [ [active, "active"], [agents.filter(a => a.queued).length, "queued"],
			[agents.filter(a => a.status === "completed").length, "done"], [agents.filter(failed).length, "failed"],
			[agents.filter(a => a.status === "cancelled").length, "cancelled"] ].filter(([n]) => n).map(([n, state]) => `${n} ${t(String(state))}`).join(" · ");
		const total = `${tokens(agents.reduce((n, a) => n + a.tokens, 0))} tokens`;
		const range = this.limit ? `${this.offset + 1}–${this.offset + visible.length}/${agents.length} ↕` : `${agents.length}`;
		const format = (role: string, title: string, status: string, turns: string, usage: string, time: string, tool: string) => {
			if (compact) return columns(`${role} ${title}`, status, w);
			const tail = `${pad(status, 15)} ${pad(turns, 8)}${showUsage ? ` ${pad(usage, 7)}` : ""}${full ? ` ${pad(time, 8)} ${pad(tool, 10)}` : ""}`;
			return `${pad(role, 10)} ${pad(title, w - visibleWidth(tail) - 12)} ${tail}`;
		};
		if (!folded) {
			right.push(columns(theme.bold(theme.fg("accent", t("Subagents"))), dim(range), w));
			if (!compact) right.push(dim(format(t("Role"), t("Assignment"), t("Status"), t("Turns"), "Tokens", t("Elapsed"), t("Tool"))));
			for (const a of visible) {
				const state = a.status ?? "running";
				const color = failed(a) ? "error" : state === "needs reply" ? "warning" : state === "completed" ? "success" : a.queued || a.finished != null ? "muted" : "accent";
				const title = (task && !linked(a) ? `${t("Other")} · ` : "") + (a.title ? clean(a.title) : a.id.slice(0, 8));
				const icon = failed(a) ? "✗" : state === "needs reply" ? "?" : state === "completed" ? "✓" : a.queued || a.finished != null ? "○" : "▶";
				right.push(format(a.role, title, theme.fg(color, `${icon} ${t(state.replaceAll("_", " "))}`), `${a.turns}${a.limit ? `/${a.limit}` : ""}`, tokens(a.tokens),
					a.started ? duration(a.started, a.finished) : "—", a.tool ? clean(a.tool) : "—"));
			}
		}
		const stat = `${foldable ? (folded ? `▸ ${t("Subagents")} · ` : "▾ ") : ""}${summary}`;
		right.push(dim(compact || !showUsage ? truncateToWidth(stat, w) : columns(stat, total, w)));
		this.overAgents = (x, y) => x >= startX && y >= startY && y < startY + right.length;
		this.hit = (x, y) => {
			if (!this.overAgents?.(x, y)) return leftHit(x, y);
			const line = y - startY;
			if (line === right.length - 1 && foldable) return { key: "toggle", open: () => { this.expanded = !this.expanded; } };
			if (!line) return { key: "agents", open: () => panel?.open?.() };
			const agent = visible[line - (compact ? 1 : 2)];
			if (agent) return { key: agent.id, open: () => panel?.open?.(agent.id) };
		};
		if (!wide) return [...left, ...right];
		return Array.from({ length: Math.max(left.length, right.length) }, (_, i) => pad(left[i] ?? "", leftWidth) + dim(" │ ") + (right[i] ?? ""));
	}
}
