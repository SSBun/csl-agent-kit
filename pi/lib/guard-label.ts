import { truncateToWidth } from "@earendil-works/pi-tui";
import type { Theme } from "@earendil-works/pi-coding-agent";
import type { Mission } from "./guard-controller.ts";
export const clean = (s: unknown) => String(s).replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, " ");
export function footerLabel(m: Mission | null | undefined, theme: Theme, available: boolean) {
	const state = m?.phase ?? m?.status ?? (available ? "idle" : "unavailable");
	return theme.fg(
		!available || m?.issue ? "error" : m?.warning ? "warning" : m ? "accent" : "muted",
		`🛡 ${state[0].toUpperCase() + state.slice(1)}${m?.warning ? " ⚠" : ""}`,
	);
}
export function guardLines(m: Mission, theme: Theme, width: number) {
	const p = m.config;
	const progress =
		p.mode === "goal"
			? `Goal ${m.evaluation.passed ?? 0}/${p.criteria.length}`
			: `Loop ${m.completedRuns + m.cancelledRuns}/${p.runLimit ?? "∞"} closed`;
	const next = m.status === "pending" && !m.reason ? ` · ${new Date(m.nextAt).toLocaleString()}` : "";
	const lines = [`${footerLabel(m, theme, true)}  ${clean(p.name)} · ${progress}${next}`];
	const tip = m.issue?.message ?? m.reason ?? m.warning;
	if (tip) lines.push(theme.fg("warning", clean(tip)));
	return lines.map((line) => truncateToWidth(line, width, "…"));
}
