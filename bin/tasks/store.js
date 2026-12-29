"use strict";

const fs = require("node:fs");
const path = require("node:path");
const proposals = require("./proposals.js");
const { recordSchemas, check, fields, id, text, version, plan, graph, record, digest, encode, acyclic, progress: progressRules } = require("./model.js");
const lifecycle = require("./lifecycle.js");
const { open, locked, commit, stat, folder, read, readRound, latestProgress, events, scanEvents } = require("./files.js");

function fullRecord(root, value) {
  const dir = folder(root, "task", value.id);
  const timeline = events(root, "task", value);
  const revisions = [];
  for (let revision = 1; revision < value.planRevision; revision++) {
    const archive = path.join(dir, "revisions");
    check(stat(archive)?.isDirectory(), "Missing revision archive");
    const raw = read(path.join(archive, `plan-${revision}.json`));
    revisions.push({ ...JSON.parse(raw), revision });
  }
  const reports = (value.reports ?? []).map((r, i) => readRound(dir, i, r));
  return { ...value, timeline, revisions, reports, createdAt: value.createdAt ?? timeline[0]?.at,
    startedAt: value.startedAt ?? timeline.find(e => e.type === "task.start")?.at,
    summary: value.summary ?? value.notes?.filter(n => n.kind === "summary" && n.planRevision === value.planRevision).at(-1)?.text };
}

function load(root, kind, key) {
  const raw = read(path.join(folder(root, kind, key), `${kind}.json`));
  const value = JSON.parse(raw);
  record(kind, key, value);
  check(raw === encode(value), "Non-canonical record. Restore before writing.");
  return value;
}
function detail(root, kind, data) {
  const dir = folder(root, kind, data.id);
  if (!data.graphHash) return { steps: data.steps, ...(data.atomicReason && { atomicReason: data.atomicReason }) };
  const raw = read(path.join(dir, "graph.json"));
  check(digest(raw) === data.graphHash, "Graph digest mismatch");
  const value = JSON.parse(raw);
  graph(value);
  return { graph: value };
}
function keys(root, kind) {
  if (kind === "proposal" && !stat(path.join(root, "proposals"))) return [];
  const base = path.dirname(folder(root, kind, "item"));
  const entries = fs.readdirSync(base, { withFileTypes: true });
  return entries.filter(entry => entry.isDirectory() &&
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(entry.name) && stat(path.join(base, entry.name, `${kind}.json`)))
    // A selective upgrade leaves unselected v2 records in their original directories.
    .filter(entry => kind !== "task" || JSON.parse(read(path.join(base, entry.name, "task.json")))?.schema !== "task/v2")
    .map(entry => id(entry.name)).sort();
}
function validateOwnership(root, owner, candidate) {
  const links = new Map();
  const claimed = new Set();
  for (const key of new Set([...keys(root, "task"), owner])) {
    const value = key === owner ? candidate : detail(root, "task", load(root, "task", key));
    const children = [];
    for (const { taskId } of value.graph?.nodes ?? []) {
      if (!taskId) continue;
      if (key === owner) {
        const child = load(root, "task", taskId);
        check(!child.parentId || child.parentId === owner, "Child reserved for another parent");
      }
      check(!claimed.has(taskId), `Child already owned: ${taskId}`);
      claimed.add(taskId);
      children.push(taskId);
    }
    links.set(key, children);
  }
  acyclic(links);
}
function setPlan(root, task, input) {
  plan(input);
  delete task.atomicReason;
  if (input.atomicReason) task.atomicReason = input.atomicReason;
  delete task.steps;
  delete task.graphHash;
  if (input.graph !== undefined) {
    validateOwnership(root, task.id, input);
    const raw = encode(input.graph);
    task.graphHash = digest(raw);
    return raw;
  }
  task.steps = input.steps;
}
function ownerOf(root, key) {
  for (const name of keys(root, "task")) {
    const owner = load(root, "task", name);
    if (owner.graphHash && detail(root, "task", owner).graph.nodes.some(n => n.taskId === key)) return owner;
  }
}
function inputDigest(task, projection, taskId) {
  const target = projection.nodes.find(node => node.taskId === taskId);
  const sources = projection.edges.filter(edge => edge.to === target.id && edge.kind === "depends_on");
  if (!sources.length) return undefined;
  const lookup = new Map(projection.nodes.map(n => [n.id, n]));
  return digest(encode([task.id, target.id, sources.map(({ from }) => {
    const input = lookup.get(from);
    return [from, input.taskId, input.version, input.description, input.result, input.finishedAt];
  })]));
}
function context(root, task, seen = new Set(), verify = false) {
  check(!seen.has(task.id), "Ownership cycle");
  seen.add(task.id);
  const plan = detail(root, "task", task);
  const result = { ...task, ...plan };
  const stale = [];
  const linked = new Map();
  const projection = lifecycle.view(task, plan, key => {
    const child = load(root, "task", key);
    linked.set(key, child);
    const pin = Object.hasOwn(task.childVersions ?? {}, key) ? task.childVersions[key] : undefined;
    if (pin && pin !== child.version) stale.push(key);
    if (child.status === "completed") {
      const nested = context(root, child, seen, verify);
      if (nested.stale.length) stale.push(key);
      if (verify) lifecycle.verifyReview(path.resolve(root, "../.."), child);
    }
    return child;
  });
  for (const row of projection.nodes) {
    if (!row.taskId || !["completed", "in_progress", "in_review"].includes(row.status)) continue;
    const child = linked.get(row.taskId);
    if (child.inputs !== inputDigest(task, projection, child.id) || stale.includes(child.id)) {
      row.status = "blocked";
      row.reason = "Inputs changed. Revalidate the child task";
      if (!stale.includes(child.id)) stale.push(child.id);
    }
  }
  if (stale.length) projection.progress.completed = projection.nodes.filter(n => n.status === "completed").length;
  return { ...result, ...projection, stale, ready: stale.length ? [] : projection.ready };
}
function authorize(root, task) {
  if (task.parentId) check(ownerOf(root, task.id)?.id === task.parentId, "Parent plan not registered");
  const seen = new Set();
  let inputs;
  for (let parent = ownerOf(root, task.id); parent; parent = ownerOf(root, task.id)) {
    check(!seen.has(parent.id), "Ownership cycle"); seen.add(parent.id);
    const scope = context(root, parent);
    const node = scope.nodes.find(n => n.taskId === task.id);
    check(parent.status === "in_progress" && !node.waitingFor && !scope.stale.length,
      `Parent ${parent.id} does not permit execution`);
    if (seen.size === 1) inputs = inputDigest(parent, scope, task.id);
    task = parent;
  }
  return inputs;
}
function progressHistory(root, task, input = {}) {
  fields(input, ["nodeId", "planRevision", "generation", "before", "limit"]);
  if (input.nodeId !== undefined) id(input.nodeId);
  for (const value of [input.planRevision, input.generation, input.before, input.limit]) if (value !== undefined) version(value);
  const limit = input.limit ?? 20;
  check(limit <= 100, "Progress page limit is 100");
  const entries = [];
  scanEvents(root, "task", task, event => {
    const { type, change } = event;
    if (type !== "task.progress" || (input.nodeId !== undefined && change.nodeId !== input.nodeId) ||
      (input.planRevision !== undefined && change.planRevision !== input.planRevision) ||
      (input.generation !== undefined && change.generation !== input.generation) || (input.before !== undefined && event.seq >= input.before)) return;
    entries.push(event);
    if (entries.length > limit + 1) entries.shift();
  });
  const progress = entries.slice(-limit).reverse().map(({ change, at, seq }) => ({ ...change, at, seq }));
  return { progress, nextBefore: entries.length > limit ? progress.at(-1).seq : null };
}
function saveProgress(root, prior, scope, body) {
  progressRules.validate(body);
  const node = scope.nodes.find(row => row.id === body.nodeId);
  check(prior.status === "in_progress" && node?.status === "in_progress" && !node.taskId && !node.waitingFor && progressRules.isTracked(node),
    "Progress requires an active tracked local step");
  const { planRevision, progressGeneration: generation } = prior;
  check(body.planRevision === planRevision && body.generation === generation, "Stale progress plan or generation");
  check(node.attempt && body.attempt === node.attempt, "Stale progress writer");
  latestProgress(root, prior, [node]);
  const previous = node.progress;
  const tracking = node.tracking;
  const progress = { ...body, planRevision, generation, attempt: node.attempt };
  const unit = tracking.unit ?? (tracking.mode === "milestone" ? "milestones" : undefined);
  if (tracking.mode === "milestone") {
    check(progress.completed === undefined && progress.total === undefined && progress.milestoneIds, "Submit milestone IDs only");
    const known = new Set(tracking.milestones.map(item => item.id));
    check(progress.milestoneIds.every(key => known.has(key)), "Unknown milestone ID");
    progress.completed = progress.milestoneIds.length;
    progress.total = known.size;
  } else {
    check(progress.milestoneIds === undefined, "Milestones require milestone tracking");
    if (tracking.mode === "count") {
      check(progress.completed !== undefined, "Count tracking requires a completed quantity");
      progress.total ??= previous?.total ?? tracking.total;
      if (progress.total === 0) check(tracking.total === undefined && !previous?.total && !previous?.completed && body.evidence?.observed, "Zero requires an empty discovery with evidence");
    } else {
      check(progress.total === undefined, "Open tracking has no total");
      check(progress.summary || progress.evidence || progress.activity || progress.completed !== undefined, "Describe the finding or activity");
      progress.completed ??= previous?.completed;
    }
  }
  check(progress.total === undefined || progress.completed <= progress.total, "Completed work exceeds total");
  const regressed = (progress.completed ?? 0) < (previous?.completed ?? 0) ||
    previous?.milestoneIds?.some(key => !progress.milestoneIds.includes(key));
  const totalBefore = previous?.total ?? tracking.total;
  if (regressed || (totalBefore !== undefined && totalBefore !== progress.total) || body.correction) {
    check(previous && body.correction?.seq === previous.seq && body.evidence, "Correct the latest progress explicitly with evidence");
  }
  if (body.evidence?.path !== undefined) require("../../skills/meta/task-core-lib/shared/lib/workspace-evidence.js").resolveEntry(path.resolve(root, "../.."), body.evidence.path);
  const discovery = tracking.mode === "open" && (body.summary || body.evidence) &&
    (body.summary !== previous?.summary || encode(body.evidence ?? null) !== encode(previous?.evidence ?? null));
  progress.unit = unit;
  progress.advancedAt = (progress.completed ?? 0) > (previous?.completed ?? 0) || discovery ? new Date().toISOString() : previous?.advancedAt;
  const { seq, at, ...previousChange } = previous ?? {};
  const normalized = JSON.parse(JSON.stringify(progress));
  if (previous && require("node:util").isDeepStrictEqual(previousChange, normalized)) return previous;
  return commit(root, "task", prior, "task.progress", prior, undefined, undefined, normalized);
}
function change(root, kind, key, operation, input, previewCompletion = false) {
  const dir = folder(root, kind, key);
  if (kind === "task" && ["create", "describe"].includes(operation) && Array.isArray(input.references)) {
    for (const ref of input.references) if (ref.kind === "proposal") load(root, "proposal", ref.id);
  }
  if (kind === "task" && operation === "describe" && Array.isArray(input.deliverables)) {
    for (const d of input.deliverables) if (d.kind === "proposal") load(root, "proposal", d.proposalId);
  }
  const updatedAt = new Date().toISOString();
  if (operation === "create") {
    if (stat(dir)) {
      check(stat(dir).isDirectory() && ![`${kind}.json`, "events.jsonl", "revisions", kind === "proposal" ? "proposal.md" : "graph.json"]
        .some(name => stat(path.join(dir, name))), "Record already exists or path is occupied");
    }
    const value = { schema: recordSchemas[kind], id: key, title: input.title, version: 1, updatedAt, status: "pending" };
    if (kind === "proposal") return proposals.save(root, value, input, null, load);
    fields(input, ["title", "alignmentTarget", "targets", "atomicReason", "dispatch", "parentId", "steps", "graph", "scope", "intent", "required", "background", "references", "proposalId"]);
    if (input.proposalId !== undefined) value.proposalId = load(root, "proposal", input.proposalId).id;
    value.createdAt = updatedAt;
    for (const k of ["alignmentTarget", "scope", "background", "references"]) if (input[k] !== undefined) value[k] = input[k];
    value.intent = input.intent ?? "execute";
    check(input.required === undefined || input.required === true, "Only required:true can be decided before verification");
    if (input.required) value.required = true;
    Object.assign(value, { targets: input.targets, planRevision: 1, executions: [] });
    for (const key of ["dispatch", "parentId"]) if (input[key] !== undefined) value[key] = input[key];
    const raw = setPlan(root, value, input);
    return commit(root, kind, value, "task.created", null, raw);
  }
  const prior = load(root, kind, key);
  if (kind === "task" && operation === "progress") {
    const scope = context(root, prior);
    check(!scope.stale.length && prior.inputs === authorize(root, prior), "Stale task inputs");
    return saveProgress(root, prior, scope, input);
  }
  version(input.expected);
  check(input.expected === prior.version, `Version conflict. Current version: ${prior.version}`);
  // Proposal grouping does not execute a task or reconcile its plan inputs.
  if (operation === "assign" || operation === "unassign") {
    fields(input, ["expected", "expectedOwnershipRevision", ...(operation === "assign" ? ["proposalId"] : [])]);
    check(["pending", "in_progress", "paused", "blocked", "completed"].includes(prior.status), "Cannot change ownership in this state");
    const revision = prior.ownership?.revision ?? 0;
    const expected = input.expectedOwnershipRevision === undefined ? 0 : input.expectedOwnershipRevision;
    check(expected === revision, `Ownership conflict. Current ownership revision: ${revision}`);
    const previousProposalId = prior.proposalId;
    const bound = structuredClone(prior);
    if (operation === "assign") {
      check(!previousProposalId, "Unassign the current owner first");
      bound.proposalId = load(root, "proposal", input.proposalId).id;
    } else {
      check(previousProposalId, "No proposal owner");
      delete bound.proposalId;
    }
    bound.ownership = { revision: revision + 1, at: updatedAt, taskVersion: prior.version };
    return commit(root, kind, bound, `task.${operation}`, prior, undefined, undefined, {
      ownershipRevision: bound.ownership.revision, proposalId: bound.proposalId ?? null, previousProposalId: previousProposalId ?? null
    });
  }
  const current = { ...structuredClone(prior), version: prior.version + 1, updatedAt };
  if (kind === "proposal") {
    check(operation === "revise", "Unsupported proposal change");
    return proposals.save(root, current, input, prior, load);
  }
  const before = detail(root, kind, prior);
  // A goal repair resumes immediately. Apply the same upstream checks as active work.
  const recovery = !(operation === "reopen" && input.goalRepair === true) &&
    ["reset", "reopen", "pause", "block", "cancel", "revise"].includes(operation);
  const scope = context(root, prior, new Set(), ["assess", "complete"].includes(operation));
  if (!recovery) {
    check(!scope.stale.length, "Stale upstream task. Resolve stale inputs first");
    const inputs = authorize(root, prior);
    if (operation === "start") {
      check(!prior.inputs || prior.inputs === inputs, "Upstream outputs changed. Reset this task first");
      if (inputs) current.inputs = inputs;
    } else check(prior.inputs === inputs, "Upstream outputs changed. Reset this task first");
  }
  if (operation === "revise") {
    fields(input, ["expected", "atomicReason", "steps", "graph", "alignmentTarget", "targets", "scope", "reason"]);
    if (input.reason !== undefined) text(input.reason);
    check(["pending", "in_progress", "paused", "blocked"].includes(prior.status), "Cannot revise this task");
    check(!scope.nodes.some(n => ["in_progress", "in_review"].includes(n.status)), "Pause active work before replanning");
    if (prior.dispatch) check(input.alignmentTarget === undefined && input.targets === undefined && input.scope === undefined, "Cannot replace Mission commitments");
    lifecycle.reset(current);
    if (input.alignmentTarget !== undefined) current.alignmentTarget = input.alignmentTarget;
    if (input.targets !== undefined) current.targets = input.targets;
    if (input.scope !== undefined) current.scope = input.scope;
    const raw = setPlan(root, current, input);
    if (prior.status === "in_progress" && prior.inputs) current.inputs = prior.inputs;
    current.planRevision++;
    return commit(root, kind, current, "plan.revised", prior, raw, { revision: prior.planRevision, content: encode({ ...before, alignmentTarget: prior.alignmentTarget, targets: prior.targets, scope: prior.scope, states: prior.states, results: prior.results, deliverables: prior.deliverables, summary: prior.summary, revisedAt: updatedAt, reason: input.reason }) });
  }
  if (operation === "link") {
    fields(input, ["expected", "provider", "executionId", "scope", "nodeId"]);
    check(!prior.review, "Reassess after resetting the task before linking new execution");
    check(prior.status === "in_progress", "Execution requires active task");
    if (input.nodeId !== undefined) check(scope.nodes.some(n => n.id === input.nodeId && !n.taskId && n.status === "in_progress"), "Execution requires active local node");
    const { expected, ...ref } = input;
    check(!prior.executions.some(e => e.executionId === ref.executionId && e.provider === ref.provider && e.scope === ref.scope), "Execution already linked");
    current.executions = [...prior.executions, { ...ref, planRevision: prior.planRevision }];
    return commit(root, kind, current, "execution.linked", prior);
  }
  check(operation === "feedback" || lifecycle.actions.includes(operation), "Unsupported change");
  if (operation === "complete") prior.reports?.forEach((r, i) => readRound(dir, i, r));
  if (operation === "node" && input.status === "completed") {
    const node = scope.nodes.find(n => n.id === input.nodeId);
    if (node && progressRules.isTracked(node)) latestProgress(root, prior, [node]);
  }
  lifecycle.transition(path.resolve(root, "../.."), current, operation, input, scope);
  if (previewCompletion) return;
  const event = operation === "node" ? { nodeId: input.nodeId, nodeStatus: input.status } : { targetId: input.targetId };
  return commit(root, kind, current, `task.${operation}`, prior, undefined, undefined, event);
}
function store(workspace, operation, kind, key, input, interactive = false) {
  const membership = kind === "task" && operation === "list" && input?.membership === true;
  const root = open(workspace, operation === "init" || (kind === "proposal" && operation === "create"), membership ? "membership" : operation === "list", kind);
  if (!root) return [];
  if (operation === "init") return { schema: "task-storage/v3", root };
  return locked(root, operation === "recover" && (kind === "proposal" ? "proposal" : true), () => {
    const access = { load, keys, detail };
    if (operation !== "recover") check(kind === "task" || kind === "proposal", "Unknown record type");
    if (operation === "version" && kind === "proposal") return proposals.snapshot(root, load(root, kind, key), input);
    if (operation === "list") {
      if (kind === "proposal") return proposals.list(root, key, input, access);
      check(key === undefined, "Unexpected task list filter");
      if (input?.proposalId !== undefined) id(input.proposalId);
      return keys(root, kind).flatMap(name => {
        const item = load(root, kind, name);
        const { id, title, status, version, references, updatedAt } = item;
        const proposalId = item.proposalId;
        if (input?.proposalId && proposalId !== input.proposalId) return [];
        return [{ id, title, status, version, proposalId, proposalIds: references?.filter(r => r.kind === "proposal").map(r => r.id), startedAt: item.startedAt, updatedAt }];
      }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    if (operation === "progress-history" && kind === "task") return progressHistory(root, load(root, kind, key), input);
    if (operation === "history") return require("./files.js").events(root, kind, load(root, kind, key));
    if (operation === "show" || operation === "context" || operation === "record") {
      const value = load(root, kind, key);
      if (operation === "show") return kind === "proposal" ? proposals.snapshot(root, value, value.version) : value;
      if (kind === "proposal") return proposals.context(root, value, { ...access, taskKeys: () =>
        open(workspace, false, "membership") ? keys(root, "task") : [] });
      const result = context(root, value, new Set(), operation === "context" && input?.verifyChildren === true);
      latestProgress(root, value, result.nodes);
      const parent = ownerOf(root, key);
      if (parent) {
        result.parentId = parent.id;
        try { authorize(root, value); } catch (error) { result.ready = []; result.hold = error.message; }
      }
      if (result.hold || result.stale.length) for (const n of result.nodes) if (n.status === "ready") n.status = "pending";
      if (operation === "context" && input?.previewCompletion && ["in_progress", "in_review"].includes(value.status)) {
        try {
          if (["reviewed", "not_required"].includes(value.review?.status)) {
            change(root, "task", key, "complete", { expected: value.version }, true);
          }
        } catch (error) { result.completionIssue = error.message; }
      }
      // Internal synchronous acceptance fence. JSON callers cannot supply a callback.
      if (operation === 'context' && typeof input?.acceptCurrent === 'function') {
        if (result.version === input.expected) input.acceptCurrent(result);
      }
      return operation === "record" ? fullRecord(root, result) : result;
    }
    return change(root, kind, key, operation, input);
  }, interactive);
}
module.exports = { store, load, detail, keys };
