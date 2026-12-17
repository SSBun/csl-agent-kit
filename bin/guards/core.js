"use strict";

const path = require("node:path");
const r = require("./runtime.js");
const schedules = require("./schedule.js");
const { workerState, supervision, criteriaFor } = require("./lifecycle.js");

function lifecycle(config, worker, owned, execution) {
  const { fresh, phase, state } = workerState(config, worker, owned);
  const ready = r.missingSupervisionFields(config).length === 0;
  if (execution?.completedAt || worker?.completedAt) return { status: "completed", phase, ready, fresh };
  const upgrade = fresh && worker.enabled && worker.schema !== "csl-guard-state/v2";
  if (upgrade || worker?.spawnFailed || ["needs_attention", "error"].includes(phase) || phase === "stopped" && worker?.error || owned && !fresh && worker?.enabled || fresh && worker.enabled && execution?.blocked) {
    return { status: "need_attention", phase, ready, fresh };
  }
  if (state === "running") return { status: "monitoring", phase, ready, fresh };
  if (!ready && !["paused", "stopped"].includes(phase)) return { status: "configuring", phase, ready, fresh };
  return { status: "idle", phase, ready, fresh };
}

class GuardCore {
  constructor(bridge) {
    this.bridge = bridge;
    this.running = new Set();
  }

  load(config) {
    const dir = r.location(config.targetId, config.guardId);
    const file = path.join(dir, "snapshot.json");
    return { file, worker: r.read(path.join(dir, "state.json")), previous: r.read(file) };
  }

  scope(config, worker) {
    return r.hash(JSON.stringify([worker?.supervisionStartedAt, config.goal, config.role, config.completionCriteria, config.responsibilities, config.goalMode]));
  }

  snapshot(config, update = {}) {
    const { file, worker, previous } = this.load(config);
    if (!this.bridge.owner) return previous;
    const applied = worker?.generation === config.generation && worker?.settings ? { ...config, ...worker.settings } : config;
    const scope = this.scope(applied, worker);
    const previousStart = previous?.execution?.startedAt;
    const startedAt = worker?.supervisionStartedAt ?? null;
    const retained = previous?.execution?.scope === scope ? previous.execution
      : {
          events: previous?.execution?.events ?? [],
          ...(previousStart === startedAt && previous?.execution?.completedAt && { completedAt: previous.execution.completedAt, detail: previous.execution.detail }),
        };
    const execution = { ...retained, ...update, scope, startedAt };
    const schedule = worker?.schedule || config.schedule;
    const changedSchedule = previous && JSON.stringify(schedule) !== JSON.stringify(previous.schedule);
    if (execution.sleeping && changedSchedule) execution.wakeAt = schedules.next(schedule);
    const timer = r.dispatchHooks(applied).includes("timer") && worker?.enabled;
    if (!timer || execution.sleeping || execution.completedAt || execution.blocked) execution.timerAt = null;
    else if (!execution.timerAt || changedSchedule) execution.timerAt = schedules.next(schedule);
    const deadlines = [execution.wakeAt, execution.timerAt].filter(Number.isFinite);
    execution.criteria ??= applied.completionCriteria.map(() => ({ status: "pending" }));
    const owned = config.owner.instanceId === this.bridge.owner.instanceId;
    const { status, phase, ready, fresh } = lifecycle(applied, worker, owned, execution);
    const target = this.bridge.status();
    const error = r.clean(worker?.error || "");
    const needsUpgrade = fresh && worker.enabled && worker.schema !== "csl-guard-state/v2";
    const detail = status === "need_attention" ? needsUpgrade ? "Restart Guard to load the new execution system." : execution.blocked || error || "Guard cannot observe the main session."
      : status === "completed" ? execution.detail || r.clean(worker?.lastAction || "")
      : phase === "starting" ? "Starting Guard"
        : phase === "disconnected" ? "Guard connection unavailable"
        : this.bridge.describeState(target, config.guardId) || execution.detail || worker?.detail || "";
    const value = {
      guardId: config.guardId, generation: config.generation, status, phase, configurationReady: ready,
      name: config.name, role: applied.role, goal: applied.goal, responsibilities: applied.responsibilities,
      completionCriteria: applied.completionCriteria, goalMode: applied.goalMode || "single", schedule,
      hooks: config.hooks, dispatchHooks: r.dispatchHooks(applied), model: applied.model, thinkingLevel: applied.thinkingLevel,
      targetSessionId: config.targetSessionId, targetBlock: config.targetBlock, targetPhase: target.phase, detail, error,
      reportedUnits: this.bridge.latestSupervision(applied, startedAt, execution.batchStartedAt, {
        requireReport: true, generation: config.generation,
      })?.supervision.report.completedUnits ?? null,
      reviewingGoal: status === "monitoring" && Boolean(execution.reviewing), goalProgress: execution.progress ?? null,
      workerPhase: worker?.phase, batch: execution.batch ?? null, nextWakeAt: status === "monitoring" && deadlines.length ? Math.min(...deadlines) : null,
      setupRequired: applied.setupRequired === true, startPending: fresh ? worker.startPending ?? null : null,
      canStartNewSupervision: status === "completed", lastAction: execution.detail || r.clean(worker?.lastAction || ""),
      sessionFile: worker?.sessionFile ?? null, execution,
    };
    const { revision = 0, ...last } = previous ?? {};
    if (JSON.stringify(value) === JSON.stringify(last)) return previous;
    const updated = { ...value, revision: revision + 1 };
    r.write(file, updated);
    return updated;
  }

  publish(config, update) {
    const snapshot = this.snapshot(config, update);
    this.bridge.adapter.changed?.(this.bridge.summaries());
    return snapshot;
  }

  record(config, execution, message, update = {}) {
    const event = { id: r.id(), at: Date.now(), message: r.clean(message, 480) };
    return this.publish(config, { ...update, events: [...execution.events ?? [], event].slice(-16) });
  }

  stopped(config, trigger) {
    const snapshot = this.snapshot(config);
    if (snapshot?.status !== "monitoring" || snapshot.execution.sleeping ||
        snapshot.execution.pending?.id === trigger.id || snapshot.execution.lastEventId === trigger.id || snapshot.execution.queued?.id === trigger.id) return;
    this.record(config, snapshot.execution, trigger.detail, { queued: trigger });
    this.pump(config);
  }

  cancel(config, clearBlock = false) {
    const snapshot = this.snapshot(config);
    if (!snapshot) return;
    this.publish(config, supervision(snapshot.execution, "cancel", clearBlock && snapshot.execution.blocked ? { blocked: null, detail: null, started: false, attempts: 0 } : {}));
  }

  pump(config, snapshot = this.snapshot(config)) {
    if (this.bridge.closed || config.owner.instanceId !== this.bridge.owner?.instanceId || this.bridge.controls.has(config.guardId) || this.running.has(config.guardId)) return;
    if (snapshot?.status !== "monitoring") return;
    const target = this.bridge.status();
    if (target.phase !== "idle" && target.phase !== "waiting_user") return;
    if (["thinking", "tool_running"].includes(snapshot.workerPhase)) return;
    const execution = snapshot.execution;
    const trigger = execution.queued || execution.pending;
    // Do not consume a timed wake while a user prompt prevents delivery.
    if (target.phase === "waiting_user" && !trigger) return;
    if (execution.sleeping && execution.wakeAt > Date.now()) return;
    const timerDue = execution.timerAt && execution.timerAt <= Date.now();
    if (!trigger && !timerDue && execution.started && !(execution.wakeAt && execution.wakeAt <= Date.now())) return;
    const request = trigger || {
      id: r.id(),
      reason: timerDue || execution.wakeAt && execution.sleeping ? "timer" : execution.retryReason || "target_settled",
      observationOnly: !timerDue && !execution.sleeping && execution.retryReason === "timer",
      detail: timerDue || execution.sleeping ? "Scheduled wake reached." : execution.wakeAt ? "Recheck due." : "Guard started supervising the goal.",
    };
    this.running.add(config.guardId);
    void this.evaluate(config, target, snapshot, request).catch(error => this.bridge.adapter.error?.(error)).finally(() => {
      this.running.delete(config.guardId);
    });
  }

  async evaluate(config, target, snapshot, request) {
    const startAt = snapshot.execution.startedAt;
    const scope = snapshot.execution.scope;
    const context = { criterionState: snapshot.execution.criteria, previousCheck: snapshot.execution.detail, trigger: request.detail, currentBatch: snapshot.batch, previousResult: snapshot.execution.batchEvidence, lastVerifiedProgress: snapshot.goalProgress };
    const current = () => {
      if (this.bridge.closed) return null;
      const next = this.bridge.configs().find(item => item.guardId === config.guardId && item.generation === config.generation);
      if (!next) return null;
      const latest = this.snapshot(next);
      return latest?.status === "monitoring" && latest.execution.scope === scope && latest.execution.pending?.id === request.id ? latest : null;
    };
    this.record(config, snapshot.execution, "Guard started evaluating the goal.", supervision(snapshot.execution, "evaluate", {
      pending: request, ...(request.reason === "timer" && snapshot.execution.timerAt <= Date.now() && { timerAt: null }),
    }));
    let decision, evidence;
    try {
      evidence = this.bridge.goalEvidence(config, startAt, snapshot.execution.batchStartedAt);
      decision = await r.request(r.credentials(config), "evaluate_goal", { ownerToken: config.owner.token, status: evidence, context }, 65000);
    } catch (error) {
      const latest = current();
      if (!latest) return;
      const retry = error.code === "BUSY" || error.code === "PAUSED";
      this.record(config, latest.execution, retry ? "Waiting for the Guard worker." : `Supervision blocked. ${error.message}`,
        supervision(latest.execution, retry ? "retry" : "blocked", retry ? { retryReason: request.reason } : { blocked: r.clean(error.message) }));
      return;
    }
    const latest = current();
    if (!latest) return;
    const live = this.bridge.status();
    const scheduleChanged = JSON.stringify(latest.schedule) !== JSON.stringify(snapshot.schedule);
    if (request.reason === "timer" && scheduleChanged) {
      this.record(config, latest.execution, "Schedule changed. Waiting for the new deadline.",
        supervision(latest.execution, "cancel", { started: true, retryReason: null, wakeAt: latest.execution.sleeping ? latest.execution.wakeAt : null }));
      return;
    }
    if (live.revision !== target.revision || live.phase !== target.phase) {
      this.record(config, latest.execution, "The main session changed during evaluation. Waiting for the latest result.", {
        reviewing: false, pending: null, started: false, retryReason: request.reason, wakeAt: latest.execution.sleeping ? Date.now() : null,
      });
      return;
    }
    const criteria = criteriaFor(latest, evidence.goalEvidence, decision);
    const progressEvidence = criteria?.map(item => item.citation).filter(Boolean) ?? [];
    if (decision.kind === "continue") progressEvidence.push(...decision.citations ?? []);
    const progress = progressEvidence.filter(item => item.at > (latest.goalProgress?.at ?? 0)).sort((a, b) => b.at - a.at)[0];
    const patch = { lastEventId: request.id, ...(criteria && { criteria }), ...(progress && { progress, attempts: 0 }) };
    const transition = (event, update) => supervision({ ...latest.execution, ...patch }, event, { ...patch, ...update });
    const retry = detail => this.record(config, latest.execution, detail, transition("retry", { detail, retryReason: request.reason }));
    if (decision.kind === "blocked" && !decision.temporary) {
      this.record(config, latest.execution, `Supervision blocked. ${decision.evidence}`, transition("blocked", { blocked: decision.evidence }));
      return;
    }
    if (!criteria) { retry("Invalid criterion references. Reassess against public evidence."); return; }
    if (decision.kind === "complete") {
      if (!criteria.length || criteria.some(item => item.status !== "verified")) {
        retry("Completion requires evidence for every outstanding criterion.");
        return;
      }
      this.record(config, latest.execution, "Guard verified the goal. Supervision completed.", transition("completed", { detail: decision.evidence }));
      return;
    }
    if (decision.kind === "batch_complete") {
      if (snapshot.goalMode !== "scheduled") {
        retry("The worker reported a batch result for a single goal. Guard will reassess.");
        return;
      }
      const wakeAt = schedules.next(latest.schedule);
      this.record(config, latest.execution, `Batch verified. Next wake set for ${new Date(wakeAt).toISOString()}.`, transition("sleep", {
        wakeAt, detail: "Waiting for the next scheduled task.", batchEvidence: decision.evidence, attempts: 0,
      }));
      return;
    }
    if (decision.kind === "blocked") {
      retry(`Waiting for external dependency. ${decision.evidence}`);
      return;
    }
    if (decision.kind === "wait") { retry("Guard is waiting for a useful next step."); return; }
    if (decision.kind !== "continue") { retry("Guard returned no usable decision."); return; }
    const dispatchConfig = this.bridge.guard(config.guardId);
    const hooks = r.dispatchHooks(dispatchConfig);
    if (request.observationOnly || live.phase !== "idle" || !hooks.includes(request.reason)) {
      this.record(config, latest.execution, this.bridge.describeState(live, config.guardId) || "This event permits observation only.", transition("observe"));
      return;
    }
    try {
      const dispatchStartedAt = Date.now();
      const startingBatch = snapshot.goalMode === "scheduled" && snapshot.execution.sleeping;
      const receipt = this.bridge.propose(dispatchConfig, {
        ...decision, observedRevision: target.revision, reason: request.reason, wakeId: request.id, newScheduledBatch: startingBatch,
      });
      const newBatch = startingBatch && ["claimed", "observed", "settled"].includes(receipt.state);
      if (snapshot.execution.sleeping && !newBatch) {
        retry(`Guard could not start the scheduled task. Delivery ${receipt.state}.`);
        return;
      }
      this.record(config, latest.execution, `Guard instruction ${receipt.state}. ${decision.instruction}`, transition("observe", {
        ...(newBatch && { batch: decision.batch || "Scheduled task", batchStartedAt: dispatchStartedAt, attempts: 0 }),
      }));
    } catch (error) { retry(error.message); }
  }
}

module.exports = { GuardCore };
