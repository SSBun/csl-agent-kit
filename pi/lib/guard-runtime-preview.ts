import type { Theme } from "@earendil-works/pi-coding-agent";
import { matchesKey, truncateToWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";
import { clean, guardLines } from "./guard-label.ts";
import type { GuardRuntime } from "./guard-runtime.ts";
export const guardOverlayOptions = { anchor: "center", width: "92%", maxHeight: "90%", margin: 1 } as const;
const tabs = ["Activity", "Instructions", "History"];
export function runtimePreview(
	tui: { terminal: { rows: number }; requestRender(): void },
	theme: Theme,
	done: () => void,
	live?: GuardRuntime,
) {
	let tab = 0,
		offset = 0,
		page = 0,
		max = 0,
		more = false,
		selected = 0,
		archive: string | undefined;
	let history: any[] = [],
		events: any[] = [],
		cache = "";
	const timer = setInterval(() => {
		if (cache !== key()) tui.requestRender();
	}, 1000);
	function key() {
		const m = live?.active;
		return `${m?.missionId}/${m?.eventCount}/${tab}/${page}/${archive}`;
	}
	return {
		capturesViewportInput: true,
		focused: false,
		invalidate() {
			cache = "";
		},
		dispose() {
			clearInterval(timer);
		},
		handleInput(k: string) {
			if (matchesKey(k, "escape")) {
				if (archive) {
					archive = undefined;
					tab = 2;
				} else if (tab) tab = 0;
				else return done();
			} else if (matchesKey(k, "tab")) {
				tab = (tab + 1) % 3;
				if (tab === 2) archive = undefined;
			} else if (matchesKey(k, "i")) tab = 1;
			else if (matchesKey(k, "enter") && tab === 2 && history[selected]) {
				archive = history[selected].missionId;
				tab = 0;
			} else if (matchesKey(k, "up") || matchesKey(k, "down")) {
				const delta = matchesKey(k, "up") ? -1 : 1;
				if (tab === 2) selected = Math.max(0, Math.min(history.length - 1, selected + delta));
				offset = Math.max(0, Math.min(max, offset + delta));
				tui.requestRender();
				return;
			} else if (matchesKey(k, "right") && more) {
				page++;
				offset = selected = 0;
				tui.requestRender();
				return;
			} else if (matchesKey(k, "left") && page) {
				page--;
				offset = selected = 0;
				tui.requestRender();
				return;
			} else return;
			page = offset = selected = 0;
			tui.requestRender();
		},
		render(width: number) {
			const h = Math.floor(tui.terminal.rows * 0.85),
				w = width - 6;
			if (w < 24 || h < 10) return [truncateToWidth("Guard · Enlarge terminal · Esc", width)];
			const dim = (s: string) => theme.fg("muted", s),
				accent = (s: string) => theme.fg("accent", theme.bold(s));
			const lines = [
				accent("Guard") + dim(archive ? " / Archived Mission" : live ? " / Mission" : " / Sample"),
				tabs.map((t, i) => (i === tab ? accent(t) : dim(t))).join("   "),
				dim("─".repeat(w)),
			];
			const body: string[] = [];
			const put = (x: unknown) => body.push(...wrapTextWithAnsi(clean(x), w));
			try {
				const m = archive ? live?.db.archivedMission(archive) : live?.active;
				if (cache !== key()) {
					history = tab === 2 && live ? live.db.history(page * 10, 11) : [];
					events = tab === 0 && live && m ? live.db.events(m, page * 10, 11) : [];
					more = history.length > 10 || events.length > 10;
					history = history.slice(0, 10);
					cache = key();
				}
				if (tab === 2) {
					if (!history.length) put("No past missions.");
					history.forEach((row, i) =>
						body.push(
							truncateToWidth(
								`${selected === i ? "›" : " "} ${clean(row.name)} · ${row.status} · ${new Date(row.at).toLocaleString()}`,
								w,
								"…",
							),
						),
					);
				} else if (!m)
					put(
						live ? "Idle. Describe a goal or recurring task in chat." : "Sample · Status checks · Loop · 3 completed",
					);
				else {
					const p = m.config;
					body.push(...guardLines(m, theme, w));
					if (tab === 1) {
						if (p.mode === "goal") {
							put(p.goal);
							p.criteria.forEach((c, i) => put(`C${i + 1}  ${c}`));
						}
						put(p.instructions);
						if (m.run && p.instructions !== m.run.instructions) put(`This run: ${m.run.instructions}`);
						put(
							"cron" in p.schedule
								? `${p.schedule.cron} · ${p.schedule.timeZone}`
								: `Interval ${p.schedule.intervalSeconds}s`,
						);
						if (p.mode === "loop") put(`${p.cadence} ${p.missed ?? ""} · ${p.runLimit ?? "Unlimited"} runs`);
						put(`No-progress limit ${p.noProgressLimit}`);
						if (m.deadline) put(`Deadline ${new Date(m.deadline).toLocaleString()}`);
						put(m.missionId);
					} else {
						if (m.run) put(`Run #${m.run.runId} · ${m.run.initializing ? "Preparing plan" : `Task ${m.run.taskId}`}`);
						if (m.issue) {
							put(`${m.issue.code} · ${m.issue.message}`);
							put(m.issue.recovery);
						}
						put(
							`${m.completedRuns} completed · ${m.cancelledRuns} cancelled · ${m.attemptCount} attempts · ${m.missedRuns} missed`,
						);
						if (p.mode === "goal") {
							put(`${m.evaluation.count} evaluations`);
							m.evaluation.gaps.forEach(put);
						}
						for (const e of events.slice(0, 10)) {
							const r = e.runId ?? e.details?.run?.runId,
								a = e.attemptId ?? e.details?.attempt?.attemptId;
							put(
								`${new Date(e.at).toLocaleString()}  ${r ? "Run #" + r : "Mission"} ${a ? "· " + a.slice(-6) : ""}  ${e.event} ${e.details?.status ?? ""}`,
							);
							const note = e.issue?.message ?? e.details?.reason ?? e.details?.note ?? e.details?.evidence ?? e.reason;
							if (note) put(note);
						}
					}
				}
			} catch (e) {
				put(e);
			}
			const room = h - 7;
			max = Math.max(0, body.length - room);
			offset = Math.min(offset, max);
			lines.push(...body.slice(offset, offset + room));
			while (lines.length < h - 4) lines.push("");
			lines.push(
				"",
				dim(`Esc back  Tab view  ↑↓ scroll  ←→ page ${page + 1}${tab === 2 ? "  Enter inspect" : ""} · Manage in chat`),
			);
			const edge = (a: string, b: string) => dim(a + "─".repeat(width - 2) + b);
			return [
				edge("╭", "╮"),
				...lines.map((l) => dim("│  ") + truncateToWidth(l, w, "…", true) + dim("  │")),
				edge("╰", "╯"),
			];
		},
	};
}
