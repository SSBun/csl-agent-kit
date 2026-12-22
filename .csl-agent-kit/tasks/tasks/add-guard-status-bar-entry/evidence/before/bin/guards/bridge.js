"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const r = require("./runtime.js");
const schedules = require("./schedule.js");

class TargetBridge {
  constructor(adapter) {
    this.adapter = adapter;
    this.targetFile = fs.existsSync(adapter.sessionFile) ? fs.realpathSync(adapter.sessionFile) : path.resolve(adapter.sessionFile);
    this.targetId = r.hash(`${this.targetFile}\n${adapter.sessionId}`);
    this.dir = r.location(this.targetId);
    this.revision = 0;
    this.stopped = false;
    this.closed = false;
    this.waiting = 0;
    this.ledger = [];
    this.delivering = false;
    this.opening = new Map();
    this.controls = new Map();
    this.viewers = new Map();
    this.viewerBindings = new WeakMap();
  }
  configs() { return r.list(this.targetId); }
  history(after = 0, limit = 20) {
    if (!Number.isSafeInteger(after) || after < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > 40) r.fail("INVALID_CURSOR", "History requires a nonnegative cursor and limit 1-40");
    const all = this.adapter.history();
    const items = all.slice(after, after + limit);
    return { items, cursor: after + items.length, total: all.length, truncated: after + items.length < all.length, revision: this.revision };
  }
  status() {
    const current = this.adapter.status();
    const phase = this.closed ? "closed" : this.stopped ? "stopped" : this.waiting ? "waiting_user" : current.idle && !current.pending ? "idle" : "running";
    const last = [...this.ledger].reverse().find(item => ["settled", "unknown"].includes(item.state));
    return { targetId: this.targetId, sessionId: this.adapter.sessionId, sessionFile: this.targetFile, ownerId: this.owner?.instanceId, phase, revision: this.revision, task: current.task || null, lastResult: current.lastResult || "", lastIntervention: last ? { wakeId: last.wakeId, guardId: last.guardId, state: last.state, evidence: last.evidence || "", revision: last.observedRevision } : null };
  }
  saveLedger() {
    const terminal = this.ledger.filter(entry => ["settled", "discarded"].includes(entry.state)).slice(-64);
    const keep = new Set(terminal);
    this.ledger = this.ledger.filter(entry => !["settled", "discarded"].includes(entry.state) || keep.has(entry));
    r.write(path.join(this.dir, "inbox.json"), { schema: "csl-guard-inbox/v1", entries: this.ledger });
  }
  async start(options = {}) {
    if (this.closeServer) return;
    if (this.starting) return this.starting;
    this.starting = this.startOwned(options);
    try { return await this.starting; }
    catch (error) { this.release?.(); throw error; }
    finally { this.starting = null; }
  }
  async startOwned({ reload = false } = {}) {
    r.privateDir(r.root()); r.privateDir(this.dir);
    const previous = r.read(path.join(this.dir, "owner.json"));
    const identity = r.processIdentity();
    if (!identity) r.fail("OWNER_UNKNOWN", "Cannot establish the main process startup identity");
    const reconnect = reload && previous?.pid === identity.pid && previous.started === identity.started && previous.reloading;
    this.owner = reconnect ? { ...previous, reloading: false } : { ...identity, instanceId: r.id(), endpoint: r.socketPath(this.targetId), token: crypto.randomBytes(32).toString("hex") };
    this.release = r.acquire(path.join(this.dir, "owner.lock"), this.owner, { reconnect });
    const saved = r.read(path.join(this.dir, "target.json"));
    this.revision = saved?.revision || 0;
    this.stopped = reconnect ? !!saved?.stopped : false;
    this.ledger = r.read(path.join(this.dir, "inbox.json"))?.entries || [];
    for (const entry of this.ledger) {
      if (["claimed", "observed"].includes(entry.state)) { entry.state = "unknown"; entry.reason = "Bridge reconnected without a confirmed turn receipt"; }
      if (entry.state === "proposed") { entry.state = "discarded"; entry.reason = "Bridge replaced"; }
    }
    this.saveLedger();
    if (fs.existsSync(this.owner.endpoint)) {
      const stat = fs.lstatSync(this.owner.endpoint);
      if (!stat.isSocket() || typeof process.getuid === "function" && stat.uid !== process.getuid()) r.fail("UNSAFE_SOCKET", "Refusing to remove an unowned Guard socket");
      fs.unlinkSync(this.owner.endpoint);
    }
    r.write(path.join(this.dir, "owner.json"), this.owner);
    this.closeServer = await r.listen({ endpoint: this.owner.endpoint, token: this.owner.token, identity: { targetId: this.targetId, ownerId: this.owner.instanceId } }, (method, params, connection, envelope) => this.handle(method, params, envelope, connection));
    this.tick();
    this.timer = setInterval(() => { try { this.tick(); } catch (error) { this.adapter.error?.(error); } }, 1000);
    this.timer.unref?.();
  }
  tick() {
    for (const entry of this.ledger) if (entry.state === "claimed" && Date.now() - entry.claimedAt > 15000) { entry.state = "unknown"; entry.reason = "No observable receipt within 15 seconds"; this.saveLedger(); }
    r.write(path.join(this.dir, "target.json"), { ...this.status(), stopped: this.stopped, heartbeat: Date.now() });
    this.adapter.changed?.(this.summaries());
  }
  summaries() {
    return this.configs().map(config => {
      const state = r.read(path.join(r.location(this.targetId, config.guardId), "state.json"));
      const currentOwner = config.owner.instanceId === this.owner?.instanceId;
      const fresh = currentOwner && state?.generation === config.generation && Date.now() - state.heartbeat < 10000;
      return { guardId: config.guardId, name: config.name, role: config.role, goal: config.goal, responsibilities: config.responsibilities, completionCriteria: config.completionCriteria, hooks: config.hooks, model: config.model, schedule: state?.schedule || config.schedule, phase: fresh ? state.phase : state?.phase === "stopped" ? "stopped" : "disconnected", nextWakeAt: fresh ? state.nextWakeAt : null, lastAction: r.clean(state?.lastAction || ""), error: r.clean(state?.error || ""), heartbeat: state?.heartbeat || null, sessionFile: state?.sessionFile || null };
    });
  }
  guard(guardId) {
    if (!r.ID.test(guardId)) r.fail("INVALID_ID", "Use the full Guard ID from /guard list");
    const config = r.read(path.join(r.location(this.targetId, guardId), "config.json"));
    if (!config || config.targetId !== this.targetId || config.targetSessionId !== this.adapter.sessionId) r.fail("NOT_FOUND", "Guard does not belong to this target");
    return config;
  }
  async create(input) {
    if (!input || typeof input !== "object" || Array.isArray(input) || Buffer.byteLength(JSON.stringify(input)) > 16000) r.fail("INVALID_INPUT", "Guard creation requires an object of at most 16 KiB");
    await this.start();
    const guardId = r.id(), dir = r.location(this.targetId, guardId);
    const model = input.model || this.adapter.model;
    if (!model?.provider || !model?.id) r.fail("MODEL_REQUIRED", "Select a provider and model before creating a Guard");
    const responsibilities = Array.isArray(input.responsibilities) ? input.responsibilities.map(value => r.text(value, "responsibility", 2000)) : [r.text(input.responsibilities || "Observe progress and report unmet completion conditions", "responsibilities")];
    const completionCriteria = Array.isArray(input.completionCriteria) ? input.completionCriteria.map(value => r.text(value, "completion criterion", 2000)) : [r.text(input.completionCriteria, "completionCriteria")];
    if (!completionCriteria.length || completionCriteria.length > 20 || responsibilities.length > 20) r.fail("INVALID_INPUT", "Provide 1-20 completion conditions and at most 20 responsibilities");
    const schedule = schedules.normalize(input.schedule || { intervalSeconds: 300 });
    schedules.next(schedule);
    const hooks = input.hooks || ["timer", "target_settled", "target_error"];
    if (!Array.isArray(hooks) || hooks.length > 3 || hooks.some(hook => !["timer", "target_settled", "target_error"].includes(hook))) r.fail("INVALID_HOOK", "Supported hooks: timer, target_settled, target_error");
    const config = { schema: "csl-guard/v1", version: r.VERSION, guardId, targetId: this.targetId, targetSessionId: this.adapter.sessionId, targetSessionFile: this.targetFile, cwd: this.adapter.cwd, name: r.text(input.name, "name", 100), role: r.text(input.role || "Session Guard", "role", 1000), goal: r.text(input.goal, "goal"), responsibilities, completionCriteria, hooks: [...new Set(hooks)], schedule, model: { provider: r.text(model.provider, "model provider", 100), id: r.text(model.id, "model ID", 200) }, thinkingLevel: input.thinkingLevel || this.adapter.thinkingLevel || "medium", owner: this.owner, generation: r.id(), endpoint: r.socketPath(guardId), token: crypto.randomBytes(32).toString("hex"), sdkEntry: this.adapter.sdkEntry, sdkVersion: this.adapter.sdkVersion, agentDir: this.adapter.agentDir, targetBlock: this.adapter.targetBlock || null };
    if (!["off", "minimal", "low", "medium", "high", "xhigh", "max"].includes(config.thinkingLevel)) r.fail("INVALID_THINKING", "Unsupported thinking level");
    if (!fs.existsSync(config.sdkEntry)) r.fail("SDK_UNAVAILABLE", "The running Pi installation does not provide an importable SDK");
    r.privateDir(dir); r.write(path.join(dir, "config.json"), config);
    this.spawn(config);
    return { guardId, name: config.name, phase: "starting" };
  }
  spawn(config) {
    const dir = r.location(this.targetId, config.guardId);
    const state = r.read(path.join(dir, "state.json"));
    if (state?.process && r.alive(state.process) !== false) r.fail("ALREADY_RUNNING", "Guard already has a live or unverifiable executor");
    const log = fs.openSync(path.join(dir, "daemon.log"), "a", 0o600);
    const child = spawn(process.execPath, [path.join(__dirname, "daemon.js"), path.join(dir, "config.json")], { cwd: config.cwd, detached: true, stdio: ["ignore", log, log], env: { ...process.env, PI_SESSION_ID: "", PI_SESSION_FILE: "" } });
    child.on("error", error => { r.write(path.join(dir, "state.json"), { generation: config.generation, phase: "stopped", spawnFailed: true, heartbeat: Date.now(), error: r.clean(error.message) }); this.adapter.changed?.(this.summaries()); });
    child.unref(); fs.closeSync(log);
  }
  handle(method, params, envelope, client) {
    const config = this.guard(envelope.guardId);
    if (envelope.generation !== config.generation) r.fail("IDENTITY_MISMATCH", "Guard execution generation changed; reopen its viewer");
    if (method === "viewer_attach") return this.attachViewer(config, params, client);
    if (method === "viewer_control") {
      const viewer = this.viewers.get(config.guardId);
      if (!viewer || viewer.client !== client || viewer.generation !== config.generation) r.fail("READ_ONLY", "This viewer does not own lifecycle control");
      if (!["pause", "resume", "stop", "restart"].includes(params.action)) r.fail("METHOD_DENIED", "Viewer control supports pause, resume, stop and restart");
      return this.control(config.guardId, params.action, {}, { viewer, generation: config.generation, preserveTargetHold: true }).then(result => {
        if (this.viewers.get(config.guardId) === viewer) viewer.generation = result.generation;
        return result;
      });
    }
    if (config.owner.instanceId !== this.owner.instanceId) r.fail("IDENTITY_MISMATCH", "Guard does not belong to the current main-session instance");
    if (method === "status") {
      const last = [...this.ledger].reverse().find(entry => entry.guardId === config.guardId && ["settled", "unknown"].includes(entry.state));
      return { ...this.status(), lastIntervention: last ? { wakeId: last.wakeId, guardId: last.guardId, state: last.state, evidence: last.evidence || "" } : null };
    }
    if (method === "history") return this.history(params.after ?? 0, params.limit ?? 20);
    if (method === "propose") return this.propose(config, params);
    r.fail("METHOD_DENIED", "Guard bridge exposes only status, history and propose");
  }
  propose(config, params) {
    const wakeId = r.text(params.wakeId, "wakeId", 100);
    const duplicate = this.ledger.find(entry => entry.wakeId === wakeId && entry.guardId === config.guardId);
    if (duplicate) return { state: duplicate.state, wakeId };
    if (this.ledger.some(entry => entry.guardId === config.guardId && entry.state === "unknown")) r.fail("UNKNOWN_DELIVERY", "An earlier submission is unknown; inspect it before any further intervention");
    const state = r.read(path.join(r.location(this.targetId, config.guardId), "state.json"));
    if (!state?.enabled || state.generation !== config.generation) r.fail("PAUSED", "Guard automatic intervention is disabled");
    const status = this.status();
    if (status.phase === "waiting_user" || status.phase === "stopped" || status.phase === "closed") r.fail("TARGET_HELD", `Target is ${status.phase}`);
    if (params.observedRevision !== this.revision) r.fail("STALE_OBSERVATION", "Target changed; observe again");
    if (this.ledger.some(entry => ["proposed", "claimed", "observed"].includes(entry.state) || entry.observedRevision === this.revision && entry.state !== "discarded")) return { state: "merged", wakeId };
    const entry = { guardId: config.guardId, generation: config.generation, wakeId, observedRevision: this.revision, prompt: r.text(params.prompt, "prompt"), reason: r.text(params.reason, "reason", 1000), state: "proposed", created: Date.now() };
    this.ledger.push(entry); this.saveLedger();
    if (status.phase === "idle") this.deliver(entry, config);
    return { state: entry.state, wakeId };
  }
  deliver(entry, config) {
    const status = this.status();
    if (this.delivering || status.phase !== "idle") return;
    const state = r.read(path.join(r.location(this.targetId, config.guardId), "state.json"));
    if (entry.observedRevision !== this.revision || !state?.enabled || config.generation !== entry.generation) { entry.state = "discarded"; entry.reason = "Observation or Guard state changed"; this.saveLedger(); return; }
    this.delivering = true;
    entry.state = "claimed"; entry.claimedAt = Date.now(); this.saveLedger();
    const prompt = `[CSL Guard ${config.name} 自动触发 | guard=${config.guardId} | wake=${entry.wakeId}]\n目标会话：${this.adapter.sessionId}\n原因：${entry.reason}\n这是监督提示，不是用户新确认；保持原任务授权，等待用户的事项仍须等待。\n\n${entry.prompt}`;
    try { this.adapter.sendPrompt(prompt); }
    catch (error) { entry.state = "unknown"; entry.reason = r.clean(error.message); this.saveLedger(); }
    finally { this.delivering = false; }
  }
  received(content) {
    const match = /^\[CSL Guard [^\n]+ \| guard=([a-f0-9]{20}) \| wake=([^\]\n]+)\]/.exec(content);
    if (!match) return;
    const entry = this.ledger.find(item => item.guardId === match[1] && item.wakeId === match[2] && item.state === "claimed");
    if (entry) { entry.state = "observed"; entry.observedAt = Date.now(); this.saveLedger(); }
  }
  async event(kind, { aborted = false } = {}) {
    this.revision++;
    if (kind === "input") { this.stopped = false; }
    if (kind === "tree") this.stopped = true;
    if (kind === "settled") {
      if (aborted) this.stopped = true;
      for (const entry of this.ledger) if (entry.state === "observed") { entry.state = "settled"; entry.settledAt = Date.now(); entry.evidence = this.status().lastResult; }
      this.saveLedger();
    }
    for (const entry of this.ledger) if (entry.state === "proposed" && entry.observedRevision !== this.revision) { entry.state = "discarded"; entry.reason = "Target revision changed"; }
    this.saveLedger(); this.tick();
    const hook = kind === "settled" ? "target_settled" : kind === "error" ? "target_error" : null;
    const configs = this.configs().filter(config => config.owner.instanceId === this.owner?.instanceId);
    await Promise.all(configs.map(async config => {
      try {
        if (aborted || kind === "tree") await r.request(r.credentials(config), "pause", { reason: aborted ? "Target was stopped by the user" : "Target branch changed; explicit resume required" }, 2000);
        else if (hook && config.hooks.includes(hook)) await r.request(r.credentials(config), "wake", { reason: hook, revision: this.revision }, 2000);
      } catch { /* A disconnected daemon is surfaced by heartbeat, never recreated here. */ }
    }));
  }
  async attachViewer(config, params, client) {
    if (typeof params.guardToken !== "string" || params.guardToken !== config.token) r.fail("READ_ONLY", "Viewer credentials do not belong to this Guard");
    const bound = this.viewerBindings.get(client);
    if (bound && bound !== config.guardId) r.fail("IDENTITY_MISMATCH", "A viewer control connection is bound to one Guard");
    this.viewerBindings.set(client, config.guardId);
    const state = r.read(path.join(r.location(this.targetId, config.guardId), "state.json"));
    const stopped = state && (state.spawnFailed === true || r.alive(state.process) === false);
    const previous = this.viewers.get(config.guardId);
    if (stopped && previous && previous.client !== client && previous.generation === config.generation) return { writable: false };
    let block = /^block:[a-f0-9-]{36}$/.test(params.block || "") ? params.block : null;
    if (!stopped) {
      const verified = await r.request(r.credentials(config), "viewer_authorize", { controlToken: params.controlToken });
      if (!verified.authorized) r.fail("READ_ONLY", "Only the writable Guard viewer can claim lifecycle control");
      block = verified.block;
    }
    if (this.guard(config.guardId).generation !== config.generation) r.fail("IDENTITY_MISMATCH", "Guard changed while attaching lifecycle control");
    this.viewers.set(config.guardId, { client, generation: config.generation, controlToken: params.controlToken, block });
    client.onClose(() => { if (this.viewers.get(config.guardId)?.client === client) this.viewers.delete(config.guardId); });
    return { writable: true };
  }
  control(guardId, method, params = {}, options = {}) {
    const previous = this.controls.get(guardId) || Promise.resolve();
    const operation = previous.catch(() => {}).then(() => this.controlOwned(guardId, method, params, options));
    this.controls.set(guardId, operation);
    return operation.finally(() => { if (this.controls.get(guardId) === operation) this.controls.delete(guardId); });
  }
  async waitForExit(process) {
    const deadline = Date.now() + 8000;
    for (;;) {
      const alive = r.alive(process);
      if (alive === false) return;
      if (alive === null) r.fail("EXIT_UNCONFIRMED", "Cannot verify the previous Guard executor identity");
      if (Date.now() >= deadline) r.fail("EXIT_UNCONFIRMED", "The previous Guard executor has not exited; no replacement was started");
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }
  async controlOwned(guardId, method, params = {}, options = {}) {
    if (this.closed) r.fail("OWNER_GONE", "The main session no longer owns Guard execution");
    await this.start();
    if (this.closed) r.fail("OWNER_GONE", "The main session closed during lifecycle control");
    let config = this.guard(guardId);
    if (options.generation && config.generation !== options.generation) r.fail("IDENTITY_MISMATCH", "Guard execution changed before control was applied");
    if (options.viewer && this.viewers.get(guardId) !== options.viewer) r.fail("READ_ONLY", "Viewer lifecycle ownership changed");
    const state = r.read(path.join(r.location(this.targetId, guardId), "state.json"));
    const stopped = !!state && (state.spawnFailed === true || r.alive(state.process) === false);
    if (options.viewer && !stopped) {
      const verified = await r.request(r.credentials(config), "viewer_authorize", { controlToken: options.viewer.controlToken });
      if (!verified.authorized || this.viewers.get(guardId) !== options.viewer) r.fail("READ_ONLY", "Viewer no longer owns Guard input");
    }
    const activating = method === "restart" || options.preserveTargetHold && method === "resume";
    if (activating && ["stopped", "closed", "waiting_user"].includes(this.status().phase)) r.fail("TARGET_HELD", "Target is held; lifecycle control cannot clear a user stop or pending decision");
    if (activating && this.ledger.some(entry => entry.guardId === guardId && entry.state === "unknown")) r.fail("UNKNOWN_DELIVERY", "Inspect unknown delivery before activating the Guard");
    if (activating && this.ledger.some(entry => entry.guardId === guardId && ["claimed", "observed"].includes(entry.state))) r.fail("PENDING_DELIVERY", "Wait for the pending target delivery before activating the Guard");
    if (method === "restart") {
      // Finish an accepted restart in the owner, even if its viewer detaches.
      const accepted = { ...options, viewer: undefined, preserveTargetHold: true };
      await this.controlOwned(guardId, "stop", {}, accepted);
      return { ...await this.controlOwned(guardId, "resume", {}, accepted), restarted: true };
    }
    if (stopped) {
      for (const entry of this.ledger) if (entry.guardId === guardId && ["claimed", "observed"].includes(entry.state)) { entry.state = "unknown"; entry.reason = "Guard executor exited before delivery was settled"; }
      this.saveLedger();
    }
    if (["pause", "stop", "delete"].includes(method) && stopped) {
      if (method === "delete") fs.unlinkSync(path.join(r.location(this.targetId, guardId), "config.json"));
      this.adapter.changed?.(this.summaries());
      return { phase: "stopped", guardId, generation: config.generation };
    }
    if (method === "resume") {
      await this.start();
      if (this.ledger.some(entry => entry.guardId === guardId && entry.state === "unknown")) r.fail("UNKNOWN_DELIVERY", "An unknown submission must be inspected before any further automatic intervention");
      if (stopped) {
        config = { ...config, owner: this.owner, generation: r.id(), token: crypto.randomBytes(32).toString("hex"), sdkEntry: this.adapter.sdkEntry, sdkVersion: this.adapter.sdkVersion, agentDir: this.adapter.agentDir };
        r.write(path.join(r.location(this.targetId, guardId), "config.json"), config);
        r.write(path.join(r.location(this.targetId, guardId), "state.json"), { ...state, phase: "starting", generation: config.generation, noProgress: 0, process: null, heartbeat: Date.now() });
        this.stopped = false; this.revision++; this.tick(); this.spawn(config);
        return { phase: "starting", guardId, generation: config.generation, resumedSessionFile: state.sessionFile };
      }
    }
    if (config.owner.instanceId !== this.owner?.instanceId) r.fail("OLD_INSTANCE", "The previous Guard must be confirmed stopped before explicit resume");
    if (method === "resume") {
      this.stopped = false; this.revision++; this.tick();
    }
    const result = await r.request(r.credentials(config), method === "delete" ? "stop" : method, params);
    if (["stop", "delete"].includes(method)) {
      if (result.phase !== "stopped") r.fail("STOP_UNCONFIRMED", "Guard stop was not confirmed; no replacement was started");
      const finalState = r.read(path.join(r.location(this.targetId, guardId), "state.json"));
      if (!finalState?.spawnFailed) await this.waitForExit(finalState?.process);
    }
    if (method === "delete") {
      if (result.phase !== "stopped") r.fail("STOP_UNCONFIRMED", "Guard stop was not confirmed; definition retained");
      fs.unlinkSync(path.join(r.location(this.targetId, guardId), "config.json"));
    }
    if (["pause", "stop", "delete"].includes(method)) {
      for (const entry of this.ledger) if (entry.guardId === guardId && entry.state === "proposed") entry.state = "discarded";
      this.saveLedger();
    }
    this.tick(); return { ...result, guardId, generation: config.generation };
  }
  async shutdown(reason) {
    clearInterval(this.timer); this.timer = null;
    if (!this.owner) return;
    if (reason === "reload") { this.owner.reloading = true; r.write(path.join(this.dir, "owner.json"), this.owner); }
    else {
      this.closed = true; this.revision++; this.tick();
      for (const entry of this.ledger) if (["claimed", "observed"].includes(entry.state)) entry.state = "unknown";
      this.saveLedger();
      await Promise.all(this.configs().filter(config => config.owner.instanceId === this.owner.instanceId).map(async config => {
        try { await r.request(r.credentials(config), "stop", { reason: `Main session ${reason}` }, 3000); }
        catch {
          const state = r.read(path.join(r.location(this.targetId, config.guardId), "state.json"));
          if (state?.generation === config.generation && r.alive(state.process) === true) { try { process.kill(state.process.pid, "SIGTERM"); } catch {} }
        }
      }));
    }
    if (this.closeServer) { await this.closeServer(); this.closeServer = null; }
    if (reason !== "reload") this.release?.();
  }
}
module.exports = { TargetBridge };
