import type { Theme } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";
import { active, glyph, taskPrefix, type projectTasks } from "./task-projection.ts";
import { clean, status } from "./current-plan.ts";
import type { TaskRegion } from "./agent-activity.ts";

export const header = "Session Tasks";
export function renderTasks(view: NonNullable<ReturnType<typeof projectTasks>>, theme: Theme, actions: Pick<TaskRegion, "openTask" | "openTopic">) {
	const { rows, runtime, records, numbers, count, sessionOnly } = view;
	let widths: number[] = [];
	return {
		runtime, animating: view.animating, proposals: view.proposals, summary: view.summary,
		...actions,
		invalidate() { widths = []; },
		taskAt(x, y) { if (x >= 0 && x < widths[y]) return y === 0 ? header : rows[y - 1]?.id; },
		render(width, showStatusText = true, t = text => text, runningIcon = "▶") {
			try {
				return draw(width, showStatusText, t, runningIcon);
			} catch {
				widths = [];
				return [];
			}
		},
	} satisfies TaskRegion & { invalidate(): void };

	function draw(width: number, showStatusText: boolean, t: (text: string) => string, runningIcon: string) {
			if (!rows.length) return [];
			const title = sessionOnly ? header : "Project Tasks";
			const lines = [truncateToWidth(theme.bold(theme.fg("accent", `${t(title)} (${count})`)), width)];
			rows.forEach((row, i) => {
				const state = active(row) ? runtime(row.id) : undefined;
				const marker = state === "idle" ? "○" : state === "needs reply" ? "?" : row.status === "in_progress" ? runningIcon : glyph[row.status] ?? "○";
				const tail = showStatusText ? theme.fg("muted", `  ${t(state && state !== "running" ? state : status(row))}`) : "";
				const prefix = taskPrefix(numbers, row.id, row.proposalId ? records.get(row.proposalId) : undefined, state === "idle" ? undefined : theme);
				const label = truncateToWidth(`${marker} ${prefix}${clean(row.title)}`, Math.max(1, width - visibleWidth(tail)));
				lines.push(truncateToWidth((i || state !== "running" ? label : theme.bold(label)) + tail, width));
			});
			widths = lines.map(line => visibleWidth(line));
			return lines;
	}
}
