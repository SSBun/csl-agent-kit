import { store } from "./task-store.ts";
import { MissionStore } from "./guard-storage.ts";
import {
	io,
	config,
	createMission,
	calendar,
	terminal,
	finish,
	fields,
	text,
	block,
	retry,
	type Mission,
	type Identity,
} from "./guard-controller.ts";
import { matches, identity, prompt } from "./guard-delivery.ts";
import { nodeHold, registerRun, taskSnapshot, prepare, settle, assessGoal, TaskIssue } from "./guard-execution.ts";
import type { Assessor } from "./guard-goal.ts";
type Host = {
	idle(): boolean;
	focus(): string | undefined;
	send(d: Identity, message: string): void;
	changed(): void;
	error(message: string): void;
	assess?: Assessor;
};
export class GuardRuntime {
	readonly db: MissionStore;
	private host: Host;
	private mission: Mission | null = null;
	private timer?: ReturnType<typeof setTimeout>;
	private assessment?: AbortController;
	private closed = false;
	constructor(file: string, id: string, cwd: string, host: Host) {
		this.host = host;
		this.db = new MissionStore(file, id, cwd);
		try {
			const m = (this.mission = this.db.load());
			if (m?.attempt) {
				if (!m.attempt.seen) this.timeout(m);
				else {
					let closed = false;
					try {
						closed =
							!m.attempt.blocked &&
							m.config.mode === "loop" &&
							["completed", "cancelled"].includes(taskSnapshot(this.db, m).status);
					} catch {}
					if (closed) this.settled(identity(m.attempt), false, false);
					else this.interrupt("Interrupted execution. Check the original result.");
				}
			} else if (m?.phase === "evaluating") {
				delete m.phase;
				m.status = "pending";
				this.save(m, "assessment interrupted");
			}
			this.wake();
		} catch (e) {
			this.dispose();
			throw e;
		}
	}
	get active() {
		return this.mission ? structuredClone(this.mission) : null;
	}
	dispose() {
		this.closed = true;
		clearTimeout(this.timer);
		this.assessment?.abort();
		this.db.close();
	}
	private save(m: Mission, event: string, details?: unknown) {
		try {
			this.db.save(m, event, details);
		} catch (e) {
			this.dispose();
			this.host.error(`Guard storage failed: ${e}`);
			throw e;
		}
		if (terminal(m)) this.mission = null;
		this.wake();
		this.host.changed();
		return structuredClone(m);
	}
	manage(action: string, input: any = {}) {
		if (this.closed) throw Error("Guard unavailable");
		const m = this.mission,
			now = Date.now();
		if (action === "current") return this.active;
		if (action === "history") return this.db.history(input.offset, input.limit);
		if (action === "inspect") {
			const target =
				input.missionId && input.missionId !== m?.missionId ? this.db.archivedMission(input.missionId) : this.active;
			if (!target) throw Error("No current mission");
			return input.evaluation !== undefined
				? this.db.evaluation(target, input.evaluation)
				: { mission: target, events: this.db.events(target, input.offset, input.limit) };
		}
		if (action === "create") {
			if (m) throw Error("An active mission already exists. Stop it in chat or use another session.");
			const p = config(input),
				next = createMission(p);
			if (p.mode === "goal") {
				if (this.host.focus() !== p.taskId) throw Error("Focus the goal Task first");
				next.run = { runId: 1, taskId: p.taskId, instructions: p.instructions, due: next.nextAt, progress: {} };
				next.startedRuns = 1;
				taskSnapshot(this.db, next);
			}
			this.mission = next;
			return this.save(next, "created", p);
		}
		if (!m || input.missionId !== m.missionId || input.revision !== m.revision)
			throw Error("Read current mission and revision first");
		fields(input, [
			"missionId",
			"revision",
			...((
				{
					update: ["patch"],
					resume: ["resetRetries"],
					reconcile: ["taskId", "runId", "attemptId", "taskVersion", "evidence"],
				} as Record<string, string[]>
			)[action] ?? []),
		]);
		if (m.attempt) throw Error("Wait for the interrupted attempt to settle");
		if (action === "stop") {
			if (m.unresolved) {
				m.stopRequested = true;
				m.issue!.recovery = "Verify effects before completing the stop. Do not resubmit.";
			} else finish(m, "Stopped by user", true);
		} else if (action === "pause" && ["pending", "running"].includes(m.status)) {
			m.status = "paused";
			delete m.phase;
			delete m.reason;
		} else if (action === "reconcile" && m.unresolved) {
			const a = m.unresolved;
			if (a.taskId !== input.taskId || a.attemptId !== input.attemptId || a.runId !== input.runId)
				throw Error("Wrong execution");
			text(input.evidence);
			if (!Number.isSafeInteger(input.taskVersion)) throw Error("Task version required");
			taskSnapshot(this.db, m, input.taskVersion, true);
			delete m.unresolved;
			delete m.issue;
			m.status = "paused";
			m.reason = "Reconciled. Resume explicitly.";
			if (m.stopRequested) finish(m, "Stopped after reconciliation", true);
		} else if (action === "resume" && ["paused", "blocked"].includes(m.status) && !m.unresolved) {
			if (m.issue?.code === "retry_exhausted" && input.resetRetries !== true)
				throw Error("Explicit retry reset required");
			if (m.run && !m.run.initializing) {
				if (m.interruptedVersion !== undefined) {
					const t = taskSnapshot(this.db, m, undefined, true);
					if (t.status === "paused" && t.version === m.interruptedVersion && t.reason === "Parent execution interrupted")
						store(this.db.workspace, "start", "task", t.id, { expected: t.version });
				}
				taskSnapshot(this.db, m);
				delete m.interruptedVersion;
			}
			if (input.resetRetries === true) m.noProgressCount = 0;
			if (m.status === "blocked") delete m.evaluation.assessed;
			m.status = "pending";
			delete m.issue;
			delete m.reason;
		} else if (action === "update" && !m.phase && !m.unresolved) {
			const patch = input.patch;
			fields(patch, [
				"name",
				"schedule",
				"durationSeconds",
				"noProgressLimit",
				...(m.config.mode === "loop" ? ["instructions", "runLimit"] : []),
			]);
			const p = config({ ...m.config, ...patch });
			if (p.mode === "loop" && p.runLimit !== undefined && p.runLimit <= m.completedRuns + m.cancelledRuns)
				throw Error("Run limit must exceed closed runs");
			if (patch.schedule) {
				delete m.catchingUp;
				m.nextAt = calendar.next(p.schedule, now);
			}
			m.deadline = p.durationSeconds ? m.createdAt + p.durationSeconds * 1000 : undefined;
			m.config = p;
		} else throw Error("Mission transition denied");
		this.assessment?.abort();
		m.revision++;
		return this.save(m, action, input);
	}
	interrupt(reason: string, branch = false) {
		const m = this.mission;
		if (!m || this.closed) return;
		if (m.attempt && m.run?.initializing) {
			const attempt = m.attempt;
			if (attempt.blocked) block(m, "planning_blocked", attempt.note ?? reason, "Resolve the reported prerequisite before resuming this run.");
			else block(m, "planning_interrupted", reason, "Resume to prepare the same run without replaying work.");
			delete m.attempt;
			this.save(m, attempt.blocked ? "planning blocked" : "planning interrupted", attempt);
		} else if (m.attempt) {
			m.unresolved = m.attempt;
			delete m.attempt;
			block(
				m,
				"outcome_unconfirmed",
				reason,
				"Check the Task and external effects. Reconcile in chat without repeating writes.",
			);
			this.save(m, "interrupted", m.unresolved);
		} else if (branch && (m.status === "pending" || m.phase)) {
			this.assessment?.abort();
			delete m.phase;
			m.status = "paused";
			m.reason = reason;
			this.save(m, "paused");
		}
	}
	wake(delay = 0) {
		clearTimeout(this.timer);
		const m = this.mission;
		if (this.closed || !m || this.assessment) return;
		const due =
			m.attempt && !m.attempt.seen
				? m.attempt.startedAt + 30000
				: m.status === "pending"
					? Math.min(m.nextAt, m.deadline ?? Infinity)
					: Infinity;
		if (Number.isFinite(due)) {
			this.timer = setTimeout(
				() => {
					try {
						this.tick();
					} catch (e) {
						this.host.error(String(e));
					}
				},
				Math.min(2147483647, Math.max(50, delay, due - Date.now())),
			);
			this.timer.unref();
		}
	}
	private timeout(m: Mission) {
		const a = m.attempt;
		delete m.attempt;
		delete m.phase;
		m.dispatchFailureCount++;
		m.noProgressCount++;
		retry(m);
		this.save(m, "wake timeout", { ...a, code: "dispatch_timeout" });
	}
	private failure(m: Mission, e: unknown) {
		block(
			m,
			e instanceof TaskIssue ? e.code : m.phase === "evaluating" ? "evaluation_failed" : "execution_failed",
			String(e),
		);
		this.save(m, "blocked");
	}
	tick() {
		const m = this.mission,
			now = Date.now();
		if (!m || this.closed || this.assessment) return;
		if (m.attempt && !m.attempt.seen && now >= m.attempt.startedAt + 30000) return this.timeout(m);
		if (m.status !== "pending") return this.wake();
		if (m.deadline && now >= m.deadline) {
			finish(m, "Duration reached. No further dispatch.");
			return this.save(m, "expired");
		}
		if (m.nextAt > now) return this.wake();
		if (!this.host.idle()) return this.wake(1000);
		if (m.config.mode === "goal" && this.host.focus() !== m.config.taskId) {
			if (!m.reason) {
				m.reason = "Waiting for the bound Task to regain focus";
				this.save(m, "waiting for focus");
			}
			return this.wake(3000);
		}
		delete m.reason;
		try {
			const result = prepare(this.db, m, () => this.save(m, terminal(m) ? "goal achieved" : "run started", m.run));
			if (!this.mission) return;
			if (result === "wait") return this.save(m, "scheduled");
			if (result === "assess") {
				const before = m.evaluation.count;
				const abort = (this.assessment = new AbortController());
				m.phase = "evaluating";
				m.status = "running";
				this.save(m, "evaluating");
				void assessGoal(this.db, m, this.host.assess, abort.signal, () =>
					this.save(m, m.evaluation.count === before ? "assessment superseded" : "evaluated", m.evaluation),
				)
					.catch((e) => {
						if (!abort.signal.aborted) this.failure(m, e);
					})
					.catch((error) => this.host.error(String(error)))
					.finally(() => {
						this.assessment = undefined;
						this.wake();
					});
				return;
			}
			const r = m.run!;
			m.status = "running";
			m.phase = "executing";
			m.attemptCount++;
			m.attempt = {
				missionId: m.missionId,
				runId: r.runId,
				taskId: r.taskId,
				revision: m.revision,
				attemptId: io.id(),
				sessionId: this.db.sessionId,
				seen: false,
				startedAt: Date.now(),
			};
			this.save(m, "dispatched", m.attempt);
			try {
				this.host.send(identity(m.attempt), prompt(m));
			} catch {
				this.interrupt("Dispatch outcome unknown");
			}
		} catch (e) {
			if (!this.closed) this.failure(m, e);
		}
	}
	receive(d: Identity, message: unknown, mark: boolean) {
		const m = this.mission;
		if (this.closed || !m?.attempt || m.attempt.seen || !matches(m.attempt, d) || message !== prompt(m)) return false;
		if (mark) {
			m.attempt.seen = true;
			this.save(m, "received");
		}
		return true;
	}
	register(d: Identity, plan: Record<string, unknown>) {
		if (this.gate(d) !== "plan") throw Error("Inactive registration");
		const m = this.mission!;
		if (!registerRun(this.db, m, plan)) throw Error("Missing plan");
		this.save(m, "registered", { taskId: d.taskId });
		return taskSnapshot(this.db, m);
	}
	gate(d: Identity) {
		const m = this.mission;
		if (this.closed || !m?.attempt?.seen || !matches(m.attempt, d)) return "abort";
		if (m.attempt.blocked) return "report";
		if (m.run?.initializing) return "plan";
		try {
			const t = taskSnapshot(this.db, m, undefined, true);
			if (nodeHold(t) || ["completed", "blocked", "paused", "cancelled"].includes(t.status)) return "report";
			if (m.config.mode === "goal" && this.host.focus() !== t.id) throw Error("Task focus changed");
			return "allow";
		} catch (e) {
			this.interrupt(String(e));
			return "abort";
		}
	}
	note(d: Identity, evidence: string, blocked: boolean) {
		if (!["allow", "plan"].includes(this.gate(d))) throw Error("Inactive attempt");
		const m = this.mission!;
		m.attempt!.note = text(evidence);
		m.attempt!.blocked = blocked;
		this.save(m, "note", m.attempt);
	}
	// Only the host may attest that the interrupted chain was read-only and drained.
	pauseInterrupted(d: Identity) {
		const m = this.mission;
		if (!m?.attempt?.seen || !matches(m.attempt, d) || m.attempt.blocked || this.closed) return false;
		if (!m.run?.initializing) {
			const t = taskSnapshot(this.db, m, undefined, true);
			if (t.status !== "in_progress" || nodeHold(t)) return false;
			m.interruptedVersion = store(this.db.workspace, "pause", "task", t.id, { expected: t.version, reason: "Parent execution interrupted" }).version;
		}
		const attempt = m.attempt;
		delete m.attempt;
		delete m.phase;
		m.status = "paused";
		m.reason = "Parent execution interrupted";
		this.save(m, "paused", attempt);
		return true;
	}
	settled(d: Identity | undefined, aborted: boolean, failed: boolean) {
		const m = this.mission;
		if (this.closed || !m?.attempt?.seen || !matches(m.attempt, d)) return this.wake();
		const a = m.attempt;
		if (m.run?.initializing && !aborted && !a.blocked && !failed) {
			delete m.attempt;
			delete m.phase;
			m.status = "pending";
			m.noProgressCount++;
			retry(m);
			return this.save(m, "no registration");
		}
		if (aborted || a.blocked || (m.run?.initializing && failed)) return this.interrupt(a.note ?? "Execution interrupted");
		try {
			const t = taskSnapshot(this.db, m, undefined, true);
			if (failed) {
				m.executionFailureCount++;
				if (m.config.mode !== "loop" || !["completed", "cancelled"].includes(t.status))
					return this.interrupt("Agent failed. Verify effects before continuing.");
			}
			const run = m.run;
			delete m.attempt;
			delete m.phase;
			m.status = "pending";
			settle(m, t);
			this.save(m, "settled", { attempt: a, run, status: t.status, reason: t.reason });
		} catch (e) {
			if (this.closed) return;
			if (m.attempt) this.interrupt(String(e));
			else this.failure(m, e);
		}
	}
}
