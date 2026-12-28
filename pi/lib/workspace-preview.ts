import type { Theme } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";

export const AGENT_PANEL_EVENT = "csl:panel:agents";
export type AgentActivity = {
	reviewActivity?: ReturnType<import("./review-activity.ts").ReviewActivity["view"]>;
	id: string; role: string; tokens: number; queued?: boolean; taskId?: string; status?: string;
	title?: string; turns: number; limit?: number; tool?: string;
	created: number; started?: number; finished?: number;
};
export type AgentPanel = { session: string; agents: AgentActivity[]; handled: boolean; open?: (id?: string) => void };
export type PlanStep = { review?: "waiting" | "assessed" | "feedback" | "changes"; nodeId?: string; title: string; childId?: string; state?: "done" | "active" | "pending" | "blocked"; quantity?: string; interim?: { summary: string; at: string } };
export type TaskSummary = { id: string; status?: string; title: string; topic?: string; topicKey?: string; progress: string; complete: boolean; plan?: PlanStep[] };

const clean = (text: string) => text.replace(/[\x00-\x1f\x7f-\x9f]/g, " ");

export function taskHeading(task: TaskSummary, width: number, theme: Theme) {
	const progress = width < 56 ? task.progress.replace(" · ", " ").replace(" targets", "").replace("completed ", "").replace("in progress", "active") : task.progress;
	const lines: string[] = [];
	if (task.title) {
		const title = clean(task.title);
		const heading = task.complete ? theme.fg("success", `✓ ${title}`) : theme.fg("accent", `◉ ${title}`);
		lines.push(columns(theme.bold(heading), theme.fg("muted", progress), width));
	}
	if (task.topic) lines.push(truncateToWidth(theme.fg("muted", `◆ ${clean(task.topic)}`), width));
	return lines;
}

// Preserve the right-hand status before clipping a long task title.
export function columns(left: string, right: string, width: number) {
	if (!right) return truncateToWidth(left, width);
	const end = truncateToWidth(right, Math.max(1, width - 5));
	const start = truncateToWidth(left, Math.max(1, width - visibleWidth(end) - 2));
	return truncateToWidth(start + " ".repeat(Math.max(0, width - visibleWidth(start) - visibleWidth(end))) + end, width);
}
