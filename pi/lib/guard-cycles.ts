import { createRequire } from "node:module";
import { join } from "node:path";
import type { Theme } from "@earendil-works/pi-coding-agent";
import { wrapTextWithAnsi } from "@earendil-works/pi-tui";

const runtime = createRequire(import.meta.url)("../../bin/guards/runtime.js");
type Delivery = {
	guardId: string; created: number; observedAt?: number; settledAt?: number;
	state: string; reason: string; prompt: string; evidence?: string;
	supervision?: { report?: { completedUnits: number; evidence: string } };
};
export type GuardCycles = { entries: Delivery[]; warning?: string };

// Read the same local delivery ledger as the bridge. Never add it to IPC snapshots.
export function guardCycles(targetId: string, guardId: string, startedAt: number): GuardCycles {
	try {
		const ledger = runtime.read(join(runtime.location(targetId), "inbox.json"));
		return { entries: (ledger?.entries ?? []).filter((item: Delivery) =>
			item.guardId === guardId && item.supervision && item.created >= startedAt).reverse() };
	} catch {
		return { entries: [], warning: "Guard delivery history is unavailable." };
	}
}

export function cycleLines(cycles: GuardCycles, width: number, theme: Theme, details = false): string[] {
	const lines: string[] = [];
	const clean = (text: string) => runtime.clean(text, 16000).replace(/[\x00-\x1f\x7f-\x9f]/g, " ").trim();
	const stamp = (at: number) => new Date(at).toLocaleString();
	const note = (text: string) => wrapTextWithAnsi(text, width).map(row => theme.fg("muted", row));
	if (cycles.warning) return note(cycles.warning);
	if (!cycles.entries.length) return note("No automatic deliveries recorded.");
	lines.push(...note("Retained automatic deliveries · newest first"));
	for (const [index, item] of cycles.entries.entries()) {
		const report = item.supervision?.report;
		const start = item.observedAt ?? item.created;
		const running = ["proposed", "claimed", "observed"].includes(item.state);
		const end = item.settledAt ?? (running ? Date.now() : undefined);
		const color = running ? "accent" : item.state === "settled" ? "success" : "warning";
		const header = `Cycle ${cycles.entries.length - index} · ${item.state === "observed" ? "running" : clean(item.state)} · ${clean(item.reason)}`;
		const add = (text: string, brief = false) => {
			const rows = wrapTextWithAnsi(clean(text), Math.max(2, width - 5));
			if (brief && !details && rows.length > 2) rows.splice(1, rows.length, `${rows[1]}…`);
			for (const row of rows) lines.push(theme.fg(color, "│  ") + row);
		};
		lines.push("", ...wrapTextWithAnsi(`╭─ ${header}`, width).map(row => theme.fg(color, theme.bold(row))));
		add(`${stamp(start)}${item.settledAt ? ` → ${stamp(item.settledAt)}` : ""}${end ? ` · ${Math.max(0, Math.floor((end - start) / 1000))}s` : ""}`);
		if (details || !item.evidence) add(`Instruction  ${item.prompt}`, true);
		if (report) add(`Reported units  ${report.completedUnits}${details ? ` · ${report.evidence}` : ""}`);
		if (item.evidence) add(`Result  ${item.evidence}`, true);
		lines.push(theme.fg(color, "╰" + "─".repeat(Math.max(0, width - 1))));
	}
	return lines;
}
