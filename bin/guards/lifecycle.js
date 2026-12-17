"use strict";

const r = require("./runtime.js");

// The daemon owns worker transitions. Connection events cannot undo an explicit pause.
function workerPhase(worker, event, targetPhase) {
  if (worker.phase === "stopped") return "stopped";
  switch (event) {
    case "stop": return "stopped";
    case "pause": return "paused";
    case "start": return targetPhase === "waiting_user" ? "waiting_user" : "watching";
    case "disconnect": return worker.phase === "paused" ? "paused" : "disconnected";
    case "connected":
      if (!worker.enabled) return worker.completedAt ? "completed" : "paused";
      return targetPhase === "waiting_user" ? "waiting_user" : "watching";
    case "think": return "thinking";
    case "tool": return "tool_running";
    default: r.fail("INVALID_TRANSITION", `Unknown worker event ${event}`);
  }
}

// Worker events come from persisted heartbeats. A stale process must never authorize work.
function workerState(config, worker, owned) {
  const fresh = owned && worker?.generation === config.generation && Date.now() - worker.heartbeat < 10000;
  if (!fresh) {
    const stopped = worker?.phase === "stopped" || (!owned && r.alive(worker?.process) === false);
    return { fresh, phase: stopped ? "stopped" : "disconnected", state: stopped ? "stopped" : "disconnected" };
  }
  const phase = worker.phase;
  const state = ["starting", "stopped", "disconnected", "paused", "error", "needs_attention", "completed"].includes(phase)
    ? phase : worker.enabled ? "running" : "inactive";
  return { fresh, phase, state };
}

const deliveryEdges = {
  proposed: ["claimed", "discarded"],
  claimed: ["observed", "unknown", "discarded"],
  observed: ["settled", "unknown"],
  unknown: ["settled", "acknowledged"],
};

function transitionDelivery(entry, state) {
  if (!deliveryEdges[entry.state]?.includes(state)) r.fail("INVALID_DELIVERY", `Cannot change ${entry.state} to ${state}`);
  entry.state = state;
  return entry;
}

function supervision(execution, event, patch = {}) {
  const settled = { reviewing: false, pending: null, sleeping: false, retryReason: null, detail: null, wakeAt: null };
  switch (event) {
    case "evaluate": return { started: true, reviewing: true, queued: null, wakeAt: null, ...patch };
    case "cancel": {
      const interrupted = execution.pending || execution.queued;
      return {
        reviewing: false, pending: null, queued: null,
        ...(interrupted && { started: false, retryReason: interrupted.reason }),
        ...(execution.sleeping && !execution.wakeAt && { wakeAt: Date.now() }),
        ...patch,
      };
    }
    case "blocked": return { ...settled, queued: null, ...patch };
    case "completed": return { ...settled, queued: null, completedAt: Date.now(), ...patch };
    case "sleep": return { ...settled, sleeping: true, queued: null, ...patch };
    case "observe": return { ...settled, ...patch };
    case "retry": {
      const attempts = Math.min(6, (patch.attempts ?? execution.attempts ?? 0) + 1);
      const delay = Math.min(300000, 15000 * 2 ** (attempts - 1));
      return { ...settled, sleeping: execution.sleeping, wakeAt: Date.now() + delay, ...patch, attempts };
    }
    default: r.fail("INVALID_TRANSITION", `Unknown supervision event ${event}`);
  }
}

function criteriaFor(snapshot, evidence, decision) {
  const updates = decision.criterionUpdates ?? [];
  if (!Array.isArray(updates) || updates.length > snapshot.completionCriteria.length) return null;
  const seen = new Set();
  const criteria = snapshot.completionCriteria.map((_, index) => snapshot.execution.criteria?.[index] ?? { status: "pending" });
  for (const update of updates) {
    const index = update?.index;
    if (!Number.isInteger(index) || index < 0 || index >= criteria.length || seen.has(index)) return null;
    seen.add(index);
    if (update.invalidate === true) {
      criteria[index] = { status: "invalidated" };
      continue;
    }
    const citation = decision.citations?.[update.citation];
    if (!Number.isInteger(update.citation) || !citation?.excerpt?.trim() || !evidence.some(item =>
      item.id === citation.id && item.at === citation.at && item.text.includes(citation.excerpt))) return null;
    criteria[index] = { status: "verified", citation };
  }
  return criteria;
}

module.exports = { workerPhase, workerState, transitionDelivery, supervision, criteriaFor };
