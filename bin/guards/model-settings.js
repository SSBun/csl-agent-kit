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

module.exports = { validate, loadDefaults, saveDefaults };
