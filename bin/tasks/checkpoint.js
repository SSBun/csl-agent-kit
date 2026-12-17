"use strict";

function validators({ check, fields, id, text, unique, version }) {
  const units = value => check(Number.isSafeInteger(value) && value >= 0, "Expected a nonnegative integer");
  const bounded = (value, bytes) => {
    text(value);
    check(Buffer.byteLength(value) <= bytes && !/[\x00-\x08\x0b-\x1f\x7f-\x9f]/.test(value), "Invalid checkpoint text length or characters");
  };
  function tracking(value) {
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
  function progress(value) {
    fields(value, ["completed", "total", "milestoneIds"]);
    if (value.completed !== undefined) units(value.completed);
    if (value.total !== undefined) {
      version(value.total);
      check(value.completed === undefined || value.completed <= value.total, "Completed work exceeds total");
    }
    if (value.milestoneIds !== undefined) {
      const ids = value.milestoneIds;
      check(Array.isArray(ids) && ids.length <= 64 && new Set(ids).size === ids.length, "Invalid completed milestones");
      ids.forEach(id);
    }
  }
  const payloadFields = ["progress", "summary", "activity", "metrics", "evidence", "resume", "correction"];
  function payload(value) {
    progress(value.progress);
    bounded(value.summary, 800);
    if (value.activity !== undefined) bounded(value.activity, 400);
    if (value.resume !== undefined) bounded(value.resume, 800);
    fields(value.evidence, ["observed", "path", "throughRecord"]);
    bounded(value.evidence.observed, 800);
    if (value.evidence.path !== undefined) bounded(value.evidence.path, 480);
    if (value.evidence.throughRecord !== undefined) {
      check(value.evidence.path !== undefined, "Record offset requires an evidence path");
      version(value.evidence.throughRecord);
    }
    if (value.metrics !== undefined) {
      const metrics = value.metrics;
      check(Array.isArray(metrics) && metrics.length <= 12, "Expected up to 12 metrics");
      const labels = new Set();
      for (const item of metrics) {
        fields(item, ["label", "value"]);
        bounded(item.label, 80);
        units(item.value);
        check(!labels.has(item.label), "Duplicate metric label");
        labels.add(item.label);
      }
    }
    if (value.correction !== undefined) {
      fields(value.correction, ["checkpointId", "reason"]);
      id(value.correction.checkpointId);
      bounded(value.correction.reason, 400);
    }
  }
  function checkpoint(value) {
    fields(value, [...payloadFields, "checkpointId", "nodeId", "planRevision", "generation", "version", "requestHash", "at", "advancedAt", "unit"]);
    id(value.checkpointId); id(value.nodeId);
    version(value.planRevision); version(value.generation); version(value.version);
    for (const date of [value.at, value.advancedAt].filter(date => date !== undefined)) {
      check(typeof date === "string" && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString() === date, "Invalid checkpoint timestamp");
    }
    check(value.at && (!value.advancedAt || value.advancedAt <= value.at), "Invalid checkpoint time order");
    check(typeof value.requestHash === "string" && /^[a-f0-9]{64}$/.test(value.requestHash), "Invalid checkpoint request digest");
    if (value.unit !== undefined) bounded(value.unit, 80);
    payload(value);
  }
  return { tracking, payload, payloadFields, checkpoint };
}

module.exports = { validators };
