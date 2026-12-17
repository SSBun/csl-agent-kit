"use strict";

const path = require("node:path");
const r = require("./runtime.js");
const schedules = require("./schedule.js");

/** A deployment draft is not a Guard definition and owns no executor or timer. */
class GuardDeployment {
  constructor(bridge) { this.bridge = bridge; this.file = path.join(bridge.dir, "deployment.json"); }
  async prepare() {
    await this.bridge.start();
    if (this.bridge.closed) r.fail("OWNER_GONE", "The main session no longer owns Guard deployment");
    if (this.data?.ownerId === this.bridge.owner.instanceId) return this.data;
    const previous = r.read(this.file);
    const sameOwner = previous?.ownerId === this.bridge.owner.instanceId;
    const candidate = { schema: "csl-guard-deployment/v1", targetId: this.bridge.targetId, ownerId: this.bridge.owner.instanceId, token: sameOwner ? previous.token : r.id(), draft: previous?.draft || { name: "Session Guard", role: "Session Guard", responsibilities: [], completionCriteria: [], schedule: require("./model-settings.js").creationPolicy({}).schedule }, guardId: sameOwner ? previous.guardId : null, viewerBlock: sameOwner ? previous.viewerBlock : null };
    this.save(candidate);
    return this.data;
  }
  save(candidate) { r.write(this.file, candidate); this.data = candidate; }
  snapshot() {
    const configs = this.bridge.configs();
    const guardId = configs.some(config => config.guardId === this.data.guardId) ? this.data.guardId : configs.length === 1 ? configs[0].guardId : null;
    return { phase: guardId ? "deployed" : "idle", draft: this.data.draft, guardId, targetSessionId: this.bridge.adapter.sessionId, targetBlock: this.bridge.adapter.targetBlock || null };
  }
  configure(input) {
    if (!input || typeof input !== "object" || Array.isArray(input) || Buffer.byteLength(JSON.stringify(input)) > 16000) r.fail("INVALID_INPUT", "Provide a deployment configuration object of at most 16 KiB");
    const draft = { ...this.data.draft };
    for (const [key, value] of Object.entries(input)) {
      if (["name", "role", "goal"].includes(key)) draft[key] = r.text(value, key, key === "name" ? 100 : key === "role" ? 1000 : 8000);
      else if (["responsibilities", "completionCriteria"].includes(key)) {
        if (!Array.isArray(value) || !value.length || value.length > 20) r.fail("INVALID_INPUT", `${key} requires 1-20 text values`);
        draft[key] = value.map(item => r.text(item, key, 2000));
      } else if (key === "schedule") { draft.schedule = schedules.normalize(value); schedules.next(draft.schedule); }
      else r.fail("INVALID_INPUT", `Cannot change ${key} in the deployment window`);
    }
    if (Buffer.byteLength(JSON.stringify(draft)) > 16000) r.fail("INVALID_INPUT", "Deployment draft exceeds 16 KiB");
    this.save({ ...this.data, draft });
    return this.snapshot();
  }
  async handle(method, params, client, envelope) {
    await this.prepare();
    if (this.bridge.closed) r.fail("OWNER_GONE", "The main session no longer owns Guard deployment");
    if (envelope.guardId !== undefined || params.token !== this.data.token) r.fail("READ_ONLY", "This connection does not own the deployment window");
    if (envelope.ownerId !== this.data.ownerId) r.fail("IDENTITY_MISMATCH", "Deployment belongs to a different main-session instance");
    if (method === "deployment_attach") {
      const writable = !this.viewer || this.viewer === client;
      if (writable) {
        this.viewer = client;
        this.save({ ...this.data, viewerBlock: /^block:[a-f0-9-]{36}$/.test(params.block || "") ? params.block : null });
        client.onClose(() => {
          if (this.viewer !== client) return;
          this.viewer = null;
          if (!this.bridge.owner?.reloading) {
            try { this.save({ ...this.data, viewerBlock: null }); } catch (error) { this.bridge.adapter.error?.(error); }
          }
        });
      }
      return { ...this.snapshot(), writable };
    }
    if (method === "deployment_inspect") return this.snapshot();
    if (this.viewer !== client) r.fail("READ_ONLY", "Only the writable deployment window may configure or start Guard");
    if (method === "deployment_configure") {
      if (this.starting || this.snapshot().guardId) r.fail("ALREADY_DEPLOYED", "Open the deployed Guard before changing its configuration");
      return this.configure(params.config);
    }
    if (method !== "deployment_start") r.fail("METHOD_DENIED", "Unknown Guard deployment operation");
    if (this.starting) return this.starting;
    const operation = async () => {
      const existing = this.snapshot().guardId;
      if (existing) return { ...this.snapshot(), phase: this.bridge.summaries().find(row => row.guardId === existing)?.phase || "disconnected", generation: this.bridge.guard(existing).generation, reused: true };
      if (!this.data.draft.responsibilities.length) r.fail("INVALID_INPUT", "Configure at least one responsibility before starting Guard");
      if (this.bridge.configs().length) r.fail("ALREADY_DEPLOYED", "Select an existing Guard from the main session");
      const result = await this.bridge.create(this.data.draft, { preserveTargetHold: true });
      const config = this.bridge.guard(result.guardId);
      this.save({ ...this.data, guardId: result.guardId });
      this.bridge.clientBlocks ||= new Map();
      if (this.data.viewerBlock) this.bridge.clientBlocks.set(result.guardId, { block: this.data.viewerBlock, generation: config.generation, created: Date.now() });
      return { ...result, generation: config.generation };
    };
    this.starting = operation();
    try { return await this.starting; } finally { this.starting = null; }
  }
}
module.exports = { GuardDeployment };
