import { parseColor } from "@earendil-works/pi-tui";
import type { Theme } from "@earendil-works/pi-coding-agent";
import { guardStatuses, type GuardStatus } from "./guard-state.ts";

export type GuardCriterion = {
	status: "pending" | "verified" | "invalidated";
	citation?: { id: string; at?: number; excerpt: string };
};

const retry = { icon: "↻", dark: "#facc15", light: "#854d0e" };
const failure = { icon: "✗", dark: "#ff938a", light: "#a3423b" };
const signals = {
	Starting: guardStatuses.configuring, Connecting: guardStatuses.configuring, Configuring: guardStatuses.configuring,
	Monitoring: guardStatuses.monitoring, Completed: guardStatuses.completed, Restored: guardStatuses.completed,
	Reviewing: { icon: "◌", dark: "#67e8f9", light: "#0e7490" },
	Scheduled: { icon: "◷", dark: "#93c5fd", light: "#1d4ed8" },
	Retrying: retry, Reconnecting: retry, Disconnected: failure,
	"Needs approval": { ...guardStatuses.need_attention, icon: "⚠" }, "Needs attention": guardStatuses.need_attention,
	Paused: { ...guardStatuses.idle, icon: "Ⅱ" }, Stopped: guardStatuses.idle, Ready: guardStatuses.idle,
};
export type GuardSignal = keyof typeof signals;

export function guardSignal(name: string, fallback: GuardStatus) {
	return (Object.hasOwn(signals, name) ? name : fallback === "need_attention" ? "Needs attention"
		: fallback === "idle" ? "Ready" : fallback[0].toUpperCase() + fallback.slice(1)) as GuardSignal;
}

export function guardBadge(theme: Theme, status: GuardStatus, label = "") {
	const name = guardSignal(label, status);
	const signal = signals[name];
	return { name, color: signal[theme.appearance], label: `${signal.icon} ${name}` };
}

const descriptions: Partial<Record<GuardSignal, string>> = {
	Starting: "Starting Guard…", Reconnecting: "Connection lost.", Restored: "Connection restored.",
	Disconnected: "Unable to connect.", Monitoring: "Supervision active.", Completed: "All completion criteria verified.",
	Reviewing: "Reviewing completion evidence…", Scheduled: "Next check scheduled.", Retrying: "Automatic retry scheduled.",
	"Needs approval": "Waiting for your approval.", Paused: "Supervision paused.", Stopped: "Guard stopped.",
};

export function statusLine(signal: GuardSignal, text = signal === "Reconnecting" ? "Reconnecting…" : "") {
	return { author: "Guard", kind: "system" as const, signal, text, at: Date.now() };
}

export function statusTitle(theme: Theme, name: GuardSignal) {
	const signal = signals[name];
	return theme.style(`${signal.icon} ${descriptions[name] ?? name}`, { fg: parseColor(signal[theme.appearance]), bold: true });
}

// Render public excerpts as text, never as Markdown links, headings or terminal commands.
function literal(text: string) {
	return text.replace(/[\x00-\x1f\x7f-\x9f]/g, " ").replace(/[\\`*_{}[\]()<>#!|~]/g, "\\$&");
}

export function guardProgress(names?: string[], checks?: GuardCriterion[], units?: number | null) {
	const criteria = names ?? [];
	let available = checks?.length === criteria.length;
	let verified = 0;
	const rows = criteria.map((name, index) => {
		const check = checks?.[index];
		const source = check?.citation;
		let state = "○ Pending";
		let detail = "Awaiting evidence.";
		if (check?.status === "verified" && source?.id && source.excerpt?.trim()) {
			verified++;
			state = "✓ Verified";
			const time = source.at ? ` · ${new Date(source.at).toLocaleString()}` : "";
			detail = `${literal(source.excerpt)}\n\nSource · ${literal(source.id)}${time}`;
		} else if (check?.status === "invalidated") {
			state = "! Invalidated";
			detail = "Earlier evidence no longer applies. A new check is needed.";
		} else if (!check || check.status === "verified") {
			available = false;
			state = "? Unavailable";
			detail = "No verification record is available for this criterion.";
		}
		return `**${state} · ${literal(name)}**\n\n${detail}`;
	});
	if (!criteria.length) rows.push("No completion criteria available. Check the goal in Settings.");
	rows.push(`**Agent report · unverified**\n\n${units == null ? "No progress report available." : `${units} units reported. This count does not verify a criterion.`}`);
	return { verified, total: criteria.length, available, text: rows.join("\n\n") };
}
