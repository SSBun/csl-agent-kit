import type { Theme } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";
import { columns, type TaskSummary } from "./workspace-preview.ts";

const clean = (text: string) => text.replace(/[\x00-\x1f\x7f-\x9f]/g, " ");

/** Keep running items in plan order. Only the upcoming group has a size limit. */
export function taskStatus(task: TaskSummary, width: number, theme: Theme, showStatusText = true, t = (text: string) => text) {
	const plan = task.plan ?? [];
	const active = plan.filter(step => step.state === "active");
	const upcoming = plan.filter(step => step.state === "pending").slice(0, 2);
	const progress = showStatusText ? task.progress.replace(/^(in progress|in review|running|completed)\b/, t) : task.progress.replace(/^(?:in progress|in review|running) · /, "");
	const icon = task.progress.startsWith("in review · ") ? "🔍" : task.progress.startsWith("in progress · ") ? "▶" : /^\d+\//.test(task.progress) ? "◉" : "!";
	const heading = columns(theme.bold(theme.fg("accent", `${icon} ${clean(task.title)}`)), theme.fg("muted", progress), width);
	const items = [...active, ...upcoming];
	const rows = items.flatMap((step, i) => {
		const running = i < active.length;
		const prefix = i === items.length - 1 ? "└─" : "├─";
		const label = `${running ? "▶" : showStatusText ? `○ ${t("Next")}` : "○"} ${step.childId ? `${t("Task")} · ` : ""}${clean(step.title)}`;
		const line = truncateToWidth(`  ${prefix} ${label}`, width);
		const id = step.childId ?? task.id;
		const lines = [{ text: theme.fg(running ? "accent" : "muted", line), id }];
		if (step.interim) {
			const { quantity, summary, at } = step.interim;
			const indent = i === items.length - 1 ? "     " : "  │  ";
			const detail = [quantity, summary].filter(Boolean).join(" · ");
			const when = width >= 44 ? `${at.slice(11, 19)} UTC` : "";
			lines.push({ text: theme.fg("muted", columns(indent + clean(detail), when, width)), id });
		}
		return lines.map(row => ({ ...row, node: step.childId ? undefined : step.nodeId }));
	});
	const lines = [heading, ...rows.map(row => row.text)];
	const progressX = visibleWidth(heading) - Math.min(visibleWidth(progress), Math.max(1, width - 5));
	return { lines, progressX, ids: [task.id, ...rows.map(row => row.id)], nodes: [undefined, ...rows.map(row => row.node)] };
}
