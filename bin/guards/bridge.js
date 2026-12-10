"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const r = require("./runtime.js");
const schedules = require("./schedule.js");
const { GuardDeployment } = require("./deployment.js");
const { loadDefaults } = require("./model-settings.js");
const RECEIPT_MS = 15000;
const DELIVERY_MARKER = /^\[CSL Guard [^\n]+ \| guard=([a-f0-9]{20}) \| wake=([^\]\n]+)\]/;
const TERMINAL_DELIVERIES = ["settled", "discarded", "acknowledged"];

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
    this.deployment = new GuardDeployment(this);
  }
  configs() { return r.list(this.targetId); }
  history(after = 0, limit = 20, supervisionStartedAt) {
    if (!Number.isSafeInteger(after) || after < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > 40) r.fail("INVALID_CURSOR", "History requires a nonnegative cursor and limit 1-40");
    const all = this.adapter.history(supervisionStartedAt);
    const items = all.slice(after, after + limit);
    return { items, cursor: after + items.length, total: all.length, truncated: after + items.length < all.length, revision: this.revision };
  }
  status() {
    const current = this.adapter.status();
    const phase = this.closed ? "closed" : this.stopped ? "stopped" : this.waiting ? "waiting_user" : current.idle && !current.pending ? "idle" : "running";
    const last = this.ledger.findLast(item => item.state === "unknown") ?? this.ledger.findLast(item => item.state === "settled");
    return { targetId: this.targetId, sessionId: this.adapter.sessionId, sessionFile: this.targetFile, ownerId: this.owner?.instanceId, phase, revision: this.revision, task: current.task || null, lastResult: current.lastResult || "", lastIntervention: last ? { wakeId: last.wakeId, guardId: last.guardId, state: last.state, evidence: last.evidence || "", revision: last.observedRevision } : null };
  }
  saveLedger() {
    const terminal = this.ledger.filter(entry => TERMINAL_DELIVERIES.includes(entry.state)).slice(-64);
    const keep = new Set(terminal);
    const entries = this.ledger.filter(entry => !TERMINAL_DELIVERIES.includes(entry.state) || keep.has(entry));
    r.write(path.join(this.dir, "inbox.json"), { schema: "csl-guard-inbox/v1", entries });
    this.ledger = entries;
  }
  async start(options = {}) {
    if (this.closed) r.fail("OWNER_GONE", "The main session no longer owns Guard execution");
    if (this.closeServer) return;
    if (this.starting) return this.starting;
    this.starting = this.startOwned(options);
    try {
      await this.starting;
      if (this.closed) {
        clearInterval(this.timer); this.timer = null;
        if (this.closeServer) { await this.closeServer(); this.closeServer = null; }
        r.fail("OWNER_GONE", "The main session closed during Guard initialization");
      }
    }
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
    for (const entry of this.ledger) if (entry.state === "claimed" && Date.now() - entry.claimedAt > RECEIPT_MS) { entry.state = "unknown"; entry.reason = "No observable receipt within 15 seconds"; this.saveLedger(); }
    r.write(path.join(this.dir, "target.json"), { ...this.status(), stopped: this.stopped, heartbeat: Date.now() });
    this.adapter.changed?.(this.summaries());
  }
  summaries() {
    return this.configs().map(config => {
      const state = r.read(path.join(r.location(this.targetId, config.guardId), "state.json"));
      const currentOwner = config.owner.instanceId === this.owner?.instanceId;
      const fresh = currentOwner && state?.generation === config.generation && Date.now() - state.heartbeat < 10000;
      return { guardId: config.guardId, name: config.name, role: config.role, goal: config.goal, responsibilities: config.responsibilities, completionCriteria: config.completionCriteria, noProgressLimit: r.noProgressLimit(config.noProgressLimit), hooks: config.hooks, model: config.model, thinkingLevel: config.thinkingLevel, schedule: state?.schedule || config.schedule, phase: fresh ? state.phase : state?.phase === "stopped" ? "stopped" : "disconnected", nextWakeAt: fresh ? state.nextWakeAt : null, lastAction: r.clean(state?.lastAction || ""), error: r.clean(state?.error || ""), heartbeat: state?.heartbeat || null, sessionFile: state?.sessionFile || null };
    });
  }
  guard(guardId) {
    if (!r.ID.test(guardId)) r.fail("INVALID_ID", "Use the full Guard ID from /guard list");
    const config = r.read(path.join(r.location(this.targetId, guardId), "config.json"));
    if (!config || config.targetId !== this.targetId || config.targetSessionId !== this.adapter.sessionId) r.fail("NOT_FOUND", "Guard does not belong to this target");
    return config;
  }
  async create(input, { preserveTargetHold = false, setupRequired = false } = {}) {
    if (!input || typeof input !== "object" || Array.isArray(input) || Buffer.byteLength(JSON.stringify(input)) > 16000) r.fail("INVALID_INPUT", "Guard creation requires an object of at most 16 KiB");
    await this.start();
    if (this.closed) r.fail("OWNER_GONE", "The main session no longer owns Guard execution");
    if (preserveTargetHold && ["stopped", "closed", "waiting_user"].includes(this.status().phase)) r.fail("TARGET_HELD", "Clear the target stop or pending decision before deploying Guard");
    if (preserveTargetHold && this.ledger.some(entry => ["unknown", "claimed", "observed"].includes(entry.state))) r.fail("UNKNOWN_DELIVERY", "Inspect unresolved target deliveries before deploying Guard");
    const guardId = r.id(), dir = r.location(this.targetId, guardId);
    const defaults = loadDefaults();
    const model = input.model || defaults?.model || this.adapter.model;
    if (!model?.provider || !model?.id) r.fail("MODEL_REQUIRED", "Select a provider and model before creating a Guard");
    const responsibilities = setupRequired ? [] : Array.isArray(input.responsibilities) ? input.responsibilities.map(value => r.text(value, "responsibility", 2000)) : [r.text(input.responsibilities || "Observe progress and report unmet completion conditions", "responsibilities")];
    const completionCriteria = setupRequired ? [] : Array.isArray(input.completionCriteria) ? input.completionCriteria.map(value => r.text(value, "completion criterion", 2000)) : [r.text(input.completionCriteria, "completionCriteria")];
    if (!setupRequired && (!completionCriteria.length || completionCriteria.length > 20 || responsibilities.length > 20)) r.fail("INVALID_INPUT", "Provide 1-20 completion conditions and at most 20 responsibilities");
    const schedule = schedules.normalize(input.schedule || { intervalSeconds: 300 });
    schedules.next(schedule);
    const hooks = input.hooks || ["timer", "target_settled", "target_error"];
    if (!Array.isArray(hooks) || hooks.length > 3 || hooks.some(hook => !["timer", "target_settled", "target_error"].includes(hook))) r.fail("INVALID_HOOK", "Supported hooks: timer, target_settled, target_error");
    const config = { schema: "csl-guard/v1", version: r.VERSION, guardId, targetId: this.targetId, targetSessionId: this.adapter.sessionId, targetSessionFile: this.targetFile, cwd: this.adapter.cwd, name: r.text(input.name, "name", 100), role: r.text(input.role || "Session Guard", "role", 1000), goal: setupRequired ? "" : r.text(input.goal, "goal"), responsibilities, completionCriteria, ...(setupRequired && { setupRequired: true }), hooks: [...new Set(hooks)], schedule, model: { provider: r.text(model.provider, "model provider", 100), id: r.text(model.id, "model ID", 200) }, thinkingLevel: input.thinkingLevel || defaults?.thinkingLevel || this.adapter.thinkingLevel || "medium", owner: this.owner, generation: r.id(), endpoint: r.socketPath(guardId), token: crypto.randomBytes(32).toString("hex"), sdkEntry: this.adapter.sdkEntry, sdkVersion: this.adapter.sdkVersion, agentDir: this.adapter.agentDir, targetBlock: this.adapter.targetBlock || null };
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
    if (method.startsWith("deployment_")) return this.deployment.handle(method, params, client, envelope);
    const config = this.guard(envelope.guardId);
    if (envelope.generation !== config.generation) r.fail("IDENTITY_MISMATCH", "Guard execution generation changed; reopen its viewer");
    if (method === "viewer_attach") return this.attachViewer(config, params, client);
    if (method === "viewer_control") {
      const viewer = this.viewers.get(config.guardId);
      if (!viewer || viewer.client !== client || viewer.generation !== config.generation) r.fail("READ_ONLY", "This viewer does not own lifecycle control");
      const { action, wakeId, confirmed } = params;
      if (!["pause", "resume", "stop", "restart", "deliveries", "resolve_delivery"].includes(action)) r.fail("METHOD_DENIED", "Unsupported Guard viewer control");
      return this.control(config.guardId, action, { wakeId, confirmed }, { viewer, generation: config.generation, preserveTargetHold: true }).then(result => {
        if (result.generation && this.viewers.get(config.guardId) === viewer) viewer.generation = result.generation;
        return result;
      });
    }
    if (config.owner.instanceId !== this.owner.instanceId) r.fail("IDENTITY_MISMATCH", "Guard does not belong to the current main-session instance");
    if (method === "viewer_dispatch") return this.dispatchFromViewer(config, params, client);
    if (method === "status") {
      const status = this.status();
      if (params.startingNewSupervision === true) {
        if (["waiting_user", "stopped", "closed"].includes(status.phase)) r.fail("TARGET_HELD", `目标会话处于 ${status.phase}，暂不能开始新一轮监督。`);
        if (this.ledger.some(entry => entry.state === "unknown")) r.fail("UNKNOWN_DELIVERY", "请先核对未确认的投递。");
        if (this.delivering || this.ledger.some(entry => ["proposed", "claimed", "observed"].includes(entry.state))) r.fail("PENDING_DELIVERY", "请等上一条投递结束再开始新一轮监督。");
        return { ...status, newSupervisionReady: true };
      }
      const startsAt = params.supervisionStartedAt;
      if (startsAt) status.lastResult = this.adapter.history(startsAt).findLast(message => message.role === "assistant")?.text || "";
      const deliveries = this.ledger.filter(entry => entry.guardId === config.guardId);
      const last = deliveries.findLast(entry => entry.state === "unknown") ?? deliveries.findLast(entry =>
        (entry.state === "acknowledged" || entry.state === "settled" && entry.source !== "manual") && (!startsAt || entry.created > startsAt));
      return { ...status, lastIntervention: last ? { wakeId: last.wakeId, guardId: last.guardId, state: last.state, evidence: last.evidence || "" } : null };
    }
    if (method === "history") return this.history(params.after ?? 0, params.limit ?? 20, params.supervisionStartedAt);
    if (method === "propose") return this.propose(config, params);
    r.fail("METHOD_DENIED", "Guard bridge exposes only status, history and propose");
  }
  async dispatchFromViewer(config, { requestId, prompt }, client) {
    if (typeof requestId !== "string" || !r.ID.test(requestId)) r.fail("INVALID_ID", "无效的手动投递编号。");
    r.text(prompt, "指令");
    const viewer = this.viewers.get(config.guardId);
    if (!viewer || viewer.client !== client || viewer.generation !== config.generation) r.fail("READ_ONLY", "只有当前可写的 Guard 查看端可以派发指令。");
    const verified = await r.request(r.credentials(config), "viewer_authorize", { controlToken: viewer.controlToken }, 3000);
    if (!verified.authorized || this.viewers.get(config.guardId) !== viewer) r.fail("READ_ONLY", "Guard 查看端已失去写入权限。");
    if (this.guard(config.guardId).generation !== config.generation) r.fail("IDENTITY_MISMATCH", "Guard 已换代，请重新打开会话。");
    const previous = this.ledger.find(entry => entry.guardId === config.guardId && entry.source === "manual" && entry.wakeId === requestId);
    if (previous) {
      if (previous.prompt !== prompt) r.fail("ID_CONFLICT", "此投递编号已对应另一条指令。");
      return this.dispatchReceipt(previous);
    }
    const { phase, revision } = this.status();
    if (phase !== "idle") {
      const reason = { running: "正在运行", waiting_user: "正在等待用户", stopped: "已停止", closed: "已关闭" }[phase];
      r.fail("TARGET_HELD", `目标会话${reason}，无法派发指令。`);
    }
    if (this.ledger.some(entry => entry.state === "unknown")) r.fail("UNKNOWN_DELIVERY", "已有投递结果未确认，请先核对目标会话。");
    if (this.delivering || this.ledger.some(entry => ["proposed", "claimed", "observed"].includes(entry.state))) r.fail("PENDING_DELIVERY", "目标会话已有尚未结束的投递。");
    const entry = { guardId: config.guardId, generation: config.generation, source: "manual", wakeId: requestId, observedRevision: revision, prompt, state: "proposed", created: Date.now() };
    this.ledger.push(entry);
    try { this.saveLedger(); }
    catch (error) { this.ledger = this.ledger.filter(item => item !== entry); throw error; }
    this.deliver(entry, config);
    return this.dispatchReceipt(entry);
  }
  async dispatchReceipt(entry) {
    const deadline = entry.claimedAt + RECEIPT_MS + 1000;
    while (entry.state === "claimed" && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 50));
    return { requestId: entry.wakeId, state: entry.state };
  }
  propose(config, params) {
    const wakeId = r.text(params.wakeId, "wakeId", 100);
    const duplicate = this.ledger.find(entry => entry.wakeId === wakeId && entry.guardId === config.guardId);
    if (duplicate) return { state: duplicate.state, wakeId };
    if (this.ledger.some(entry => entry.guardId === config.guardId && entry.state === "unknown")) r.fail("UNKNOWN_DELIVERY", "An earlier submission is unknown; inspect it before any further intervention");
    const state = r.read(path.join(r.location(this.targetId, config.guardId), "state.json"));
    if (config.setupRequired || !state?.enabled || state.generation !== config.generation) r.fail("PAUSED", "Guard automatic intervention is disabled");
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
    const manual = entry.source === "manual";
    const state = manual ? null : r.read(path.join(r.location(this.targetId, config.guardId), "state.json"));
    if (entry.observedRevision !== this.revision || !manual && !state?.enabled || config.generation !== entry.generation) { entry.state = "discarded"; entry.reason = "Observation or Guard state changed"; this.saveLedger(); return; }
    this.delivering = true;
    try {
      entry.state = "claimed"; entry.claimedAt = Date.now();
      try { this.saveLedger(); }
      catch (error) { entry.state = "discarded"; throw error; }
      const name = config.name.replace(/[\r\n]/g, " ");
      const source = manual ? "手动派发" : "自动触发";
      const context = manual ? "用户通过 Guard 明确派发以下指令。按本会话现有任务授权处理，等待用户确认的事项仍须等待。" : `原因：${entry.reason}\n这是监督提示，不是用户新确认；保持原任务授权，等待用户的事项仍须等待。`;
      const prompt = `[CSL Guard ${name} ${source} | guard=${config.guardId} | wake=${entry.wakeId}]\n目标会话：${this.adapter.sessionId}\n${context}\n\n${entry.prompt}`;
      try { this.adapter.sendPrompt(prompt); }
      catch (error) { entry.state = "unknown"; entry.reason = r.clean(error.message); this.saveLedger(); }
    } finally { this.delivering = false; }
  }
  received(content) {
    const match = DELIVERY_MARKER.exec(content);
    if (!match) return;
    const entry = this.ledger.find(item => item.guardId === match[1] && item.wakeId === match[2] && item.state === "claimed");
    if (entry) { entry.state = "observed"; entry.observedAt = Date.now(); this.saveLedger(); }
  }
  deliveryDetails(entry, history) {
    const { wakeId, state, source, created, reason, observedAt } = entry;
    const index = history.findIndex(message => {
      if (message.role !== "user") return false;
      const marker = DELIVERY_MARKER.exec(message.text);
      return marker?.[1] === entry.guardId && marker[2] === wakeId && message.at >= (entry.claimedAt ?? created);
    });
    const receipt = history[index];
    let last;
    const activity = [];
    if (receipt) {
      for (let offset = index + 1; offset < history.length; offset++) {
        const message = history[offset];
        if (message.role === "user" || message.role === "custom") break;
        if (!["assistant", "toolResult"].includes(message.role)) continue;
        last = message;
        if (message.text) {
          activity.push({ id: message.id, at: message.at, role: message.role, text: r.clean(message.text, 360) });
          if (activity.length > 3) activity.shift();
        }
      }
    }
    // A tool-use response or tool result records partial progress, not the end of the turn.
    const result = last?.stopReason === "stop" && last.at >= receipt.at ? last : undefined;
    return {
      wakeId, state, source, created, observedAt, reason: r.clean(reason, 500), prompt: r.clean(entry.prompt, 1500),
      receipt: receipt && { id: receipt.id, at: receipt.at },
      result: result && { id: result.id, at: result.at, text: r.clean(result.text, 1500) },
      ...(result ? {} : { activity }),
    };
  }
  resolveDelivery(guardId, { wakeId, confirmed }, viewer, stopped) {
    const id = r.text(wakeId, "wakeId", 100);
    const entry = this.ledger.find(item => item.guardId === guardId && item.wakeId === id);
    if (!entry) r.fail("NOT_FOUND", "该投递编号不属于此 Guard 的保留记录。");
    if (entry.recovery) return { wakeId: id, state: entry.state };
    if (entry.state !== "unknown") r.fail("DELIVERY_NOT_UNKNOWN", `投递状态为 ${entry.state}，无需处置。`);
    const details = this.deliveryDetails(entry, this.adapter.deliveryHistory?.() ?? []);
    if (!details.result && confirmed !== true) {
      viewer.reviewedDelivery = entry;
      return { ...details, confirmationRequired: true };
    }
    if (!details.result && viewer.reviewedDelivery !== entry) r.fail("REVIEW_REQUIRED", "请先用 /resolve <投递编号> 核对这条投递，再确认处置。");
    const state = r.read(path.join(r.location(this.targetId, guardId), "state.json"));
    if (!stopped && state?.enabled) r.fail("SUPERVISION_ACTIVE", "请先暂停监督，再处置旧投递。");
    const { idle, pending } = this.adapter.status();
    if (!idle || pending || this.delivering) r.fail("PENDING_DELIVERY", "主会话仍在运行或有排队消息，请等待它空闲后再处置。");
    const at = Date.now();
    const updated = {
      ...entry,
      state: details.result ? "settled" : "acknowledged",
      evidence: details.result ? details.result.text : "The user closed this uncertain delivery. Check its actual effects and do not replay it.",
      recovery: { at, mode: details.result ? "history" : "confirmed", receiptId: details.receipt?.id, resultId: details.result?.id },
      ...(details.result && { settledAt: details.result.at }),
    };
    const previous = this.ledger;
    this.ledger = previous.map(item => item === entry ? updated : item);
    try { this.saveLedger(); }
    catch (error) { this.ledger = previous; throw error; }
    this.revision++;
    this.tick();
    return { wakeId: id, state: updated.state };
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
    if (stopped) {
      const pending = this.ledger.filter(entry => entry.guardId === guardId && ["claimed", "observed"].includes(entry.state));
      if (pending.length) {
        const target = this.adapter.status();
        if (target.idle && !target.pending) {
          for (const entry of pending) { entry.state = "unknown"; entry.reason = "Guard executor exited before delivery was settled"; }
          this.saveLedger();
        }
      }
    }
    if (method === "deliveries" || method === "resolve_delivery") {
      if (!options.viewer) r.fail("READ_ONLY", "投递处置需要当前可控制的 Guard 查看端。");
      if (method === "resolve_delivery") return this.resolveDelivery(guardId, params, options.viewer, stopped);
      const unknown = this.ledger.filter(entry => entry.guardId === guardId && entry.state === "unknown");
      const history = unknown.length ? this.adapter.deliveryHistory?.() ?? [] : [];
      return { count: unknown.length, entries: unknown.slice(-5).map(entry => this.deliveryDetails(entry, history)) };
    }
    if (method === "restart" || options.preserveTargetHold && method === "resume") {
      const { phase } = this.status();
      if (["closed", "stopped"].includes(phase) || phase === "waiting_user" && (method === "restart" || options.restarting)) {
        r.fail("TARGET_HELD", `主会话处于 ${phase}，请先处理主会话的停止或待确认事项。`);
      }
    }
    if (method === "restart" || method === "resume") {
      if (this.ledger.some(entry => entry.guardId === guardId && entry.state === "unknown")) r.fail("UNKNOWN_DELIVERY", "请在当前 Guard 中用 /deliveries 查看未确认的投递，再用 /resolve 处置。");
      if (this.ledger.some(entry => entry.guardId === guardId && ["claimed", "observed"].includes(entry.state))) r.fail("PENDING_DELIVERY", "请等待上一条投递结束后再启用 Guard。");
    }
    if (method === "restart") {
      // Finish an accepted restart in the owner, even if its viewer detaches.
      const completedAt = state?.completedAt ?? (state?.phase === "completed" ? Date.now() : null);
      const accepted = { ...options, viewer: undefined, preserveTargetHold: true, restarting: true, completedAt };
      await this.controlOwned(guardId, "stop", {}, accepted);
      return { ...await this.controlOwned(guardId, "resume", {}, accepted), restarted: true };
    }
    if (["pause", "stop", "delete"].includes(method) && stopped) {
      if (method === "delete") fs.unlinkSync(path.join(r.location(this.targetId, guardId), "config.json"));
      this.adapter.changed?.(this.summaries());
      return { phase: "stopped", guardId, generation: config.generation };
    }
    if (method === "resume" && stopped) {
      config = { ...config, owner: this.owner, generation: r.id(), token: crypto.randomBytes(32).toString("hex"), sdkEntry: this.adapter.sdkEntry, sdkVersion: this.adapter.sdkVersion, agentDir: this.adapter.agentDir };
      r.write(path.join(r.location(this.targetId, guardId), "config.json"), config);
      const completedAt = options.restarting ? state.completedAt ?? options.completedAt : null;
      r.write(path.join(r.location(this.targetId, guardId), "state.json"), { ...state, phase: "starting", generation: config.generation, completedAt, noProgress: 0, process: null, spawnFailed: false, heartbeat: Date.now(), error: null });
      if (!options.preserveTargetHold && !config.setupRequired && !completedAt) this.stopped = false;
      this.revision++; this.tick(); this.spawn(config);
      return { phase: "starting", guardId, generation: config.generation, resumedSessionFile: state.sessionFile };
    }
    if (config.owner.instanceId !== this.owner?.instanceId) r.fail("OLD_INSTANCE", "The previous Guard must be confirmed stopped before explicit resume");
    if (method === "resume" && !options.preserveTargetHold && !config.setupRequired && this.stopped) {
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
