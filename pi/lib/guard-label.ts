import * as tui from '@earendil-works/pi-tui';
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";
import type { Theme } from "@earendil-works/pi-coding-agent";
import type { Guard } from "./embedded-guard.ts";

export function guardColor(theme:Theme, label:string, color:string) {
	const parse = Reflect.get(tui,'parseColor');
	return typeof parse==='function' && theme.style ? theme.style(label,{fg:parse(color)}) : theme.fg('accent',label);
}
const order = ["unknown", "running", "blocked", "waiting", "paused", "exhausted", "limit_reached"];
const labels: Record<string, string> = { unknown: "Unknown", running: "Running", blocked: "Blocked", waiting: "Waiting", paused: "Paused", exhausted: "Failed", limit_reached: "Limit", retry: "Retrying", idle: "Idle", unavailable: "Unavailable" };
export function activeGuards(rows: Guard[]) {
	return rows.filter(g => order.includes(g.status)).sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.nextAt - b.nextAt);
}
function state(g: Guard | undefined, theme: Theme | undefined, now: number, available = true) {
	const key = !g ? (available ? "idle" : "unavailable") : g.status === "waiting" && g.retries ? "retry" : g.status;
	const label = labels[key] ?? "Unknown";
	if (!theme) return label;
	if (key === "running") {
		const bright = Math.floor(now / 500) % 2;
		const color = theme.appearance === "light" ? (bright ? "#147beb" : "#0b388d") : (bright ? "#65baff" : "#2862ca");
		return guardColor(theme,label,color);
	}
	if (key === "retry") return guardColor(theme,label,theme.appearance === 'light' ? '#a44900' : '#ff9944');
	return theme.fg(key === "idle" ? "muted" : ["waiting", "paused"].includes(key) ? "warning" : "error", label);
}
export function footerLabel(g: Guard | undefined, theme: Theme, available: boolean) {
	return `🛡 ${state(g, theme, Date.now(), available)}`;
}
function nextRun(g: Guard, now: Date, compact: boolean) {
	if (g.status !== "waiting" || !g.nextAt) return "";
	const date = new Date(g.nextAt);
	const tomorrow = new Date(now);
	tomorrow.setDate(now.getDate() + 1);
	const day = date.toDateString() === now.toDateString() ? "" : date.toDateString() === tomorrow.toDateString() ? "tomorrow " : `${date.toLocaleDateString("en-US", { dateStyle: compact ? "short" : "medium" })} `;
	const time = date.toLocaleTimeString("en-US", { timeStyle: "medium", hour12: !compact });
	return compact ? ` · ${day}${time}` : ` · Next ${day}at ${time}`;
}
export function guardLines(rows: Guard[], theme: Theme, width: number, now = new Date()) {
	const layout = rows.slice(0, 3).map(g => {
		const round = g.finished + Number(!g.plan.mode && g.status === "running");
		const progress = g.plan.mode==='goal' ? `Goal ${g.control?.passed??0}/${g.plan.criteria!.length}` : `${g.plan.mode==='loop'?'Loop ':''}${round}${g.plan.rounds ? `/${g.plan.rounds}` : ""}`;
		const status = state(g, theme, now.getTime());
		let tail = `${progress}  ${status}${nextRun(g, now, false)}`;
		if (visibleWidth(tail) + 14 > width) tail = `${progress}  ${status}${nextRun(g, now, true)}`;
		if (visibleWidth(tail) + 3 > width) tail = `${status} ${progress}${nextRun(g, now, true)}`;
		const budget = Math.min(24, Math.max(0, width - visibleWidth(`🛡   ${tail}`)));
		const name = g.plan.name.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, " ");
		return { g, tail, budget, name, short: truncateToWidth(name, budget, "…") };
	});
	return layout.map(({ g, tail, budget, name, short }) => {
		if (layout.some(other => other.g !== g && (other.name === name || other.short === short))) {
			// Keep IDs off unambiguous rows. Extend colliding suffixes only as needed.
			let length = 4;
			while (length < g.guardId.length && layout.some(other => other.g !== g &&
				other.g.guardId.endsWith(g.guardId.slice(-length)))) length++;
			const suffix = `#${g.guardId.slice(-length)}`;
			short = budget >= suffix.length ? truncateToWidth(name, budget - suffix.length, "…") + suffix : "";
		}
		return truncateToWidth(`🛡 ${short ? short + "  " : ""}${tail}`, width, "…");
	});
}
