"use strict";

function validators({ check, fields, id, text, unique, version }) {
  const units = value => check(Number.isSafeInteger(value) && value >= 0, "Expected a nonnegative integer");
  function bounded(value, bytes) {
    text(value);
    check(Buffer.byteLength(value) <= bytes && !/[\x00-\x08\x0b-\x1f\x7f-\x9f]/.test(value), "Invalid progress text");
  }
  function tracking(value) {
    if (value.mode === "none") return fields(value, ["mode"]);
    fields(value, ["mode", "unit", "total", "milestones", "everyUnits", "everySeconds"]);
    check(["count", "milestone", "open"].includes(value.mode), "Invalid tracking mode");
    if (value.unit !== undefined || value.mode === "count") bounded(value.unit, 80);
    if (value.total !== undefined) {
      version(value.total);
      check(value.mode === "count", "Only count tracking accepts a total");
    }
    if (value.everyUnits !== undefined) version(value.everyUnits);
    if (value.everySeconds !== undefined) version(value.everySeconds);
    if (value.mode === "milestone") {
      check(Array.isArray(value.milestones) && value.milestones.length > 0 && value.milestones.length <= 64, "Expected 1 to 64 milestones");
      unique(value.milestones, item => { fields(item, ["id", "description"]); bounded(item.description, 240); });
    } else check(value.milestones === undefined, "Milestones require milestone tracking");
  }
  const inputKeys = ["nodeId", "attempt", "planRevision", "generation", "completed", "total", "milestoneIds", "summary", "activity", "metrics", "evidence", "resume", "correction"];
  function validate(value, stored = false) {
    fields(value, stored ? [...inputKeys, "advancedAt", "unit"] : inputKeys);
    id(value.nodeId);
    version(value.attempt);
    version(value.generation);
    version(value.planRevision);
    if (value.advancedAt !== undefined) check(new Date(value.advancedAt).toISOString() === value.advancedAt, "Invalid progress timestamp");
    for (const [key, size] of Object.entries({ unit: 80, summary: 800, activity: 400, resume: 800 })) {
      if (value[key] !== undefined) bounded(value[key], size);
    }
    if (value.completed !== undefined) units(value.completed);
    if (value.total !== undefined) {
      units(value.total);
      check(value.completed === undefined || value.completed <= value.total, "Completed work exceeds total");
    }
    if (value.milestoneIds !== undefined) {
      const ids = value.milestoneIds;
      check(Array.isArray(ids) && ids.length <= 64 && new Set(ids).size === ids.length, "Invalid completed milestones");
      ids.forEach(id);
    }
    if (value.evidence !== undefined) {
      const e = value.evidence;
      fields(e, ["observed", "path", "throughRecord"]);
      if (e.observed !== undefined || e.path === undefined) bounded(e.observed, 800);
      if (e.path !== undefined) bounded(e.path, 480);
      if (e.throughRecord !== undefined) {
        check(e.path !== undefined, "Record offset requires an evidence path");
        version(e.throughRecord);
      }
    }
    if (value.metrics !== undefined) {
      check(Array.isArray(value.metrics) && value.metrics.length <= 12, "Expected up to 12 metrics");
      const labels = new Set();
      for (const item of value.metrics) {
        fields(item, ["label", "value"]);
        bounded(item.label, 80);
        units(item.value);
        check(!labels.has(item.label), "Duplicate metric label");
        labels.add(item.label);
      }
    }
    if (value.correction !== undefined) {
      fields(value.correction, ["seq", "reason"]);
      version(value.correction.seq);
      bounded(value.correction.reason, 400);
    }
  }
  return { tracking, validate, isTracked };
}

// Pin the run before starting asynchronous work. All writes use the store lock.
function isTracked(node) {
  return !!node.tracking && node.tracking.mode !== "none";
}
function createProgressWriter(workspace, taskId, nodeId) {
  const { store } = require("./store.js");
  const task = store(workspace, "context", "task", taskId);
  const node = task.nodes.find(n => n.id === nodeId);
  if (!node?.attempt || node.status !== "in_progress" || !isTracked(node)) {
    throw new Error("Progress requires an active tracked step");
  }
  const { attempt } = node;
  return update => store(workspace, "progress", "task", taskId, { ...update, nodeId, attempt, planRevision: task.planRevision, generation: task.progressGeneration });
}
module.exports = { validators, createProgressWriter };
