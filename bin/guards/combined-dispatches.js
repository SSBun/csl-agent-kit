"use strict";

const path = require("node:path");
const r = require("./runtime.js");
const WAIT_MS = 15 * 60 * 1000;

class CombinedDispatches {
  constructor(bridge) {
    this.bridge = bridge;
    this.pending = new Map();
  }

  async begin(config, { requestId, request }, options, alreadyMonitoring) {
    if (!request || typeof requestId !== "string" || !r.ID.test(requestId)) r.fail("INVALID_INPUT", "An explicit dispatch request is required.");
    const prompt = r.text(request.prompt, "instruction");
    if (typeof request.waitForIdle !== "boolean" || typeof request.resume !== "boolean") r.fail("INVALID_INPUT", "Specify the monitoring and dispatch conditions.");
    const requestKey = JSON.stringify([prompt, request.waitForIdle, request.resume, request.afterResume === true]);
    const { viewer } = options;
    const previous = viewer.combinedReceipts?.get(requestId);
    if (previous) {
      if (previous.requestKey !== requestKey) r.fail("ID_CONFLICT", "This request ID already refers to a different message.");
      return previous.receipt;
    }
    const { guardId, generation } = config;
    if (this.pending.has(guardId)) r.fail("DISPATCH_PENDING", "Cancel the pending dispatch before submitting another combined request.");
    const item = { prompt, waitForIdle: request.waitForIdle, afterResume: request.afterResume === true, guardId, generation, requestId, viewer,
      task: this.bridge.status().task, scope: options.intentScope, expiresAt: Date.now() + WAIT_MS, preparing: true };
    this.pending.set(guardId, item);
    let result;
    try {
      if (request.resume) {
        result = await this.bridge.controlOwned(guardId, "resume", { intentScope: options.intentScope }, options);
        item.resume = result.phase === "starting" || result.startPending ? "starting" : "monitoring";
        if (generation !== result.generation) {
          item.generation = result.generation;
          item.awaitingViewer = true;
          if (item.scope) item.scope = this.bridge.intentScope(this.bridge.guard(guardId));
        }
      } else item.resume = "unchanged";
    } catch (error) {
      item.resume = error.code ? "failed" : "unknown";
      item.resumeCode = error.code;
      item.resumeReason = r.clean(error.message, 180);
      if (item.afterResume || !["SETUP_INCOMPLETE", "ROUND_COMPLETED"].includes(error.code)) this.finish(item, "blocked", "resume_required");
    }
    const receipt = { generation: item.generation, phase: result?.phase, resume: item.resume === "monitoring" && alreadyMonitoring ? "active" : item.resume, resumeCode: item.resumeCode, resumeReason: item.resumeReason,
      dispatch: item.dispatch || (item.resume === "starting" ? "starting" : "checking"), reason: item.reason };
    item.receipt = receipt;
    item.preparing = false;
    viewer.combinedReceipts ??= new Map();
    viewer.combinedReceipts.set(requestId, { requestKey, receipt });
    if (viewer.combinedReceipts.size > 32) viewer.combinedReceipts.delete(viewer.combinedReceipts.keys().next().value);
    setImmediate(() => this.advance());
    return receipt;
  }

  notify(item, update) {
    if (item.receipt) Object.assign(item.receipt, update);
    if (item.preparing || this.bridge.viewers.get(item.guardId) !== item.viewer) return;
    try { item.viewer.client.send({ type: "combined_update", requestId: item.requestId, ...update }); }
    catch { /* The connection closed before this display update. */ }
  }

  finish(item, dispatch, reason) {
    if (this.pending.get(item.guardId) !== item) return;
    this.pending.delete(item.guardId);
    item.dispatch = dispatch;
    item.reason = reason;
    this.notify(item, { dispatch, reason });
  }

  cancel(guardId, reason, viewer) {
    const item = this.pending.get(guardId);
    if (!item || item.sending || viewer && item.viewer !== viewer) return false;
    this.finish(item, "cancelled", reason);
    return true;
  }

  reconnect(config, viewer) {
    const item = this.pending.get(config.guardId);
    if (item?.generation === config.generation && item.viewer === viewer) item.awaitingViewer = false;
  }

  overlaps(task) {
    return [...this.pending.values()].some(item => this.bridge.mayOverlap(item, task));
  }

  advance() {
    for (const item of this.pending.values()) {
      if (item.preparing || item.checking || item.sending) continue;
      item.checking = true;
      void this.dispatch(item).catch(error => {
        const state = item.sending && !error.code ? "unknown" : "blocked";
        this.finish(item, state, error.code || "dispatch_failed");
      }).finally(() => { item.checking = false; });
    }
  }

  ready(item) {
    const { bridge } = this;
    if (this.pending.get(item.guardId) !== item) return null;
    if (Date.now() >= item.expiresAt) { this.finish(item, "cancelled", "expired"); return null; }
    const config = bridge.guard(item.guardId);
    const status = bridge.status();
    if (bridge.closed || bridge.viewers.get(item.guardId) !== item.viewer || config.generation !== item.generation || config.owner.instanceId !== bridge.owner.instanceId || status.task !== item.task || item.scope && item.scope !== bridge.intentScope(config, status)) {
      this.finish(item, "cancelled", "context_changed");
      return null;
    }
    if (["waiting_user", "stopped", "closed"].includes(status.phase)) {
      this.finish(item, "blocked", status.phase);
      return null;
    }
    const state = r.read(path.join(r.location(bridge.targetId, config.guardId), "state.json"));
    if (item.resume === "starting") {
      if (state?.spawnFailed || ["stopped", "needs_attention"].includes(state?.phase)) {
        this.notify(item, { resume: "failed", resumeReason: r.clean(state.error || "Guard startup failed.", 180) });
        this.finish(item, "blocked", "resume_required");
        return null;
      }
      if (!state?.enabled || state.phase === "starting" || item.awaitingViewer) return null;
      item.resume = "monitoring";
      this.notify(item, { resume: "monitoring" });
    }
    if (item.resume === "monitoring" && (!state?.enabled || state.generation !== item.generation)) {
      this.finish(item, "cancelled", "monitoring_stopped");
      return null;
    }
    bridge.requireNewDelivery(item.prompt, status.task);
    if (status.phase === "running" && item.waitForIdle) {
      if (item.dispatch !== "queued") {
        item.dispatch = "queued";
        this.notify(item, { dispatch: "queued" });
      }
      return null;
    }
    if (status.phase !== "idle") { this.finish(item, "blocked", status.phase); return null; }
    return config;
  }

  async dispatch(item) {
    const config = this.ready(item);
    if (!config) return;
    const verified = await r.request(r.credentials(config), "viewer_authorize", { controlToken: item.viewer.controlToken }, 3000);
    if (!verified.authorized) { this.finish(item, "cancelled", "viewer_changed"); return; }
    const current = this.ready(item);
    if (!current) return;
    item.sending = true;
    const { state } = await this.bridge.dispatchManual(current, item);
    const result = ["observed", "settled"].includes(state) ? "received" : ["discarded", "proposed", "acknowledged"].includes(state) ? "blocked" : "unknown";
    this.finish(item, result, state);
  }
}

module.exports = { CombinedDispatches };
