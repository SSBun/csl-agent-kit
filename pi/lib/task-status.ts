import type { Theme } from "@earendil-works/pi-coding-agent";
import type { TaskRuntime } from "./agent-activity.ts";
import { visibleWidth } from "@earendil-works/pi-tui";
import { columns, type TaskSummary } from "./workspace-preview.ts";

const clean = (text: string) => text.replace(/[\x00-\x1f\x7f-\x9f]/g, " ");

export function taskStatus(task: TaskSummary, width: number, theme: Theme, showStatusText = true, t = (text: string) => text, runningIcon = "▶", runtime: TaskRuntime = () => "running") {
	const items = task.plan ?? [];
	const state = runtime(task.id);
	const activityIcon = (id: string) => ({ running: runningIcon, idle: "◌", "needs reply": "?" })[runtime(id)];
	const progress = showStatusText ? task.progress.replace(/^(in progress|in review|running|completed)\b/, label => t(state === "running" ? label : state)) : task.progress.replace(/^(?:in progress|in review|running) · /, "");
	const icon = task.progress.startsWith("in review · ") && state === "running" ? "🔍" : /^in (progress|review) · /.test(task.progress) ? activityIcon(task.id) : /^\d+\//.test(task.progress) ? "◉" : "!";
	const title = theme.bold(theme.fg("accent", `${icon} ${clean(task.title)}`));
	const rows = items.flatMap((step, i) => {
		const running = step.state === "active";
		const marker = running ? activityIcon(step.childId ?? task.id) : step.state === "done" ? "✓" : step.state === "blocked" ? "!"
			: showStatusText ? `○ ${t("pending")}` : "○";
		const prefix = i === items.length - 1 ? "└─" : "├─";
		const label = `${marker} ${step.childId ? `${t("Task")} · ` : ""}${clean(step.title)}`;
		const id = step.childId ?? task.id;
		const lines = [{ left: `  ${prefix} ${label}`, right: clean(step.quantity ?? ""), active: running, id }];
		if (step.interim) {
			const { summary, at } = step.interim;
			const indent = i === items.length - 1 ? "     " : "  │  ";
			const when = width >= 44 ? `${at.slice(11, 19)} UTC` : "";
			lines.push({ left: indent + clean(summary), right: when, active: false, id });
		}
		return lines.map(row => ({ ...row, node: step.childId ? undefined : step.nodeId }));
	});
	let labelWidth = visibleWidth(title);
	let statusWidth = visibleWidth(progress);
	for (const row of rows) {
		labelWidth = Math.max(labelWidth, visibleWidth(row.left));
		statusWidth = Math.max(statusWidth, visibleWidth(row.right));
	}
	const contentWidth = Math.min(width, labelWidth + 2 + statusWidth);
	const heading = columns(title, theme.fg("muted", progress), contentWidth);
	const lines = [heading, ...rows.map(row => theme.fg(row.active ? "accent" : "muted", columns(row.left, row.right, contentWidth)))];
	const progressX = visibleWidth(heading) - Math.min(visibleWidth(progress), Math.max(1, contentWidth - 5));
	return { lines, progressX, ids: [task.id, ...rows.map(row => row.id)], nodes: [undefined, ...rows.map(row => row.node)] };
}
