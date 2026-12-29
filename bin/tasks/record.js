"use strict";

// Keep the record validators independent of storage and execution providers.
function validators({ check, fields, text, id, unique }) {
  function strings(value) {
    check(Array.isArray(value) && value.length > 0 && new Set(value).size === value.length, "Expected distinct nonempty strings");
    value.forEach(text);
  }
  function location(item) {
    if (item.kind === "url") {
      text(item.url);
      check(/^https?:\/\//i.test(item.url) && !/[\s\x00-\x1f]/.test(item.url) && new URL(item.url).hostname, "Invalid HTTP URL");
    } else {
      text(item.path);
      check(!/[\\:\x00-\x1f]/.test(item.path) && item.path.split("/").every(p => p && p !== "." && p !== ".."), "Expected workspace-relative path");
    }
  }
  function target(t) {
    fields(t, ["id", "description", "acceptanceCriteria"]);
    text(t.description);
    if (t.acceptanceCriteria !== undefined) strings(t.acceptanceCriteria);
  }
  function metadata(data) {
    const { alignmentTarget, scope, background, references, deliverables } = data;
    if (alignmentTarget !== undefined) {
      fields(alignmentTarget, ["outcome", "doneWhen", "boundaries"]);
      text(alignmentTarget.outcome);
      strings(alignmentTarget.doneWhen);
      if (alignmentTarget.boundaries !== undefined) strings(alignmentTarget.boundaries);
    }
    if (scope !== undefined) {
      if (typeof scope === "string") text(scope);
      else {
        fields(scope, ["included", "excluded", "constraints"]);
        check(Object.keys(scope).length, "Empty scope");
        Object.values(scope).forEach(strings);
      }
    }
    if (background !== undefined) {
      fields(background, ["problem", "motivation", "expectedValue"]);
      text(background.problem);
      Object.values(background).forEach(text);
    }
    if (references !== undefined) {
      check(Array.isArray(references), "Invalid references");
      for (const ref of references) {
        if (["task", "proposal"].includes(ref.kind)) {
          fields(ref, ["kind", "id", "label"]); id(ref.id);
        } else {
          check(["file", "url"].includes(ref.kind), "Invalid reference kind");
          fields(ref, ["kind", ref.kind === "url" ? "url" : "path", "label"]); location(ref);
        }
        if (ref.label !== undefined) text(ref.label);
      }
    }
    if (deliverables !== undefined) unique(deliverables, item => {
      if (item.kind === "proposal") {
        fields(item, ["id", "kind", "proposalId", "targetIds", "label", "change"]);
        id(item.proposalId);
      } else {
        fields(item, ["id", "kind", item.kind === "url" ? "url" : "path", "targetIds", "change", "label"]);
        check(["file", "report", "url"].includes(item.kind), "Invalid deliverable kind");
        location(item);
      }
      if (item.label !== undefined) text(item.label);
      if (item.change !== undefined) check(["created", "modified", "published", "existing"].includes(item.change), "Invalid change");
      strings(item.targetIds);
      check(item.targetIds.every(key => data.targets.some(t => t.id === key)), "Unknown deliverable target");
    });
  }
  function result(data, key, value) {
    const t = data.targets.find(item => item.id === key);
    check(t, "Unknown result target");
    if (typeof value === "string") {
      check(!t.acceptanceCriteria, "Supply observations for each acceptance criterion");
      return text(value);
    }
    fields(value, ["summary", "evidence", "limitations"]); text(value.summary);
    if (value.limitations !== undefined) strings(value.limitations);
    check(Array.isArray(value.evidence) && value.evidence.length, "Missing observations");
    const covered = new Set();
    for (const e of value.evidence) {
      const extra = { command: ["command", "exitCode"], artifact: ["deliverableId"], observation: [] };
      check(Object.hasOwn(extra, e.kind), "Invalid evidence kind");
      fields(e, ["kind", "observed", "criteria", ...extra[e.kind]]);
      text(e.observed);
      if (e.kind === "command") {
        text(e.command); check(Number.isSafeInteger(e.exitCode), "Missing command exit code");
      }
      if (e.kind === "artifact") check(data.deliverables?.some(d => d.id === e.deliverableId && d.targetIds.includes(key)), "Unlinked deliverable");
      if (e.criteria !== undefined) {
        strings(e.criteria);
        for (const c of e.criteria) {
          check(t.acceptanceCriteria?.includes(c), "Unknown criterion"); covered.add(c);
        }
      }
    }
    check(!t.acceptanceCriteria || covered.size === t.acceptanceCriteria.length, "Incomplete criterion evidence");
  }
  function verification(v) {
    text(v.evidence);
    if (v.limitations !== undefined) strings(v.limitations);
    if (v.checks !== undefined) {
      check(Array.isArray(v.checks) && v.checks.some(c => c.status === "passed"), "Missing passed check");
      for (const c of v.checks) {
        fields(c, ["name", "status", "observed"]); text(c.name); text(c.observed);
        check(["passed", "skipped"].includes(c.status), "Unresolved verification failure");
        if (c.status === "skipped") check(v.limitations?.length, "Document skipped check limitations");
      }
    }
  }
  return { location, target, metadata, result, verification };
}
module.exports = { validators };
