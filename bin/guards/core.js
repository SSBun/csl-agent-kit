"use strict";

const path = require("node:path");
const r = require("./runtime.js");
const schedules = require("./schedule.js");
const RECHECK_MS = 15000;

function lifecycle(config, worker, owned, execution) {
  const fresh = owned && worker?.generation === config.generation && Date.now() - worker.heartbeat < 10000;
  const phase = fresh ? worker.phase : worker?.phase === "stopped" || !owned && r.alive(worker?.process) === false ? "stopped" : "disconnected";
  const ready = r.missingSupervisionFields(config).length === 0;
  if (execution?.completedAt || worker?.completedAt) return { status: "completed", phase, ready, fresh };
  const upgrade = fresh && worker.enabled && worker.schema !== "csl-guard-state/v2";
  if (upgrade || worker?.spawnFailed || ["needs_attention", "error"].includes(phase) || phase === "stopped" && worker?.error || owned && !fresh && worker?.enabled || fresh && worker.enabled && execution?.blocked) {
    return { status: "need_attention", phase, ready, fresh };
  }
  if (fresh && worker.enabled && phase !== "starting") return { status: "monitoring", phase, ready, fresh };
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
    if (execution.sleeping && previous && JSON.stringify(schedule) !== JSON.stringify(previous.schedule)) execution.wakeAt = schedules.next(schedule);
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
      reviewingGoal: status === "monitoring" && Boolean(execution.reviewing), goalProgress: execution.progress ?? null,
      batch: execution.batch ?? null, nextWakeAt: status === "monitoring" ? execution.wakeAt ?? null : null,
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
    this.publish(config, { reviewing: false, pending: null, queued: null, ...(clearBlock && snapshot.execution.blocked && { blocked: null, detail: null, started: false }) });
  }

  pump(config) {
    if (this.bridge.closed || config.owner.instanceId !== this.bridge.owner?.instanceId || this.bridge.controls.has(config.guardId) || this.running.has(config.guardId)) return;
    const { worker } = this.load(config);
    if (worker?.schema !== "csl-guard-state/v2") return;
    const snapshot = this.snapshot(config);
    if (snapshot?.status !== "monitoring") return;
    const target = this.bridge.status();
    if (target.phase !== "idle" && target.phase !== "waiting_user") return;
    if (["thinking", "tool_running"].includes(worker.phase)) return;
    const execution = snapshot.execution;
    const trigger = execution.queued || execution.pending;
    if (execution.sleeping && execution.wakeAt > Date.now()) return;
    if (!trigger && execution.started && !(execution.wakeAt && execution.wakeAt <= Date.now())) return;
    const request = trigger || {
      id: r.id(),
      reason: execution.wakeAt && execution.sleeping ? "timer" : execution.retryReason || "target_settled",
      detail: execution.wakeAt ? execution.sleeping ? "Scheduled wake reached." : "Recheck due." : "Guard started supervising the goal.",
    };
    this.running.add(config.guardId);
    void this.evaluate(config, worker, target, snapshot, request).catch(error => this.bridge.adapter.error?.(error)).finally(() => {
      this.running.delete(config.guardId);
    });
  }

  async evaluate(config, worker, target, snapshot, request) {
    const startAt = worker.supervisionStartedAt;
    const scope = snapshot.execution.scope;
    const context = { trigger: request.detail, currentBatch: snapshot.batch, previousResult: snapshot.execution.batchEvidence, lastVerifiedProgress: snapshot.goalProgress };
    const current = () => {
      if (this.bridge.closed) return null;
      const next = this.bridge.configs().find(item => item.guardId === config.guardId && item.generation === config.generation);
      if (!next) return null;
      const latest = this.snapshot(next);
      return latest?.status === "monitoring" && latest.execution.scope === scope && latest.execution.pending?.id === request.id ? latest : null;
    };
    this.record(config, snapshot.execution, "Guard started evaluating the goal.", { started: true, reviewing: true, pending: request, queued: null, wakeAt: null });
    let decision;
    try {
      const evidence = this.bridge.goalEvidence(config, startAt, snapshot.execution.batchStartedAt);
      decision = await r.request(r.credentials(config), "evaluate_goal", { ownerToken: config.owner.token, status: evidence, context }, 65000);
    } catch (error) {
      const latest = current();
      if (!latest) return;
      const retry = error.code === "BUSY" || error.code === "PAUSED";
      this.record(config, latest.execution, retry ? "Waiting for the Guard worker." : `Supervision blocked. ${error.message}`, {
        reviewing: false, pending: null, sleeping: retry && latest.execution.sleeping, wakeAt: retry ? Date.now() + RECHECK_MS : null,
        retryReason: retry ? request.reason : null, blocked: retry ? null : r.clean(error.message),
      });
      return;
    }
    const latest = current();
    if (!latest) return;
    const live = this.bridge.status();
    if (live.revision !== target.revision || live.phase !== target.phase) {
      this.record(config, latest.execution, "The main session changed during evaluation. Waiting for the latest result.", {
        reviewing: false, pending: null, started: false, wakeAt: latest.execution.sleeping ? Date.now() : null,
      });
      return;
    }
    const base = { reviewing: false, pending: null, sleeping: false, retryReason: null, lastEventId: request.id, detail: null };
    const retry = detail => this.record(config, latest.execution, detail, {
      ...base, detail, sleeping: snapshot.execution.sleeping, wakeAt: Date.now() + RECHECK_MS, retryReason: request.reason,
    });
    if (decision.kind === "complete") {
      this.record(config, latest.execution, "Guard verified the goal. Supervision completed.", { ...base, completedAt: Date.now(), detail: decision.evidence });
      return;
    }
    if (decision.kind === "batch_complete") {
      if (snapshot.goalMode !== "scheduled") {
        retry("The worker reported a batch result for a single goal. Guard will reassess.");
        return;
      }
      const wakeAt = schedules.next(latest.schedule);
      this.record(config, latest.execution, `Batch verified. Next wake set for ${new Date(wakeAt).toISOString()}.`, {
        ...base, sleeping: true, wakeAt, detail: "Waiting for the next scheduled task.", batchEvidence: decision.evidence,
      });
      return;
    }
    if (decision.kind === "blocked") {
      this.record(config, latest.execution, `Supervision blocked. ${decision.evidence}`, { ...base, blocked: decision.evidence });
      return;
    }
    if (decision.kind === "wait") { retry("Guard is waiting for a useful next step."); return; }
    if (decision.kind !== "continue") { retry("Guard returned no usable decision."); return; }
    const dispatchConfig = this.bridge.guard(config.guardId);
    const hooks = r.dispatchHooks(dispatchConfig);
    if (live.phase !== "idle" || !hooks.includes(request.reason)) {
      const timerOnly = live.phase === "idle" && hooks.length === 1 && hooks.includes("timer");
      const wait = timerOnly ? { sleeping: true, wakeAt: schedules.next(latest.schedule) } : {};
      this.record(config, latest.execution, this.bridge.describeState(live, config.guardId) || "This event permits observation only.", { ...base, ...wait });
      return;
    }
    const progress = decision.citations?.find(item => item.at > (latest.goalProgress?.at ?? 0));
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
      this.record(config, latest.execution, `Guard instruction ${receipt.state}. ${decision.instruction}`, {
        ...base, ...(progress && { progress }), ...(newBatch && { batch: decision.batch || "Scheduled task", batchStartedAt: dispatchStartedAt }),
      });
    } catch (error) { retry(error.message); }
  }
}

module.exports = { GuardCore };
