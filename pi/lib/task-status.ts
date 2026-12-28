import type { Theme } from "@earendil-works/pi-coding-agent";
import type { TaskRuntime } from "./agent-activity.ts";
import { visibleWidth } from "@earendil-works/pi-tui";
import { columns, type AgentActivity, type TaskSummary } from "./workspace-preview.ts";

const clean = (text: string) => text.replace(/[\x00-\x1f\x7f-\x9f]/g, " ");

export function taskStatus(task: TaskSummary, width: number, theme: Theme, showStatusText = true, t = (text: string) => text, runningIcon = "▶", runtime: TaskRuntime = () => "running", agents: AgentActivity[] = []) {
	const state = runtime(task.id);
	const plan = task.plan ?? [];
	const childRunning = plan.some(step => step.state === "active" && step.childId && runtime(step.childId) === "running");
	const items = state === "running" || childRunning ? plan : plan.filter(step => step.state === "blocked");
	const activityIcon = (id: string) => ({ running: runningIcon, idle: "○", "needs reply": "?" })[runtime(id)];
	const progress = showStatusText ? task.progress.replace(/^(in progress|in review|running|completed)\b/, label => t(state === "running" ? label : state)) : task.progress.replace(/^(?:in progress|in review|running) · /, "");
	const icon = task.progress.startsWith("in review · ") && state === "running" ? "🔍" : /^in (progress|review) · /.test(task.progress) ? activityIcon(task.id) : /^\d+\//.test(task.progress) ? "◉" : "!";
	const label = `${icon} ${clean(task.title)}`;
	const title = state === "running" ? theme.bold(theme.fg("accent", label)) : theme.fg(state === "needs reply" || icon === "!" ? "warning" : "muted", label);
	const rows = items.flatMap((step, i) => {
		const running = step.state === "active";
		const marker = running ? activityIcon(step.childId ?? task.id) : step.state === "done" ? "✓" : step.state === "blocked" ? "!"
			: showStatusText ? `○ ${t("pending")}` : "○";
		const prefix = i === items.length - 1 ? "└─" : "├─";
		let detail = "";
		let quantity = step.quantity;
		if (step.review) {
			const reviewer = agents.find(a => a.taskId === task.id && a.reviewActivity && a.finished == null);
			const activity = reviewer?.reviewActivity;
			if (step.review === "feedback") detail = t("Feedback pending confirmation");
			else if (step.review === "changes") detail = t("Open findings");
			else if (step.review === "waiting") detail = t("Awaiting assessment");
			else if (!reviewer || !activity) detail = t("Awaiting review feedback");
			else {
				const elapsed = Math.max(0, Math.floor((Date.now() - activity.since) / 1000));
				quantity = `${elapsed}${t("s")}`;
				const status = reviewer.status && reviewer.status !== "running" ? t(reviewer.status) : "";
				const subject = activity.summary?.split(/(?<=[。！？!?])|(?<=\.) /u, 1)[0];
				detail = [status, activity.tool, subject].filter(Boolean).join(" · ") || t("running");
			}
		}
		const label = `${marker} ${step.childId ? `${t("Task")} · ` : ""}${clean(step.title)}${detail ? ` · ${detail}` : ""}`;
		const id = step.childId ?? task.id;
		const lines = [{ left: `  ${prefix} ${label}`, right: clean(quantity ?? ""), active: running && runtime(id) === "running", id }];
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
