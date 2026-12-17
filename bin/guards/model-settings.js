"use strict";

const path = require("node:path");
const r = require("./runtime.js");
const THINKING_LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];

function validate(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) r.fail("INVALID_MODEL", "Guard model settings require an object");
  const model = { provider: r.text(input.model?.provider, "model provider", 100), id: r.text(input.model?.id, "model ID", 200) };
  if (!THINKING_LEVELS.includes(input.thinkingLevel)) r.fail("INVALID_THINKING", "Unsupported thinking level");
  return { model, thinkingLevel: input.thinkingLevel };
}
function loadDefaults() {
  const saved = r.read(path.join(r.root(), "defaults.json"));
  return saved === null ? null : validate(saved);
}
function saveDefaults(input) {
  const settings = validate(input);
  r.write(path.join(r.root(), "defaults.json"), settings);
  return settings;
}

function clearDefaults() {
  require("node:fs").rmSync(path.join(r.root(), "defaults.json"), { force: true });
}

function policy(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid guard settings");
  const schedules = require("./schedule.js");
  const schedule = schedules.normalize(input.schedule === undefined ? { intervalSeconds: 300 } : input.schedule);
  if (schedule.cron) schedules.next(schedule);
  return {
    goalMode: r.goalMode(input.goalMode === undefined ? "single" : input.goalMode),
    schedule,
    dispatchHooks: input.dispatchHooks === undefined ? undefined : r.normalizeDispatchHooks(input.dispatchHooks),
  };
}

function creationPolicy(input) {
  const document = r.read(path.join(r.root(), "..", "settings.json"));
  if (document !== null && (typeof document !== "object" || Array.isArray(document))) throw new Error("Invalid settings document");
  const saved = policy(document?.guard);
  const hooks = input.hooks ?? ["timer", "target_settled", "target_error"];
  const dispatch = input.dispatchHooks !== undefined ? input.dispatchHooks : saved.dispatchHooks?.filter(event => hooks.includes(event));
  return policy({ goalMode: input.goalMode ?? saved.goalMode, schedule: input.schedule ?? saved.schedule, dispatchHooks: dispatch });
}

module.exports = { validate, loadDefaults, saveDefaults, clearDefaults, policy, creationPolicy };
