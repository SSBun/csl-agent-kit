"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const r = require("./runtime.js");
const { GuardDeployment } = require("./deployment.js");
const { GuardCore } = require("./core.js");
const { loadDefaults } = require("./model-settings.js");
const { CombinedDispatches } = require("./combined-dispatches.js");
const { combinedRequest } = require("./combined-request.js");
const RECEIPT_MS = 15000;
const DELIVERY_MARKER = /^\[CSL Guard [^\n]+ \| guard=([a-f0-9]{20}) \| wake=([^\]\n]+)\]/;
const TERMINAL_DELIVERIES = ["settled", "discarded", "acknowledged"];
const { transitionDelivery } = require("./lifecycle.js");
const PENDING_DELIVERIES = ["proposed", "claimed", "observed"];

class TargetBridge {
  constructor(adapter) {
    this.adapter = adapter;
    this.targetFile = fs.existsSync(adapter.sessionFile) ? fs.realpathSync(adapter.sessionFile) : path.resolve(adapter.sessionFile);
    this.targetId = r.hash(`${this.targetFile}\n${adapter.sessionId}`);
    this.dir = r.location(this.targetId);
    this.revision = 0;
    this.intentEpoch = 0;
    this.stopped = false;
    this.closed = false;
    this.waiting = 0;
    this.ledger = [];
    this.delivering = false;
    this.opening = new Map();
    this.controls = new Map();
    this.viewers = new Map();
    this.viewerBindings = new WeakMap();
    this.combined = new CombinedDispatches(this);
    this.deployment = new GuardDeployment(this);
    this.core = new GuardCore(this);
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
  intentScope(config, status = this.status()) {
    return r.hash(JSON.stringify([this.owner.instanceId, config.generation, this.intentEpoch, status.task]));
  }
  saveLedger() {
    const canPrune = entry => TERMINAL_DELIVERIES.includes(entry.state) && !entry.recovery;
    const terminal = this.ledger.filter(canPrune).slice(-64);
    const keep = new Set(terminal);
    const entries = this.ledger.filter(entry => !canPrune(entry) || keep.has(entry));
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
        clearTimeout(this.timer); this.timer = null;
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
      if (["claimed", "observed"].includes(entry.state)) { transitionDelivery(entry, "unknown"); entry.reason = "Bridge reconnected without a confirmed turn receipt"; }
      if (entry.state === "proposed") { transitionDelivery(entry, "discarded"); entry.reason = "Bridge replaced"; }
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
    this.scheduleTick();
  }
  scheduleTick() {
    if (this.closed) return;
    // Keep a health check for worker changes and receipts, but wake earlier for a deadline.
    const delay = this.nextDeadline - Date.now();
    this.timer = setTimeout(() => {
      try { this.tick(true); }
      catch (error) { this.adapter.error?.(error); }
      finally { this.scheduleTick(); }
    }, delay > 0 ? Math.min(delay, 2000) : 2000);
    this.timer.unref?.();
  }
  tick(pump = false) {
    for (const entry of this.ledger) if (entry.state === "claimed" && Date.now() - entry.claimedAt > RECEIPT_MS) { transitionDelivery(entry, "unknown"); entry.reason = "No observable receipt within 15 seconds"; this.saveLedger(); }
    if (this.closed) return;
    const status = this.status();
    if (status.phase === "idle" && this.recoveryRevision !== this.revision) {
      this.recoveryRevision = this.revision;
      this.reconcileDeliveries();
    }
    r.write(path.join(this.dir, "target.json"), { ...this.status(), stopped: this.stopped, heartbeat: Date.now() });
    const configs = this.configs();
    const snapshots = configs.map(config => this.core.snapshot(config));
    const now = Date.now();
    this.nextDeadline = snapshots.reduce((next, snapshot) => snapshot?.nextWakeAt > now ? Math.min(next, snapshot.nextWakeAt) : next, Infinity);
    this.adapter.changed?.(snapshots.filter(Boolean));
    this.combined.advance();
    if (pump) configs.forEach((config, index) => this.core.pump(config, snapshots[index]));
  }
  summaries() {
    return this.configs().map(config => this.core.snapshot(config)).filter(Boolean);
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
    const goal = setupRequired ? "" : r.text(input.goal, "goal");
    const completionCriteria = setupRequired ? [] : Array.isArray(input.completionCriteria) ? input.completionCriteria.map(value => r.text(value, "completion criterion", 2000))
      : input.completionCriteria === undefined ? [goal] : [r.text(input.completionCriteria, "completionCriteria")];
    if (!setupRequired && (!completionCriteria.length || completionCriteria.length > 20 || responsibilities.length > 20)) r.fail("INVALID_INPUT", "Provide 1-20 completion conditions and at most 20 responsibilities");
    const hooks = input.hooks || ["timer", "target_settled", "target_error"];
    if (!Array.isArray(hooks) || hooks.length > 3 || hooks.some(hook => !["timer", "target_settled", "target_error"].includes(hook))) r.fail("INVALID_HOOK", "Supported hooks: timer, target_settled, target_error");
    const { goalMode, schedule, dispatchHooks } = require("./model-settings.js").creationPolicy(input);
    const config = { schema: "csl-guard/v1", version: r.VERSION, guardId, targetId: this.targetId, targetSessionId: this.adapter.sessionId, targetSessionFile: this.targetFile, cwd: this.adapter.cwd, name: r.text(input.name, "name", 100), role: r.text(input.role || "Session Guard", "role", 1000), goal, responsibilities, completionCriteria, ...(setupRequired && { setupRequired: true }), hooks: [...new Set(hooks)], goalMode, schedule, model: { provider: r.text(model.provider, "model provider", 100), id: r.text(model.id, "model ID", 200) }, thinkingLevel: input.thinkingLevel || defaults?.thinkingLevel || this.adapter.thinkingLevel || "medium", owner: this.owner, generation: r.id(), endpoint: r.socketPath(guardId), token: crypto.randomBytes(32).toString("hex"), sdkEntry: this.adapter.sdkEntry, sdkVersion: this.adapter.sdkVersion, agentDir: this.adapter.agentDir, targetBlock: this.adapter.targetBlock || null };
    if (dispatchHooks !== undefined) config.dispatchHooks = r.normalizeDispatchHooks(dispatchHooks, config.hooks);
    else if (input.hooks === undefined) config.dispatchHooks = ["timer", "target_settled", "target_error"];
    if (!["off", "minimal", "low", "medium", "high", "xhigh", "max"].includes(config.thinkingLevel)) r.fail("INVALID_THINKING", "Unsupported thinking level");
    if (!fs.existsSync(config.sdkEntry)) r.fail("SDK_UNAVAILABLE", "The running Pi installation does not provide an importable SDK");
    r.privateDir(dir);
    r.write(path.join(dir, "state.json"), { generation: config.generation, phase: "starting", heartbeat: Date.now() });
    r.write(path.join(dir, "config.json"), config);
    this.spawn(config);
    const snapshot = this.core.snapshot(config);
    this.adapter.changed?.(this.summaries());
    return snapshot;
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
    if (method === "guard_snapshot") {
      if (params.guardToken !== config.token) r.fail("READ_ONLY", "Snapshot credentials do not belong to this Guard");
      return this.core.publish(config);
    }
    if (method === "viewer_attach") return this.attachViewer(config, params, client);
    if (method === "viewer_control") {
      const viewer = this.viewers.get(config.guardId);
      if (!viewer || viewer.client !== client || viewer.generation !== config.generation) r.fail("READ_ONLY", "This viewer does not own lifecycle control");
      const { action, wakeId, confirmed, reviewKey, choice, requestId, text, intentScope, request, settings } = params;
      if (action === "cancel_dispatch") return { cancelled: this.combined.cancel(config.guardId, params.viewerDisconnected === true ? "viewer_changed" : "user", viewer) };
      if (!["pause", "resume", "stop", "restart", "start_new_supervision", "configure", "schedule", "model", "deliveries", "resolve_delivery", "clean_deliveries", "review_deliveries", "choose_delivery_recovery", "check_status", "combined", "intent_context", "intent_dispatch"].includes(action)) r.fail("METHOD_DENIED", "Unsupported Guard viewer control");
      const input = ["configure", "schedule", "model"].includes(action) ? settings : { wakeId, confirmed, reviewKey, choice, requestId, text, intentScope, request };
      return this.control(config.guardId, action, input, { viewer, generation: config.generation, intentScope, preserveTargetHold: true }).then(result => {
        if (result.generation && this.viewers.get(config.guardId) === viewer) viewer.generation = result.generation;
        return result;
      });
    }
    if (config.owner.instanceId !== this.owner.instanceId) r.fail("IDENTITY_MISMATCH", "Guard does not belong to the current main-session instance");
    if (method === "viewer_dispatch") return this.dispatchFromViewer(config, params, client);
    if (method === "recover_checkpoint") return this.recoverCheckpoint(config, params);
    if (method === "status") {
      const status = this.status();
      if (params.initialActivation === true) {
        return { phase: status.phase, activationDelivery: "clear" };
      }
      if (params.startingNewSupervision === true) {
        if (status.phase === "closed" || status.phase === "stopped") r.fail("TARGET_HELD", `目标会话处于 ${status.phase}，暂不能开始新一轮监督。`);
        return { ...status, newSupervisionReady: true };
      }
      const startsAt = params.supervisionStartedAt;
      if (startsAt) status.lastResult = this.adapter.history(startsAt).findLast(message => message.role === "assistant")?.text || "";
      const deliveries = this.ledger.filter(entry => entry.guardId === config.guardId);
      const unresolved = this.ledger.filter(entry => entry.state === "unknown" && this.mayOverlap(entry, status.task));
      const checkpoint = this.ledger.findLast(entry => entry.state === "acknowledged" && entry.recovery?.mode !== "continue" && this.mayOverlap(entry, status.task));
      return { ...status, detail: this.describeState(status, config.guardId), deliveryHold: unresolved.length > 0,
        recoveryDeliveries: deliveries.filter(entry => entry.state === "unknown" && entry.reviewRequestedAt).slice(-5).map(entry => this.deliveryDetails(entry, [])),
        checkpointNeeded: checkpoint ? { wakeId: checkpoint.wakeId, created: checkpoint.created } : null };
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
    if ([...this.combined.pending.values()].some(item => item.requestId === requestId)) r.fail("ID_CONFLICT", "This request ID is reserved for a combined instruction.");
    return this.dispatchManual(config, { requestId, prompt });
  }
  dispatchManual(config, { requestId, prompt }) {
    const previous = this.ledger.find(entry => entry.guardId === config.guardId && entry.source === "manual" && entry.wakeId === requestId);
    if (previous) {
      if (previous.prompt !== prompt) r.fail("ID_CONFLICT", "此投递编号已对应另一条指令。");
      return this.dispatchReceipt(previous);
    }
    const { phase, revision, task } = this.status();
    if (phase !== "idle") {
      const reason = { running: "正在运行", waiting_user: "正在等待用户", stopped: "已停止", closed: "已关闭" }[phase];
      r.fail("TARGET_HELD", `目标会话${reason}，无法派发指令。`);
    }
    this.requireNewDelivery(prompt, task);
    if (this.delivering || this.ledger.some(entry => PENDING_DELIVERIES.includes(entry.state))) r.fail("PENDING_DELIVERY", "目标会话已有尚未结束的投递。");
    const entry = { guardId: config.guardId, generation: config.generation, source: "manual", wakeId: requestId, observedRevision: revision, task, prompt, state: "proposed", created: Date.now() };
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
  latestSupervision(config, startedAt, batchStartedAt, { requireReport = false, generation } = {}) {
    const agreement = this.supervisionAgreement(config, startedAt);
    return this.ledger.findLast(item => item.guardId === config.guardId && (!generation || item.generation === generation)
      && item.supervision?.agreement === agreement
      && item.created >= (batchStartedAt ?? 0) && (!requireReport || item.supervision.report));
  }
  goalEvidence(config, startedAt, batchStartedAt) {
    const status = this.status();
    const evidence = this.adapter.history(Math.max(startedAt ?? 0, batchStartedAt ?? 0))
      .filter(message => !message.progressReceipt && ["assistant", "toolResult"].includes(message.role) && message.text).slice(-12);
    const previous = this.latestSupervision(config, startedAt, batchStartedAt);
    const report = this.latestSupervision(config, startedAt, batchStartedAt, { requireReport: true });
    return { goalEvidence: evidence, lastGoalInstruction: previous?.prompt, progressReport: report?.supervision.report, targetPhase: status.phase };
  }
  supervisionAgreement(config, startedAt) {
    return r.hash(JSON.stringify([startedAt ?? null, config.goal, config.responsibilities, config.completionCriteria]));
  }
  recordSupervisionProgress({ wakeId, completedUnits, complete = false, evidence }) {
    const active = this.ledger.filter(item => item.state === "observed" && item.supervision);
    const entry = wakeId === undefined ? active.length === 1 ? active[0] : undefined : active.find(item => item.wakeId === wakeId);
    if (!entry) r.fail("NO_ACTIVE_ATTEMPT", "This supervision attempt is no longer active.");
    const config = this.guard(entry.guardId);
    if (config.generation !== entry.generation) r.fail("IDENTITY_MISMATCH", "This attempt belongs to an earlier Guard execution.");
    const minimum = entry.supervision.report?.completedUnits ?? entry.supervision.previousUnits;
    if (!Number.isSafeInteger(completedUnits) || completedUnits < minimum || typeof complete !== "boolean") {
      r.fail("INVALID_PROGRESS", `Use a cumulative count of verified units, at least ${minimum}.`);
    }
    const report = { completedUnits, complete, evidence: r.text(evidence, "progress evidence", 2000) };
    const previous = entry.supervision.report;
    entry.supervision.report = report;
    try { this.saveLedger(); }
    catch (error) { entry.supervision.report = previous; throw error; }
    return { recorded: true, wakeId, completedUnits, complete };
  }
  propose(config, params) {
    const wakeId = r.text(params.wakeId, "wakeId", 100);
    const reason = r.text(params.reason, "reason", 1000);
    const duplicate = this.ledger.find(entry => entry.wakeId === wakeId && entry.guardId === config.guardId);
    if (duplicate) return { state: duplicate.state, wakeId };
    const state = r.read(path.join(r.location(this.targetId, config.guardId), "state.json"));
    const snapshot = this.core.snapshot(config);
    if (state?.schema !== "csl-guard-state/v2") r.fail("UPGRADE_REQUIRED", "Restart the Guard worker before using automatic supervision.");
    if (snapshot?.status !== "monitoring" || config.setupRequired || state.generation !== config.generation) r.fail("PAUSED", "Guard automatic intervention is disabled");
    if (!r.dispatchHooks(config).includes(reason) && !(reason === "delivery_review" && params.checkpointMessageId && params.checkpointExcerpt)) {
      r.fail("OBSERVATION_ONLY", "This Guard event only observes target progress.");
    }
    const status = this.status();
    if (this.combined.overlaps(status.task)) return { state: "merged", wakeId };
    if (status.phase !== "idle") r.fail("TARGET_HELD", `Target is ${status.phase}`);
    if (params.observedRevision !== this.revision) r.fail("STALE_OBSERVATION", "Target changed; observe again");
    const prompt = r.text(params.instruction, "next instruction");
    const agreement = this.supervisionAgreement(config, state.supervisionStartedAt);
    const previous = this.ledger.findLast(entry => entry.guardId === config.guardId && entry.state === "settled" && entry.supervision?.agreement === agreement);
    const previousUnits = params.newScheduledBatch ? 0 : previous?.supervision.report?.completedUnits ?? previous?.supervision.outcome?.completedUnits ?? previous?.supervision.previousUnits ?? 0;
    const supervision = { agreement, previousUnits };
    const normalized = r.normalizedInstruction(prompt);
    const verifiedAt = Math.max(snapshot.goalProgress?.at ?? 0, snapshot.execution.batchStartedAt ?? 0);
    const repeated = this.ledger.some(entry => entry.guardId === config.guardId && entry.state === "settled" && entry.supervision?.agreement === agreement && entry.created >= verifiedAt && r.normalizedInstruction(entry.prompt) === normalized);
    if (repeated && !params.newScheduledBatch && !params.citations?.some(item => item.at > (previous?.created ?? 0))) {
      r.fail("REPEATED_INSTRUCTION", "This instruction was already tried. Verify new progress or choose a different next step.");
    }
    this.requireNewDelivery(prompt, status.task, { messageId: params.checkpointMessageId, excerpt: params.checkpointExcerpt });
    if (this.ledger.some(entry => PENDING_DELIVERIES.includes(entry.state) || entry.observedRevision === this.revision && ["settled", "observed", "claimed", "proposed"].includes(entry.state) && !entry.recovery)) return { state: "merged", wakeId };
    const entry = { guardId: config.guardId, generation: config.generation, wakeId, observedRevision: this.revision, task: status.task, prompt, reason, state: "proposed", created: Date.now(), ...(supervision && { supervision }) };
    this.ledger.push(entry); this.saveLedger();
    if (status.phase === "idle") this.deliver(entry, config);
    return { state: entry.state, wakeId };
  }
  deliver(entry, config) {
    const status = this.status();
    if (this.delivering || status.phase !== "idle") return;
    const manual = entry.source === "manual";
    const state = manual ? null : this.core.snapshot(config);
    if (entry.observedRevision !== this.revision || !manual && (state?.status !== "monitoring" || state.generation !== config.generation) || config.generation !== entry.generation) { transitionDelivery(entry, "discarded"); entry.reason = "Observation or Guard state changed"; this.saveLedger(); return; }
    this.delivering = true;
    try {
      transitionDelivery(entry, "claimed"); entry.claimedAt = Date.now(); entry.format = "guard-instruction";
      try { this.saveLedger(); }
      catch (error) { transitionDelivery(entry, "discarded"); throw error; }
      try {
        this.adapter.sendPrompt(entry.prompt, { guardId: entry.guardId, wakeId: entry.wakeId });
      } catch (error) { transitionDelivery(entry, "unknown"); entry.reason = r.clean(error.message); this.saveLedger(); }
    } finally { this.delivering = false; }
  }
  claimedDelivery({ guardId, wakeId }, content) {
    return this.ledger.find(item => item.guardId === guardId && item.wakeId === wakeId && item.state === "claimed" && item.format === "guard-instruction" && item.prompt === content);
  }
  canReceive(delivery, content) {
    const entry = this.claimedDelivery(delivery, content);
    if (!entry || this.closed || this.stopped || this.waiting || entry.task !== this.status().task) return false;
    const config = this.configs().find(item => item.guardId === entry.guardId);
    if (!config || config.generation !== entry.generation) return false;
    if (entry.source === "manual") return true;
    const state = r.read(path.join(r.location(this.targetId, entry.guardId), "state.json"));
    if (this.core.snapshot(config)?.status !== "monitoring" || config.setupRequired || state?.generation !== entry.generation) return false;
    if (entry.supervision && this.supervisionAgreement(config, state.supervisionStartedAt) !== entry.supervision.agreement) return false;
    return r.dispatchHooks(config).includes(entry.reason) || entry.reason === "delivery_review";
  }
  received(delivery, content) {
    const entry = this.claimedDelivery(delivery, content);
    if (!entry) return;
    transitionDelivery(entry, "observed"); entry.observedAt = Date.now(); this.saveLedger();
  }
  mayOverlap(entry, task) { return !entry.task || !task || entry.task === task; }
  describeState(status, guardId) {
    if (status.phase === "waiting_user") return "目标会话正在等待用户确认";
    if (status.phase === "stopped") return "目标会话已中止，派发已暂停";
    if (this.ledger.some(entry => entry.state === "unknown" && (entry.guardId === guardId || this.mayOverlap(entry, status.task)))) return "有旧投递待核对，可能重复的派发暂缓";
    if (status.phase === "running") return "目标会话正在运行";
    if (this.ledger.some(entry => PENDING_DELIVERIES.includes(entry.state))) return "等待上一条投递结束";
    return "";
  }
  checkpoint(entry, { messageId, excerpt }) {
    if (typeof messageId !== "string" || typeof excerpt !== "string" || !excerpt.trim() || excerpt.length > 4000) r.fail("CHECKPOINT_REQUIRED", "请引用当前分支可核对的目标进度，或询问用户要从哪里继续。");
    const message = this.adapter.deliveryHistory?.().find(item => item.id === messageId);
    if (!message || !["assistant", "toolResult"].includes(message.role) || message.at < entry.created || !message.text.includes(excerpt.trim())) r.fail("CHECKPOINT_REQUIRED", "当前目标分支无法核对这条断点证据。");
    return message;
  }
  requireNewDelivery(prompt, task, checkpoint) {
    const normalized = value => value.trim().replace(/\s+/g, " ");
    const relevant = this.ledger.filter(entry => this.mayOverlap(entry, task) && (entry.state === "unknown" || entry.state === "acknowledged"));
    if (this.ledger.some(entry => (entry.state === "unknown" || entry.state === "acknowledged" || entry.recovery?.mode === "history") && typeof entry.prompt === "string" && normalized(entry.prompt) === normalized(prompt))) r.fail("REPLAY_HELD", "旧投递不能重发。请先按当前进度确定下一步。");
    if (relevant.some(entry => entry.state === "unknown")) r.fail("UNKNOWN_DELIVERY", "有可能重复的旧投递待核对，仍可继续观察。");
    const last = relevant.findLast(entry => entry.recovery?.mode !== "continue");
    if (checkpoint && last) this.checkpoint(last, checkpoint);
  }
  reconcileDeliveries(guardId) {
    if (this.status().phase !== "idle") return;
    const candidates = this.ledger.filter(entry => entry.state === "unknown" && (!guardId || entry.guardId === guardId));
    if (!candidates.length) return;
    const history = this.adapter.deliveryHistory?.() ?? [];
    const updates = new Map();
    const at = Date.now();
    for (const entry of candidates) {
      const { receipt, result } = this.deliveryDetails(entry, history);
      if (result) {
        const settled = { ...transitionDelivery({ ...entry }, "settled"), settledAt: result.at, evidence: result.text, recovery: { at, mode: "history", receiptId: receipt.id, resultId: result.id } };
        updates.set(entry, settled);
      }
    }
    if (updates.size) this.updateDeliveries(entry => updates.get(entry) ?? entry);
  }
  recoveryOverview(guardId, viewer) {
    const entries = this.ledger.filter(entry => entry.guardId === guardId && entry.state === "unknown");
    const key = entries.length ? r.hash(entries.map(entry => entry.wakeId + (entry.reviewRequestedAt ? ":review" : "")).join("\n")) : null;
    viewer.recovery = { key, entries: new Set(entries) };
    const settled = this.ledger.filter(entry => entry.guardId === guardId && entry.recovery?.mode === "history").length;
    const history = entries.length ? this.adapter.deliveryHistory?.() ?? [] : [];
    return { key, count: entries.length, settled, reviewing: entries.filter(entry => entry.reviewRequestedAt).length,
      entries: entries.slice(-4).map(entry => this.deliveryDetails(entry, history)) };
  }
  chooseRecovery(guardId, { reviewKey, choice }, viewer) {
    if (!["ignore", "continue"].includes(choice)) r.fail("INVALID_INPUT", "请选择忽略或继续处理旧投递。");
    const review = viewer.recovery;
    if (!review?.key || review.key !== reviewKey) r.fail("REVIEW_REQUIRED", "旧投递已变化，请先查看最新汇总。");
    const entries = this.ledger.filter(entry => entry.state === "unknown" && entry.guardId === guardId && review.entries.has(entry) && (choice === "ignore" || !entry.reviewRequestedAt));
    if (!entries.length) return { count: 0 };
    const selected = new Set(entries);
    const at = Date.now();
    this.updateDeliveries(entry => {
      if (!selected.has(entry)) return entry;
      if (choice === "continue") return { ...entry, reviewRequestedAt: at };
      return { ...transitionDelivery({ ...entry }, "acknowledged"), evidence: "The user chose to stop tracking this delivery. Its outcome remains unknown. Do not replay it.", recovery: { at, mode: "ignore" } };
    });
    return { count: entries.length };
  }
  recoverCheckpoint(config, params) {
    const id = r.text(params.wakeId, "wakeId", 100);
    const entry = this.ledger.find(item => item.guardId === config.guardId && item.wakeId === id);
    if (entry?.recovery?.mode === "continue") return { wakeId: id, state: entry.state, revision: this.revision };
    if (!entry || entry.state !== "unknown" || !entry.reviewRequestedAt) r.fail("REVIEW_REQUIRED", "这条旧投递还没有收到继续处理的选择。");
    const { phase, revision, task } = this.status();
    if (!this.mayOverlap(entry, task)) r.fail("CHECKPOINT_REQUIRED", "目标当前任务与这条旧投递不一致。");
    if (phase !== "idle" || revision !== params.observedRevision) r.fail("STALE_OBSERVATION", "请在目标空闲后核对最新分支的断点。");
    const state = r.read(path.join(r.location(this.targetId, config.guardId), "state.json"));
    if (!state?.enabled || state.generation !== config.generation) r.fail("PAUSED", "当前 Guard 未开启监督。");
    const message = this.checkpoint(entry, params);
    const evidence = r.text(params.excerpt, "checkpoint excerpt", 4000);
    this.updateDeliveries(item => item === entry ? { ...transitionDelivery({ ...entry }, "acknowledged"), evidence, recovery: { at: Date.now(), mode: "continue", checkpointId: message.id } } : item);
    return { wakeId: id, state: "acknowledged", revision: this.revision, recorded: true };
  }
  deliveryDetails(entry, history) {
    const { wakeId, state, source, created, reason, observedAt } = entry;
    const index = history.findIndex(message => {
      if (message.role !== "user" || message.at < (entry.claimedAt ?? created)) return false;
      if (entry.format === "guard-instruction") {
        return message.guardDelivery?.guardId === entry.guardId && message.guardDelivery.wakeId === wakeId && message.text === entry.prompt;
      }
      const marker = DELIVERY_MARKER.exec(message.text);
      return marker?.[1] === entry.guardId && marker[2] === wakeId;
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
    this.requireDeliveryRecoveryIdle(guardId, stopped);
    const at = Date.now();
    const updated = {
      ...transitionDelivery({ ...entry }, details.result ? "settled" : "acknowledged"),
      evidence: details.result ? details.result.text : "The user closed this uncertain delivery. Check its actual effects and do not replay it.",
      recovery: { at, mode: details.result ? "history" : "confirmed", receiptId: details.receipt?.id, resultId: details.result?.id },
      ...(details.result && { settledAt: details.result.at }),
    };
    this.updateDeliveries(item => item === entry ? updated : item);
    return { wakeId: id, state: updated.state };
  }
  cleanDeliveries(guardId, entries, stopped) {
    if (!entries.length) return { count: 0 };
    this.requireDeliveryRecoveryIdle(guardId, stopped);
    const selected = new Set(entries);
    const at = Date.now();
    this.updateDeliveries(entry => selected.has(entry) ? {
      ...transitionDelivery({ ...entry }, "acknowledged"),
      evidence: "The user stopped tracking this delivery with /clean. Its outcome is unknown. Do not replay it.",
      recovery: { at, mode: "clean" },
    } : entry);
    return { count: selected.size };
  }
  requireDeliveryRecoveryIdle(guardId, stopped) {
    const state = r.read(path.join(r.location(this.targetId, guardId), "state.json"));
    if (!stopped && (state?.enabled || state?.startPending)) r.fail("SUPERVISION_ACTIVE", "请先暂停监督，再处置旧投递。");
    const { idle, pending } = this.adapter.status();
    if (!idle || pending || this.delivering) r.fail("PENDING_DELIVERY", "主会话仍在运行或有排队消息，请等待它空闲后再处置。");
  }
  updateDeliveries(update) {
    const previous = this.ledger;
    this.ledger = previous.map(update);
    try { this.saveLedger(); }
    catch (error) { this.ledger = previous; throw error; }
    this.revision++;
    this.tick();
  }
  async event(kind, { aborted = false, failed = false, eventId } = {}) {
    this.revision++;
    if (kind === "input") { this.stopped = false; }
    if (kind === "tree") this.stopped = true;
    if (kind === "input" || kind === "tree" || aborted) {
      this.intentEpoch++;
      for (const guardId of this.combined.pending.keys()) this.combined.cancel(guardId, kind === "input" ? "target_input" : "context_changed");
    }
    if (kind === "settled") {
      if (aborted) this.stopped = true;
      const evidence = this.status().lastResult;
      for (const entry of this.ledger) {
        if (entry.state !== "observed") continue;
        transitionDelivery(entry, "settled");
        entry.settledAt = Date.now();
        entry.evidence = evidence;
      }
      this.saveLedger();
    }
    for (const entry of this.ledger) if (entry.state === "proposed" && entry.observedRevision !== this.revision) { transitionDelivery(entry, "discarded"); entry.reason = "Target revision changed"; }
    this.saveLedger(); this.tick();
    const configs = this.configs().filter(config => config.owner.instanceId === this.owner?.instanceId);
    await Promise.all(configs.map(async config => {
      if (aborted || kind === "tree") {
        try { await this.control(config.guardId, "pause", { reason: aborted ? "Target was stopped by the user" : "Target branch changed; explicit resume required" }); }
        catch { /* The owner will surface disconnected workers. */ }
      } else if (kind === "settled") {
        const reason = failed && r.dispatchHooks(config).includes("target_error") ? "target_error" : "target_settled";
        this.core.stopped(config, { id: eventId ? r.hash(`${config.guardId}:${eventId}`) : r.id(), reason,
          detail: failed ? "Main agent stopped after an error." : "Main agent stopped. The result is available." });
      }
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
    const viewer = previous?.client === client ? previous : { client };
    if (previous && viewer !== previous) this.combined.cancel(config.guardId, "viewer_changed", previous);
    Object.assign(viewer, { generation: config.generation, controlToken: params.controlToken, block });
    this.viewers.set(config.guardId, viewer);
    this.combined.reconnect(config, viewer);
    if (viewer !== previous) client.onClose(() => {
      if (this.viewers.get(config.guardId) !== viewer) return;
      this.combined.cancel(config.guardId, "viewer_changed", viewer);
      this.viewers.delete(config.guardId);
    });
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
    const intentScope = options.intentScope ?? params.intentScope;
    if (options.viewer && intentScope && intentScope !== this.intentScope(config)) r.fail("STALE_INTENT", "The target changed. Request the operation again.");
    if (method === "intent_context") {
      if (!options.viewer) r.fail("READ_ONLY", "A writable Guard viewer is required.");
      const target = this.status();
      return { scope: this.intentScope(config, target), guardStatus: this.core.snapshot(config)?.status,
        targetPhase: target.phase, schedule: state?.schedule || config.schedule, guardName: config.name, goal: config.goal, guardStopped: stopped,
        setupRequired: config.setupRequired === true, completionCriteria: config.completionCriteria, responsibilities: config.responsibilities,
        dispatchHooks: r.dispatchHooks(config), goalMode: config.goalMode || "single", goalRecovery: this.core.snapshot(config)?.detail,
        role: config.role, model: config.model, thinkingLevel: config.thinkingLevel };
    }
    if (method === "combined" || method === "intent_dispatch") {
      if (!options.viewer) r.fail("READ_ONLY", "A writable Guard viewer is required.");
      if (method === "intent_dispatch" && params.intentScope !== this.intentScope(config)) r.fail("STALE_INTENT", "The target changed. Request the operation again.");
      const legacy = method === "combined" && combinedRequest(params.text);
      const request = method === "combined" ? legacy && { ...legacy, resume: true } : params.request;
      return this.combined.begin(config, { requestId: params.requestId, request }, { ...options, intentScope: params.intentScope }, !stopped && state?.enabled === true && state.generation === config.generation);
    }
    if (["pause", "stop", "restart", "delete"].includes(method)) {
      this.combined.cancel(guardId, "monitoring_stopped");
      this.core.cancel(config);
    }
    if (stopped) {
      const pending = this.ledger.filter(entry => entry.guardId === guardId && ["claimed", "observed"].includes(entry.state));
      if (pending.length) {
        const target = this.adapter.status();
        if (target.idle && !target.pending) {
          for (const entry of pending) { transitionDelivery(entry, "unknown"); entry.reason = "Guard executor exited before delivery was settled"; }
          this.saveLedger();
        }
      }
    }
    if (method === "check_status") {
      const status = this.status();
      return { phase: status.phase, detail: this.describeState(status, guardId), lastResult: status.lastResult };
    }
    if (method === "review_deliveries" || method === "choose_delivery_recovery") {
      if (!options.viewer) r.fail("READ_ONLY", "投递处置需要当前可控制的 Guard 查看端。");
      this.reconcileDeliveries(guardId);
      if (method === "review_deliveries") return this.recoveryOverview(guardId, options.viewer);
      const result = this.chooseRecovery(guardId, params, options.viewer);
      if (result.count && params.choice === "continue" && !stopped) {
        try { await r.request(r.credentials(config), "wake", { reason: "delivery_review", ownerToken: config.owner.token }, 2000); }
        catch { /* The accepted choice remains in the ledger for the next check. */ }
      }
      return result;
    }
    if (method === "deliveries" || method === "resolve_delivery" || method === "clean_deliveries") {
      if (!options.viewer) r.fail("READ_ONLY", "投递处置需要当前可控制的 Guard 查看端。");
      if (method === "resolve_delivery") return this.resolveDelivery(guardId, params, options.viewer, stopped);
      const unknown = this.ledger.filter(entry => entry.guardId === guardId && entry.state === "unknown");
      if (method === "clean_deliveries") return this.cleanDeliveries(guardId, unknown, stopped);
      const history = unknown.length ? this.adapter.deliveryHistory?.() ?? [] : [];
      return { count: unknown.length, entries: unknown.slice(-5).map(entry => this.deliveryDetails(entry, history)) };
    }
    if (method === "restart" || method === "resume") {
      const { phase } = this.status();
      if (phase === "closed") r.fail("TARGET_HELD", "主会话已关闭。");
      if (method === "resume" && !options.restarting && this.core.snapshot(config)?.status === "completed") r.fail("ROUND_COMPLETED", "当前轮已完成。请明确发送「开始新一轮」。");
      this.reconcileDeliveries(guardId);
    }
    if (method === "restart") {
      // Finish an accepted restart in the owner, even if its viewer detaches.
      const completedAt = this.core.snapshot(config)?.execution.completedAt ?? state?.completedAt ?? null;
      const wasEnabled = state?.enabled === true;
      const accepted = { ...options, viewer: undefined, preserveTargetHold: true, restarting: true, completedAt, wasEnabled };
      await this.controlOwned(guardId, "stop", {}, accepted);
      return { ...await this.controlOwned(guardId, "resume", {}, accepted), restarted: true };
    }
    if (["pause", "stop", "delete"].includes(method) && stopped) {
      if (method === "delete") fs.unlinkSync(path.join(r.location(this.targetId, guardId), "config.json"));
      this.adapter.changed?.(this.summaries());
      const snapshot = this.core.snapshot(config);
      return { phase: "stopped", guardId, generation: config.generation, status: snapshot?.status, snapshot };
    }
    if (method === "resume" && stopped) {
      const startOnInitialization = !options.restarting && config.setupRequired === true;
      const missing = startOnInitialization ? r.missingSupervisionFields(config) : [];
      if (missing.length) r.fail("SETUP_INCOMPLETE", `还需设置${missing.join("、")}。请重启 Guard 进程后在原聊天补充。`);
      config = { ...config, owner: this.owner, generation: r.id(), token: crypto.randomBytes(32).toString("hex"), sdkEntry: this.adapter.sdkEntry, sdkVersion: this.adapter.sdkVersion, agentDir: this.adapter.agentDir };
      r.write(path.join(r.location(this.targetId, guardId), "config.json"), config);
      const completedAt = options.restarting ? state.completedAt ?? options.completedAt : null;
      r.write(path.join(r.location(this.targetId, guardId), "state.json"), { ...state, phase: "starting", generation: config.generation, completedAt, startOnInitialization, resumeOnInitialization: options.restarting ? options.wasEnabled : true, enabled: false, process: null, spawnFailed: false, heartbeat: Date.now(), error: null });
      this.revision++; this.tick(); this.spawn(config);
      if (!options.restarting) this.core.cancel(config, true);
      const snapshot = this.core.snapshot(config);
      return { phase: "starting", guardId, generation: config.generation, resumedSessionFile: state.sessionFile, status: snapshot?.status, snapshot };
    }
    if (config.owner.instanceId !== this.owner?.instanceId) r.fail("OLD_INSTANCE", "The previous Guard must be confirmed stopped before explicit resume");
    const operation = method === "delete" ? "stop" : method;
    const input = method === "resume" && config.setupRequired ? { ...params, waitForDelivery: true } : params;
    const result = options.viewer && ["configure", "schedule", "model", "start_new_supervision"].includes(operation)
      ? await r.request(r.credentials(config), "owner_command", { operation, input, ownerToken: this.owner.token, controlToken: options.viewer.controlToken }, 18000)
      : await r.request(r.credentials(config), operation, input);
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
      for (const entry of this.ledger) if (entry.guardId === guardId && entry.state === "proposed") transitionDelivery(entry, "discarded");
      this.saveLedger();
    }
    if (method === "resume" && !options.restarting) this.core.cancel(this.guard(guardId), true);
    this.tick();
    const snapshot = method === "delete" ? null : this.core.snapshot(this.guard(guardId));
    return { ...result, guardId, generation: config.generation, status: snapshot?.status, snapshot };
  }
  async shutdown(reason) {
    clearTimeout(this.timer); this.timer = null;
    for (const guardId of this.combined.pending.keys()) this.combined.cancel(guardId, "context_changed");
    if (!this.owner) return;
    if (reason === "reload") {
      this.closed = true;
      this.owner.reloading = true;
      r.write(path.join(this.dir, "owner.json"), this.owner);
    }
    else {
      this.closed = true; this.revision++; this.tick();
      for (const entry of this.ledger) if (["claimed", "observed"].includes(entry.state)) transitionDelivery(entry, "unknown");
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
