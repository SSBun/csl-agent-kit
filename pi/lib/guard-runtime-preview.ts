import type { Guard } from "./embedded-guard.ts";
import type { Theme } from "@earendil-works/pi-coding-agent";
import {guardColor} from './guard-label.ts';
import { matchesKey, truncateToWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";

export const guardOverlayOptions = { anchor: "center", width: "92%", maxHeight: "90%", margin: 1 } as const;

type Attempt = Guard["history"][number];
interface Live { guard: Guard; control(action: string): void }
const clean = (s: unknown) => String(s).replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, " ");
const time = (ms: number) => new Date(ms).toLocaleTimeString("en-GB");
const tabs = ["Activity", "Guard Instructions"];

function sample(now: number): Guard {
	const history: Attempt[] = Array.from({ length: 6 }, (_, i) => ({
		operation: `preview:${6 - i}`, attempt: `demo-${6 - i}`, seen: true,
		startedAt: now - 345000 - i * 310000 - (i ? 310000 : 0), observedAt: now - 335000 - i * 310000 - (i ? 310000 : 0),
		outcome: "verified", summary: "Read status.txt successfully.",
		receipts: [{ id: `read-${i}`, tool: "read", matched: true, ok: true }],
	}));
	history.splice(1, 0, { ...history[0], attempt: "retry", startedAt: now - 655000, observedAt: now - 645000,
		outcome: "retry", summary: "Read failed.", receipts: [{ id: "retry", tool: "read", matched: false, ok: false }] });
	return {
		guardId: "preview", status: "running", reason: "", verified: 6, finished: 6, failed: 1, retries: 0,
		nextAt: 0, progress: 0, revision: 1, history,
		pending: { operation: "preview:7", attempt: "demo-7", startedAt: now - 5000, observedAt: 0, outcome: "running", seen: true, receipts: [] },
		plan: { name: "Status checks", goal: "Read status.txt ten times, five minutes apart.",
			instruction: "Read status.txt once and summarize its current contents.", rounds: 10,
			schedule: { intervalSeconds: 300 }, startNow: true, tool: "read", match: { path: "status.txt" }, minimum: 1, noProgressLimit: 3 },
	};
}

function signal(theme: Theme, status: string, now: number, text: string) {
	const dark = theme.appearance !== "light";
	let hex: string;
	switch (status) {
		case "running": hex = Math.floor(now / 500) % 2 ? (dark ? "#65baff" : "#147beb") : (dark ? "#2862ca" : "#0b388d"); break;
		case "failed": case "unknown": case "exhausted": case "limit_reached": hex = dark ? "#ff717b" : "#bb1937"; break;
		case "progress": case "verified": case "completed": hex = dark ? "#54d99d" : "#087944"; break;
		case "retry": case "paused": case "blocked": hex = dark ? "#ffd45a" : "#967000"; break;
		default: return theme.fg("muted", text);
	}
	return guardColor(theme,text,hex);
}

function duration(seconds: number) {
	return [[3600, "h"], [60, "m"], [1, "s"]].map(([unit, suffix]) => {
		const n = Math.floor(seconds / Number(unit)); seconds %= Number(unit);
		return n ? `${n}${suffix}` : "";
	}).filter(Boolean).join(" ");
}

function activity(guard: Guard, theme: Theme, width: number, now: number): string[] {
	const rows: string[] = [];
	const groups = new Map<string, Attempt[]>();
	for (const item of guard.pending ? [guard.pending, ...guard.history] : guard.history) {
		const attempts = groups.get(item.operation) ?? [];
		attempts.push(item);
		groups.set(item.operation, attempts);
	}
	for (const [latest, ...earlier] of groups.values()) {
		const outcome = latest === guard.pending ? guard.status : latest.outcome;
		const retries = earlier.filter(a => a.outcome === "retry").length;
		const rail = signal(theme, outcome, now, "▌") + "  ";
		const line = (text: string) => {
			for (const part of wrapTextWithAnsi(text, width - 3)) rows.push(rail + part);
		};
		if (rows.length) rows.push("");
		line(theme.bold(`Round ${clean(latest.operation).split(":").at(-1)}`) + theme.fg("muted", `   ${time(latest.startedAt)}`));
		const summary = latest.summary ?? (outcome === "running" ? "Started. Awaiting a receipt." : `Result: ${outcome.replaceAll("_", " ")}.`);
		line((retries ? `Retried ${retries}×. ` : "") + clean(summary));
		if (latest.note) line(theme.fg("muted", clean(latest.note)));
	}
	return rows.length ? rows : [theme.fg("muted", "No activity yet.")];
}

export function runtimePreview(tui: { terminal: { rows: number }; requestRender(): void }, theme: Theme, done: () => void, live?: Live) {
	let tab = 0, offset = 0, maxOffset = 0;
	let guard = live?.guard ?? sample(Date.now());
	const timer = setInterval(() => tui.requestRender(), 500);
	return {
		capturesViewportInput: true, focused: false, invalidate() {}, dispose() { clearInterval(timer); },
		handleInput(key: string) {
			if (matchesKey(key, "escape")) {
				if (!tab) return done();
				tab = 0;
			} else if (matchesKey(key, "i")) tab = 1;
			else if (matchesKey(key, "tab")) tab = (tab + 1) % tabs.length;
			else if (matchesKey(key, "up") || matchesKey(key, "down")) {
				offset = Math.min(maxOffset, Math.max(0, offset + (matchesKey(key, "up") ? -1 : 1)));
				tui.requestRender(); return;
			} else if (live) {
				if (matchesKey(key, "p")) live.control(["paused", "blocked"].includes(guard.status) ? "resume" : "pause");
				else if (matchesKey(key, "s")) live.control("stop");
				tui.requestRender(); return;
			} else if (matchesKey(key, "p") && ["running", "paused"].includes(guard.status)) {
				guard.status = guard.status === "paused" ? "running" : "paused";
			} else if (matchesKey(key, "s")) {
				if (guard.status === "stopped") guard = sample(Date.now());
				else guard.status = "stopped";
			} else return;
			offset = 0; tui.requestRender();
		},
		render(width: number) {
			const height = Math.max(1, Math.floor(tui.terminal.rows * 0.85) - 2);
			const spacious = height >= 19;
			const pad = width >= 60 ? "   " : " ";
			const w = width - 2 - 2 * pad.length;
			if (w < 20 || height < 10) return [truncateToWidth("Guard · Enlarge terminal · Esc", Math.max(1, width))];
			const dim = (s: string) => theme.fg("muted", s);
			const accent = (s: string) => theme.fg("accent", s);
			const lines = spacious ? [""] : [];
			const body: string[] = [];
			const put = (s: string) => body.push(...wrapTextWithAnsi(s, w));
			const { plan, status, finished, retries, deadline } = guard;
			const now = Date.now();
			const interval = "intervalSeconds" in plan.schedule ? duration(plan.schedule.intervalSeconds) : undefined;
			lines.push(accent(theme.bold("Guard")) + dim(live ? `  /  ${clean(plan.name)}` : "  /  SAMPLE"));
			const badge = signal(theme, retries && status === "waiting" ? "retry" : status, now, `● ${clean(status).replaceAll("_", " ")}`);
			lines.push(badge + (status === "waiting" ? dim(`  ·  ${retries ? `Retry ${retries}` : "Next"} in ${Math.max(0, Math.ceil((guard.nextAt - now) / 1000))}s`) : ""));
			if (spacious) lines.push("");
			if (plan.mode==='goal') lines.push(`Goal ${guard.control!.passed??0}/${plan.criteria!.length} · ${guard.control!.assessmentCount} assessments · ${guard.control!.latestEvaluation?.verdict??'pending'} · ${guard.control!.gaps?.length??0} gaps`);
			else if (plan.rounds) {
				const n = Math.max(4, Math.min(80, w - 16));
				const filled = Math.min(n, Math.max(0, Math.floor(n * finished / plan.rounds)));
				lines.push(accent("━".repeat(filled)) + dim("─".repeat(n - filled)) + `  ${finished} / ${plan.rounds}`);
			} else lines.push(`${finished} rounds` + (plan.taskId ? `   ·   ${guard.progress} task steps` : ""));
			lines.push(`${guard.verified} verified  ·  ${guard.failed} failed` + dim(interval ? `  ·  ${interval} interval` : "  ·  Calendar"));
			if (height >= 15) lines.push("");
			const labels = w < 21 ? ["Log", "Instructions"] : w < 32 ? ["Activity", "Instructions"] : tabs;
			lines.push(labels.map((name, i) => i === tab ? accent(theme.bold(name)) : dim(name)).join(w < 32 ? " " : "     "));
			if (spacious) lines.push(dim("─".repeat(w)));
			if (height >= 15) lines.push("");
			if (tab === 0) {
				const c=guard.control;
				if (c && plan.mode==='loop') {
					put(`Loop · ${c.started} started · ${c.attempts} attempts · ${c.missed} missed · ${c.delivered} tool receipts`);
					if(c.round) put(`Task ${clean(c.round.taskId)}${c.round.reserved && !c.round.deliveredAt?' · Check delivery':''}`);
				}
				for(const gap of c?.gaps??[]) put(clean(gap));
				if (guard.reason) put(theme.fg("warning", clean(guard.reason)));
				put(clean(plan.instruction));
				body.push("", ...activity(guard, theme, w, now));
			} else {
				put(accent("Final goal")); put(clean(plan.goal));
				body.push("", accent("Each batch")); put(clean(plan.instruction));
				body.push("", accent("Schedule"));
				put("cron" in plan.schedule ? clean(`${plan.schedule.cron} · ${plan.schedule.timeZone}`) : plan.cadence==='rate' ? `Every ${interval} · ${plan.missed}` : `Wait ${interval} after settlement.`);
				put(plan.rounds ? `Round limit  ${plan.rounds}` : "No fixed round limit");
				if (deadline) put(`Deadline  ${new Date(deadline).toLocaleString()}`);
				body.push("", accent("Verification & recovery"));
				if(plan.mode) {
					put(plan.mode==='goal'? `Goal task ${clean(plan.taskId)}` : 'One verified task per round');
					for(const criterion of plan.criteria!) put(clean(criterion));
				} else put(plan.taskId ? `Verified task  ${clean(plan.taskId)}` : `${plan.minimum} successful ${clean(plan.tool)} call(s) per round  ${clean(JSON.stringify(plan.match ?? {}))}`);
				put(`Stop after ${plan.noProgressLimit} attempts without progress. Hold uncertain deliveries.`);
				put(dim(guard.guardId));
			}
			const room = Math.max(1, height - lines.length - (spacious ? 4 : 3));
			maxOffset = Math.max(0, body.length - room); offset = Math.min(maxOffset, offset);
			lines.push(...body.slice(offset, offset + room));
			while (lines.length < height - 3) lines.push("");
			const actions = ["running", "waiting"].includes(status) ? "  P pause  S stop" : ["paused", "blocked"].includes(status) ? "  P resume  S stop" : status === "unknown" ? "  S stop" : !live && status === "stopped" ? "  S reset" : "";
			lines.push(dim(`Esc ${tab ? "back" : "close"}  Tab view` + (tab ? "" : "  I instructions") + actions + (maxOffset ? "  ↑↓ scroll" : "")));
			const edge = (a: string, b: string) => dim(a + "─".repeat(width - 2) + b);
			return [edge("╭", "╮"), ...lines.map(line => dim("│" + pad) + truncateToWidth(line, w, "…", true) + dim(pad + "│")), edge("╰", "╯")];
		},
	};
}
