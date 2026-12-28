import { store, verifyReview } from "./task-store.ts";
import { calendar, io, block, retry, finish, type Mission } from "./guard-controller.ts";
import { assessmentInput, evaluate, progressSeq, type Assessor } from "./guard-goal.ts";
import type { MissionStore } from "./guard-storage.ts";
import { evidence } from "./subagent-workspace.ts";
export class TaskIssue extends Error {
	code: string;
	constructor(code: string, message: string) {
		super(message);
		this.code = code;
	}
}
// No business tools are available until this binding is durable.
function verifyRun(db: MissionStore, m: Mission, t: any) {
	const r = m.run!;
	if (
		t.id !== r.taskId ||
		t.dispatch?.sessionId !== db.sessionId ||
		t.dispatch?.missionId !== m.missionId ||
		t.dispatch?.runId !== r.runId ||
		t.scope !== r.instructions ||
		t.targets.length !== 1 ||
		t.targets[0].id !== "delivery" ||
		t.targets[0].description !== r.instructions
	)
		throw new TaskIssue("task_identity", "Run Task identity conflict");
}
export function registerRun(db: MissionStore, m: Mission, plan?: Record<string, unknown>) {
	const r = m.run!;
	if (m.config.mode !== "loop" || !r.initializing) throw Error("No pending registration");
	if (!store(db.workspace, "list", "task").some((row: any) => row.id === r.taskId)) {
		if (!plan) return false;
		if (
			Array.isArray(plan) ||
			Object.keys(plan).some((k) => !["steps", "graph", "atomicReason", "required"].includes(k))
		)
			throw Error("Supply only a plan and optional review obligation");
		store(db.workspace, "init");
		store(db.workspace, "create", "task", r.taskId, {
			...plan,
			title: `${m.config.name} #${r.runId}`,
			scope: r.instructions,
			dispatch: { sessionId: db.sessionId, missionId: m.missionId, runId: r.runId },
			targets: [{ id: "delivery", description: r.instructions }],
		});
	}
	const t = store(db.workspace, "context", "task", r.taskId);
	verifyRun(db, m, t);
	if (t.status === "pending") store(db.workspace, "start", "task", r.taskId, { expected: t.version });
	delete r.initializing;
	return true;
}
// A held branch does not prevent independent ready branches from running.
export function nodeHold(t: any) {
	if (t.status !== "in_progress" || !t.nodes?.length) return;
	if (t.nodes.some((n: any) => !n.waitingFor?.length && ["ready", "in_progress", "in_review"].includes(n.status))) return;
	const held = t.nodes.find((n: any) => !n.waitingFor?.length && ["paused", "blocked", "cancelled"].includes(n.status));
	if (held) return new TaskIssue(`node_${held.status}`, `${held.taskId ?? held.id}: ${held.reason || held.status}`);
}
function validate(db: MissionStore, m: Mission, t: any, observe = false) {
	if (t.id !== m.run!.taskId) throw new TaskIssue("task_identity", "Wrong task");
	if (m.config.mode === "loop") verifyRun(db, m, t);
	if (observe && ["paused", "blocked", "cancelled"].includes(t.status)) return t;
	if (m.config.mode === "loop" && ["completed", "cancelled"].includes(t.status)) return t;
	if (!["completed", "in_progress", "in_review"].includes(t.status))
		throw new TaskIssue(`task_${t.status}`, t.reason || t.status);
	if (t.hold) throw new TaskIssue("task_hold", JSON.stringify(t.hold));
	if (t.stale?.length) throw new TaskIssue("task_stale", JSON.stringify(t.stale));
	const held = nodeHold(t);
	if (held && !observe) throw held;
	if (m.config.mode === "goal") {
		if (!t.required) throw new TaskIssue("review_required", "Lock independent review before binding");
		if (t.status === "completed") {
			if (t.verification?.status !== "passed" || (t.review?.status !== "reviewed" && !t.review?.unavailable))
				throw Error("Missing Task verification");
			verifyReview(db.workspace, t);
		}
	}
	return t;
}
export function taskSnapshot(db: MissionStore, m: Mission, version?: number, observe = false) {
	const t = store(db.workspace, "context", "task", m.run!.taskId, { verifyChildren: m.config.mode === "goal" });
	if (version !== undefined && version !== t.version) throw Error("Task version changed");
	return validate(db, m, t, observe);
}
function progress(m: Mission, t: any) {
	const marks = m.run!.progress;
	let advanced = false;
	function mark(k: string, n: number) {
		if (n > (marks[k] ?? 0)) {
			marks[k] = n;
			advanced = true;
		}
	}
	// Reports survive a return to execution after findings. A reviewed snapshot belongs to the last report.
	const reports = t.reports?.length ?? 0;
	mark("review:processed", reports);
	if (t.status === "in_review" && t.review?.status === "pending") {
		mark("review:started", reports + 1);
		if (t.review.feedback) mark("review:feedback", reports + 1);
	}
	for (const node of t.nodes ?? []) {
		if (node.tracking?.mode === "open" && node.progress?.advancedAt && (node.progress.summary || node.progress.evidence))
			mark(`open:${node.id}`, Date.parse(node.progress.advancedAt));
		if (node.status === "completed") mark(`done:${node.id}`, 1);
		if (node.progress?.milestoneIds) {
			for (const id of node.progress.milestoneIds) mark(`milestone:${node.id}:${id}`, 1);
		} else if (node.progress?.advancedAt) mark(`node:${node.id}`, node.progress.completed ?? 0);
	}
	return advanced;
}
export function settle(m: Mission, t: any) {
	const p = m.config,
		r = m.run!;
	if (p.mode === "loop" && ["completed", "cancelled"].includes(t.status)) {
		if (t.status === "completed") {
			m.completedRuns++;
			delete m.warning;
		} else {
			m.cancelledRuns++;
			m.warning = `Run ${r.runId} cancelled: ${t.reason ?? "see Task"}`;
		}
		delete m.run;
		m.noProgressCount = 0;
		if (m.completedRuns + m.cancelledRuns === p.runLimit) finish(m, "Run limit reached");
		else {
			m.status = "pending";
			m.nextAt = calendar.next(p.schedule, p.cadence === "delay" ? Date.now() : r.due);
		}
		return;
	}
	const held = nodeHold(t);
	if (held) return block(m, held.code, held.message, "Resolve the held step or child Task before resuming this mission.");
	if (["paused", "blocked", "cancelled"].includes(t.status))
		return block(
			m,
			`task_${t.status}`,
			t.reason || `Task ${t.status}`,
			"Check the original Task and resolve its hold before resuming.",
		);
	if (p.mode === "goal" && (m.evaluation.assessed !== t.version || m.evaluation.progressSeq !== progressSeq(t))) {
		m.nextAt = Date.now();
		return;
	}
	m.noProgressCount = progress(m, t) ? 0 : m.noProgressCount + 1;
	retry(m);
}
function prior(db: MissionStore, m: Mission) {
	const e = m.evaluation;
	if (!e.count) return;
	const record = db.evaluation(m, e.count);
	if (io.hash(JSON.stringify(record)) !== e.digest) throw Error("Goal evidence changed");
	return record;
}
export function prepare(db: MissionStore, m: Mission, save: () => void): "wait" | "assess" | "dispatch" {
	const p = m.config,
		now = Date.now();
	const freshRun = !m.run;
	if (p.mode === "loop" && freshRun) {
		let due = m.nextAt;
		if (p.cadence === "rate") {
			const interval = "intervalSeconds" in p.schedule ? p.schedule.intervalSeconds * 1000 : 0;
			if (interval) {
				const missed = Math.floor((now - due) / interval);
				if (missed > 0) {
					m.missedRuns += missed;
					due += missed * interval;
				}
			} else {
				let next = calendar.next(p.schedule, due);
				while (next <= now) {
					m.missedRuns++;
					due = next;
					next = calendar.next(p.schedule, due);
					if (m.missedRuns % 100 === 0) {
						m.catchingUp = true;
						m.nextAt = due;
						return "wait";
					}
				}
			}
			const missedWindow = m.catchingUp || due !== m.nextAt;
			delete m.catchingUp;
			if (missedWindow && p.missed === "skip") {
				m.missedRuns++;
				m.nextAt = calendar.next(p.schedule, due);
				return "wait";
			}
		}
		const runId = ++m.startedRuns;
		m.run = {
			runId,
			taskId: `mission-${m.missionId}-${runId}`,
			instructions: p.instructions,
			due,
			progress: {},
			initializing: true,
		};
		save();
	}
	const r = m.run!;
	if (r.initializing && !registerRun(db, m)) return "dispatch";
	const t = taskSnapshot(db, m);
	if (p.mode === "loop") {
		if (["completed", "cancelled"].includes(t.status)) {
			settle(m, t);
			return "wait";
		}
		return "dispatch";
	}
	const e = m.evaluation,
		final = t.status === "completed",
		seq = progressSeq(t),
		fresh = e.assessed === t.version && e.progressSeq === seq;
	if (!fresh && (final || seq || m.attemptCount || t.progress.completed)) return "assess";
	if (final && fresh && e.achieved) {
		store(db.workspace, "context", "task", r.taskId, {
			verifyChildren: true,
			expected: t.version,
			acceptCurrent: (current: any) => {
				validate(db, m, current);
				if (current.status !== "completed" || progressSeq(current) !== seq) throw Error("Task changed");
				const record = prior(db, m),
					input = {
						...assessmentInput(m, current),
						evaluationId: record.request.evaluationId,
						open: record.request.open,
						nextGap: record.request.nextGap,
					};
				if (evaluate(input, record.report).report.verdict !== "achieved") throw Error("Goal still incomplete");
				evidence.verifyAccess(db.workspace, record.observations);
				finish(m, "Goal achieved");
				m.completedRuns = 1;
				save();
			},
		});
		return "wait";
	}
	if (m.noProgressCount >= p.noProgressLimit) {
		retry(m);
		return "wait";
	}
	if (final)
		store(db.workspace, "reopen", "task", r.taskId, {
			expected: t.version,
			goalRepair: true,
			reason: `Goal gaps: ${e.gaps.join(" ").slice(0, 800)}`,
		});
	return "dispatch";
}
export async function assessGoal(
	db: MissionStore,
	m: Mission,
	assess: Assessor | undefined,
	signal: AbortSignal,
	save: () => void,
) {
	if (!assess) throw Error("Independent assessment unavailable");
	const t = taskSnapshot(db, m),
		e = m.evaluation,
		input = assessmentInput(m, t, prior(db, m));
	const output = await assess(input, signal);
	signal.throwIfAborted();
	const latest = store(db.workspace, "context", "task", t.id, {
		expected: t.version,
		verifyChildren: true,
		acceptCurrent: (current: any) => {
			validate(db, m, current);
			if (progressSeq(current) !== input.progressSeq) {
				// A progress-only write does not change task.version. Reassess the new snapshot.
				delete m.phase;
				m.status = "pending";
				m.nextAt = Date.now();
				return save();
			}
			const result = evaluate(input, output.report);
			evidence.verifyAccess(db.workspace, output.observations);
			const record = { request: input, ...output };
			db.saveEvaluation(m, record);
			const advanced = progress(m, current);
			m.noProgressCount = e.passed === undefined || result.passed > e.passed || advanced ? 0 : m.noProgressCount + 1;
			Object.assign(e, {
				assessed: t.version,
				progressSeq: input.progressSeq,
				passed: result.passed,
				gaps: result.gaps,
				achieved: result.report.verdict === "achieved",
				digest: io.hash(JSON.stringify(record)),
			});
			delete m.phase;
			m.status = "pending";
			m.nextAt = Date.now();
			if (result.blocked) block(m, "evaluation_blocked", result.gaps.join("\n"));
			save();
		},
	});
	// The store skips acceptCurrent on a version mismatch.
	if (latest.version !== t.version) {
		delete m.phase;
		m.status = "pending";
		m.nextAt = Date.now();
		save();
	}
}
