import { createRequire } from "node:module";
const load = createRequire(import.meta.url);
export const io = load("../../bin/guards/runtime.js"),
	calendar = load("../../bin/guards/schedule.js");
type Schedule = { intervalSeconds: number } | { cron: string; timeZone: string };
type Common = {
	name: string;
	instructions: string;
	schedule: Schedule;
	startNow: boolean;
	durationSeconds?: number;
	noProgressLimit: number;
};
export type Goal = Common & { mode: "goal"; taskId: string; goal: string; criteria: string[] };
export type Loop = Common & {
	mode: "loop";
	runLimit?: number;
	cadence: "rate" | "delay";
	missed?: "skip" | "coalesce";
};
export type MissionConfig = Goal | Loop;
export type Run = {
	runId: number;
	taskId: string;
	due: number;
	instructions: string;
	initializing?: boolean;
	progress: Record<string, number>;
};
export type Identity = {
	sessionId: string;
	missionId: string;
	runId: number;
	attemptId: string;
	taskId: string;
	revision: number;
};
export type Attempt = Identity & { startedAt: number; seen: boolean; note?: string; blocked?: boolean };
export type Mission = {
	missionId: string;
	revision: number;
	config: MissionConfig;
	createdAt: number;
	nextAt: number;
	deadline?: number;
	status: "pending" | "running" | "paused" | "blocked" | "completed" | "stopped";
	phase?: "executing" | "evaluating";
	reason?: string;
	warning?: string;
	issue?: {
		code: string;
		message: string;
		recovery: string;
		at: number;
		taskId?: string;
		attemptId?: string;
		runId?: number;
	};
	run?: Run;
	attempt?: Attempt;
	unresolved?: Attempt;
	interruptedVersion?: number;
	stopRequested?: boolean;
	startedRuns: number;
	completedRuns: number;
	cancelledRuns: number;
	missedRuns: number;
	catchingUp?: boolean;
	attemptCount: number;
	noProgressCount: number;
	dispatchFailureCount: number;
	executionFailureCount: number;
	eventCount: number;
	evaluation: {
		count: number;
		assessed?: number;
		progressSeq?: number;
		passed?: number;
		gaps: string[];
		advance?: string;
		digest?: string;
		achieved?: boolean;
	};
};
export function text(s: unknown, max = 4000) {
	if (typeof s !== "string" || !s.trim() || s.length > max) throw Error("Missing or oversized text");
	return s.trim();
}
export function count(n: unknown, max = 1000000) {
	if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 1 || n > max) throw Error("Invalid count");
	return n;
}
export function fields(x: any, allowed: string[]) {
	if (!x || typeof x !== "object" || Array.isArray(x) || Object.keys(x).some((k) => !allowed.includes(k)))
		throw Error("Unsupported mission fields");
}
export function config(x: any): MissionConfig {
	const goal = x?.mode === "goal";
	if (!goal && x?.mode !== "loop") throw Error("Specify goal or loop");
	fields(x, [
		"mode",
		"name",
		"instructions",
		"schedule",
		"startNow",
		"durationSeconds",
		"noProgressLimit",
		...(goal ? ["taskId", "criteria", "goal"] : ["runLimit", "cadence", "missed"]),
	]);
	const raw = x.schedule === undefined && goal ? { intervalSeconds: 300 } : x.schedule;
	fields(raw, ["intervalSeconds", "cron", "timeZone"]);
	if (raw.timeZone !== undefined && (!raw.cron || typeof raw.timeZone !== "string" || !raw.timeZone.trim()))
		throw Error("Invalid time zone");
	const schedule: Schedule = calendar.normalize(raw);
	calendar.next(schedule);
	if (x.startNow !== undefined && typeof x.startNow !== "boolean") throw Error("Invalid startNow");
	const base = {
		name: text(x.name, 80),
		instructions: text(x.instructions),
		schedule,
		startNow: x.startNow === undefined ? !("cron" in schedule) : x.startNow,
		noProgressLimit: count(x.noProgressLimit === undefined ? 3 : x.noProgressLimit, 10),
		durationSeconds: x.durationSeconds === undefined ? undefined : count(x.durationSeconds, 31536000),
	};
	if (goal) {
		if (
			typeof x.taskId !== "string" ||
			!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(x.taskId) ||
			!Array.isArray(x.criteria) ||
			!x.criteria.length ||
			x.criteria.length > 32
		)
			throw Error("Goal requires a task and criteria");
		const criteria = x.criteria.map((v: unknown) => text(v, 800));
		if (new Set(criteria).size !== criteria.length) throw Error("Duplicate criterion");
		return { ...base, mode: "goal", goal: text(x.goal), criteria, taskId: x.taskId };
	}
	const cadence = x.cadence === undefined ? "rate" : x.cadence;
	if (
		!["rate", "delay"].includes(cadence) ||
		(cadence === "delay" && ("cron" in schedule || x.missed !== undefined)) ||
		(x.missed !== undefined && !["skip", "coalesce"].includes(x.missed))
	)
		throw Error("Invalid cadence or missed window policy");
	return {
		...base,
		mode: "loop",
		cadence,
		missed: cadence === "rate" ? (x.missed ?? "coalesce") : undefined,
		runLimit: x.runLimit === undefined ? undefined : count(x.runLimit),
	};
}
export function createMission(p: MissionConfig, now = Date.now()): Mission {
	return {
		missionId: io.id(),
		revision: 1,
		config: p,
		createdAt: now,
		status: "pending",
		nextAt: p.startNow ? now : calendar.next(p.schedule, now),
		deadline: p.durationSeconds ? now + p.durationSeconds * 1000 : undefined,
		startedRuns: 0,
		completedRuns: 0,
		cancelledRuns: 0,
		missedRuns: 0,
		attemptCount: 0,
		noProgressCount: 0,
		dispatchFailureCount: 0,
		executionFailureCount: 0,
		eventCount: 0,
		evaluation: { count: 0, gaps: [] },
	};
}
export function terminal(m: Mission) {
	return m.status === "completed" || m.status === "stopped";
}
export function block(
	m: Mission,
	code: string,
	message: string,
	recovery = "Resolve the cause in chat before resuming.",
) {
	m.status = "blocked";
	delete m.phase;
	delete m.reason;
	m.issue = {
		code,
		message,
		recovery,
		at: Date.now(),
		taskId: m.run?.taskId,
		runId: m.run?.runId,
		attemptId: (m.attempt ?? m.unresolved)?.attemptId,
	};
}
export function finish(m: Mission, reason: string, stop = false) {
	if (m.unresolved || m.attempt) throw Error("Reconcile the attempt first");
	m.status = stop ? "stopped" : "completed";
	m.reason = reason;
	delete m.phase;
	delete m.issue;
}
export function retry(m: Mission) {
	if (m.noProgressCount >= m.config.noProgressLimit)
		block(m, "retry_exhausted", "No verified progress.", "Explicitly reset the retry budget in chat.");
	else {
		m.status = "pending";
		m.nextAt = calendar.next(m.config.schedule);
	}
}
