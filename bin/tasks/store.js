"use strict";

const fs = require("node:fs");
const path = require("node:path");
const proposals = require("./proposals.js");
const { check, fields, id, text, version, plan, graph, record, digest, encode, acyclic, checkpoint } = require("./model.js");
const lifecycle = require("./lifecycle.js");
const { open, locked, commit, stat, folder, read, readRound, readCheckpoint, checkpointVersion, events, scanEvents } = require("./files.js");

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
  if (kind === "topic") {
    const spec = read(path.join(dir, "spec.md"));
    check(digest(spec) === data.specHash, "Topic specification changed outside the store");
    return { spec };
  }
  if (!data.graphHash) return { steps: data.steps };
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
      if (key === owner) check(load(root, "task", taskId).status !== "historical", "Historical tasks cannot supply live dependencies");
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
    if (owner.status !== "historical" && owner.graphHash && detail(root, "task", owner).graph.nodes.some(n => n.taskId === key)) return owner;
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
  if (task.topic) {
    const topic = load(root, "topic", task.topic.id);
    detail(root, "topic", topic);
    result.topicCurrent = topic.specHash === task.topic.specHash;
  }
  const stale = [];
  const linked = new Map();
  const projection = lifecycle.view(task, plan, key => {
    const child = load(root, "task", key);
    linked.set(key, child);
    const pin = Object.hasOwn(task.childVersions ?? {}, key) ? task.childVersions[key] : undefined;
    if (pin && pin !== child.version) stale.push(key);
    if (child.status === "completed") {
      const nested = context(root, child, seen, verify);
      if (nested.topicCurrent === false || nested.stale.length) stale.push(key);
      if (verify) lifecycle.verifyReview(path.resolve(root, "../.."), child);
    }
    return child;
  }, result.topicCurrent !== false);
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
  const seen = new Set();
  let inputs;
  for (let parent = ownerOf(root, task.id); parent; parent = ownerOf(root, task.id)) {
    check(!seen.has(parent.id), "Ownership cycle"); seen.add(parent.id);
    const scope = context(root, parent);
    const node = scope.nodes.find(n => n.taskId === task.id);
    check(parent.status === "in_progress" && !node.waitingFor && scope.topicCurrent !== false && !scope.stale.length,
      `Parent ${parent.id} does not permit execution`);
    if (seen.size === 1) inputs = inputDigest(parent, scope, task.id);
    task = parent;
  }
  return inputs;
}
function checkpointRequest(input) {
  fields(input, ["expected", "planRevision", "generation", "nodeId", "checkpointId", ...checkpoint.payloadFields]);
  version(input.expected); version(input.planRevision); version(input.generation);
  id(input.nodeId); id(input.checkpointId);
  const { expected, ...body } = input;
  checkpoint.payload(body);
  const sorted = JSON.stringify(body, (_key, value) => value && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]])) : value);
  return { body, requestHash: digest(sorted) };
}
function pagedCheckpoints(root, task, input = {}) {
  fields(input, ["nodeId", "planRevision", "generation", "before", "limit"]);
  if (input.nodeId !== undefined) id(input.nodeId);
  for (const value of [input.planRevision, input.generation, input.before, input.limit]) if (value !== undefined) version(value);
  const limit = input.limit ?? 20;
  check(limit <= 100, "Checkpoint page limit is 100");
  const entries = [];
  scanEvents(root, "task", task, event => {
    const { type, change } = event;
    const version = checkpointVersion(event);
    if (type !== "task.checkpoint" || (input.nodeId !== undefined && change.nodeId !== input.nodeId) ||
      (input.planRevision !== undefined && change.planRevision !== input.planRevision) ||
      (input.generation !== undefined && change.generation !== input.generation) || (input.before !== undefined && version >= input.before)) return;
    entries.push(event);
    if (entries.length > limit + 1) entries.shift();
  });
  const dir = folder(root, "task", task.id);
  const checkpoints = entries.slice(-limit).reverse().map(event => {
    const item = readCheckpoint(dir, event.change);
    check(item?.version === checkpointVersion(event), "Missing or invalid checkpoint archive");
    return item;
  });
  return { checkpoints, nextBefore: entries.length > limit ? checkpoints.at(-1).version : null };
}
function saveCheckpoint(root, prior, current, scope, { body, requestHash }) {
  const node = scope.nodes.find(row => row.id === body.nodeId);
  check(prior.status === "in_progress" && node?.status === "in_progress" && !node.taskId && !node.waitingFor && node.tracking,
    "Checkpoint requires an active tracked local step");
  check(body.planRevision === prior.planRevision && body.generation === prior.checkpointGeneration, "Stale checkpoint plan or generation");
  const previous = node.checkpoint;
  const tracking = node.tracking;
  const progress = { ...body.progress };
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
      progress.total ??= previous?.progress.total ?? tracking.total;
    } else {
      check(progress.total === undefined, "Open tracking has no total");
      progress.completed ??= previous?.progress.completed;
    }
  }
  check(progress.total === undefined || progress.completed <= progress.total, "Completed work exceeds total");
  const regressed = (progress.completed ?? 0) < (previous?.progress.completed ?? 0) ||
    previous?.progress.milestoneIds?.some(key => !progress.milestoneIds.includes(key));
  const totalBefore = previous?.progress.total ?? tracking.total;
  const changedTotal = totalBefore !== undefined && totalBefore !== progress.total;
  if (regressed || changedTotal || body.correction) {
    check(previous && body.correction?.checkpointId === previous.checkpointId, "Correct the latest checkpoint explicitly");
  }
  if (body.evidence.path !== undefined) require("../../skills/meta/task-core-lib/shared/lib/workspace-evidence.js").resolveEntry(path.resolve(root, "../.."), body.evidence.path);
  const discovery = tracking.mode === "open" && progress.completed === undefined &&
    (body.evidence.observed !== previous?.evidence.observed || body.evidence.path !== previous?.evidence.path || body.evidence.throughRecord !== previous?.evidence.throughRecord);
  const advanced = (progress.completed ?? 0) > (previous?.progress.completed ?? 0) || discovery;
  const item = { ...body, progress, requestHash, unit, at: current.updatedAt, advancedAt: advanced ? current.updatedAt : previous?.advancedAt, version: current.version };
  current.checkpoints = { ...prior.checkpoints, [node.id]: item };
  commit(root, "task", current, "task.checkpoint", prior, undefined, undefined, {
    nodeId: node.id, generation: item.generation, checkpointId: item.checkpointId, checkpointHash: digest(encode(item)),
    completed: progress.completed, total: progress.total
  });
  return item;
}
function change(root, kind, key, operation, input) {
  const dir = folder(root, kind, key);
  check(kind !== "topic", "Legacy topics are read-only. Create a proposal with tags.");
  if (kind === "task" && ["create", "describe"].includes(operation) && Array.isArray(input.references)) {
    for (const ref of input.references) if (ref.kind === "proposal") load(root, "proposal", ref.id);
  }
  if (kind === "task" && operation === "describe" && Array.isArray(input.deliverables)) {
    for (const d of input.deliverables) if (d.kind === "proposal") proposals.snapshot(root, load(root, "proposal", d.proposalId), d.version);
  }
  const updatedAt = new Date().toISOString();
  if (operation === "create") {
    if (stat(dir)) {
      check(stat(dir).isDirectory() && ![`${kind}.json`, "events.jsonl", "revisions", kind === "proposal" ? "proposal.md" : "graph.json"]
        .some(name => stat(path.join(dir, name))), "Record already exists or path is occupied");
    }
    const value = { schema: `${kind}/v2`, id: key, title: input.title, version: 1, updatedAt, status: "pending" };
    if (kind === "proposal") return proposals.save(root, value, input, null, load);
    fields(input, ["title", "targets", "steps", "graph", "scope", "intent", "required", "background", "references", "proposalId"]);
    if (input.proposalId !== undefined) value.proposalId = load(root, "proposal", input.proposalId).id;
    value.createdAt = updatedAt;
    for (const k of ["scope", "background", "references"]) if (input[k] !== undefined) value[k] = input[k];
    value.intent = input.intent ?? "execute";
    check(input.required === undefined || input.required === true, "Only required:true can be decided before verification");
    if (input.required) value.required = true;
    Object.assign(value, { targets: input.targets, planRevision: 1, executions: [] });
    const raw = setPlan(root, value, input.graph === undefined && input.steps === undefined ? { steps: [] } : input);
    return commit(root, kind, value, "task.created", null, raw);
  }
  const prior = load(root, kind, key);
  check(prior.status !== "historical", "Historical records are read-only. Create a new task to resume work.");
  const request = kind === "task" && operation === "checkpoint" ? checkpointRequest(input) : undefined;
  if (request) {
    const existing = readCheckpoint(dir, request.body);
    if (existing) {
      let event;
      scanEvents(root, kind, prior, row => {
        if (row.type === "task.checkpoint" && checkpointVersion(row) === existing.version) event = row;
      });
      check(event?.type === "task.checkpoint" && event.change.checkpointHash === digest(encode(existing)), "Checkpoint archive has no matching event");
      check(existing.requestHash === request.requestHash, "Checkpoint ID already used with different content");
      return existing;
    }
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
    const previousProposalId = proposals.owner(root, prior, load);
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
    ["reset", "reopen", "pause", "block", "cancel", "adopt", "revise"].includes(operation);
  const scope = context(root, prior, new Set(), ["assess", "verify", "complete"].includes(operation));
  if (!recovery) {
    check(scope.topicCurrent !== false && !scope.stale.length, "Stale topic or upstream task. Adopt or reset first");
    const inputs = authorize(root, prior);
    if (operation === "start") {
      check(!prior.inputs || prior.inputs === inputs, "Upstream outputs changed. Reset this task first");
      if (inputs) current.inputs = inputs;
    } else check(prior.inputs === inputs, "Upstream outputs changed. Reset this task first");
  }
  if (request) return saveCheckpoint(root, prior, current, scope, request);
  if (operation === "adopt") {
    fields(input, ["expected", "topicId"]);
    check(input.topicId === prior.topic?.id && prior.topic, "Only existing legacy bindings can be reconciled");
    check(["pending", "in_progress", "paused", "blocked"].includes(prior.status), "Cannot change this task");
    const linked = load(root, "topic", input.topicId);
    detail(root, "topic", linked);
    check(linked.status === "active", "Archived topic");
    current.topic = { id: linked.id, specHash: linked.specHash };
    lifecycle.reset(current);
    return commit(root, kind, current, "task.adopt", prior);
  }
  if (operation === "revise") {
    fields(input, ["expected", "steps", "graph", "targets", "scope", "reason"]);
    if (input.reason !== undefined) text(input.reason);
    check(["pending", "in_progress", "paused", "blocked"].includes(prior.status), "Cannot revise this task");
    check(!scope.nodes.some(n => ["in_progress", "in_review"].includes(n.status)), "Pause active work before replanning");
    lifecycle.reset(current);
    if (input.targets !== undefined) current.targets = input.targets;
    if (input.scope !== undefined) current.scope = input.scope;
    const raw = setPlan(root, current, input);
    if (prior.status === "in_progress" && prior.inputs) current.inputs = prior.inputs;
    current.planRevision++;
    return commit(root, kind, current, "plan.revised", prior, raw, { revision: prior.planRevision, content: encode({ ...before, targets: prior.targets, scope: prior.scope, states: prior.states, results: prior.results, deliverables: prior.deliverables, summary: prior.summary, revisedAt: updatedAt, reason: input.reason }) });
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
  if (["verify", "complete"].includes(operation)) prior.reports?.forEach((r, i) => readRound(dir, i, r));
  lifecycle.transition(path.resolve(root, "../.."), current, operation, input, scope);
  const event = operation === "node" ? { nodeId: input.nodeId, nodeStatus: input.status } : { targetId: input.targetId };
  return commit(root, kind, current, `task.${operation}`, prior, undefined, undefined, event);
}
function store(workspace, operation, kind, key, input, interactive = false) {
  const root = open(workspace, operation === "init", operation === "list");
  if (!root) return [];
  if (operation === "init") return { schema: "task-storage/v2", root };
  return locked(root, operation === "recover", () => {
    check(!stat(path.join(root, ".import.json")), "Incomplete history import. Resume or roll back first.");
    const access = { load, keys, detail };
    if (operation === "migrate-topics" && kind === "proposal") return require("./proposal-migration.js").migrate(root, key, input, access);
    if (operation === "version" && kind === "proposal") return proposals.snapshot(root, load(root, kind, key), input);
    if (operation === "list") {
      if (kind === "proposal") return proposals.list(root, key, input, access);
      if (input?.proposalId) load(root, "proposal", input.proposalId);
      if (key !== undefined) {
        check(kind === "task", "Only tasks can be filtered by topic");
        load(root, "topic", key);
      }
      return keys(root, kind).flatMap(name => {
        const item = load(root, kind, name);
        const { id, title, status, version, topic, references, updatedAt, origin } = item;
        const proposalId = kind === "task" ? proposals.owner(root, item, load) : undefined;
        if (input?.proposalId && proposalId !== input.proposalId) return [];
        return key && key !== topic?.id ? [] : [{ id, title, status, version, topic, proposalId, proposalIds: references?.filter(r => r.kind === "proposal").map(r => r.id), updatedAt, historicalStatus: origin?.status }];
      }).sort((a, b) => Number(a.status === "historical") - Number(b.status === "historical") || b.updatedAt.localeCompare(a.updatedAt));
    }
    if (operation === "checkpoints" && kind === "task") return pagedCheckpoints(root, load(root, kind, key), input);
    if (operation === "history") return require("./files.js").events(root, kind, load(root, kind, key));
    if (operation === "show" || operation === "context" || operation === "record") {
      const value = load(root, kind, key);
      if (kind === "task" && value.topic) value.proposalId = proposals.owner(root, value, load);
      if (kind === "task" && value.status === "historical" && operation !== "show") {
        const references = keys(root, "proposal").filter(name => load(root, "proposal", name).sourceTopic?.history.includes(key));
        if (references.length) value.references = [...value.references ?? [], ...references.map(id => ({ kind: "proposal", id }))];
      }
      if (operation === "show") return kind === "proposal" ? proposals.snapshot(root, value, value.version) : value;
      if (kind === "proposal") return proposals.context(root, value, access);
      if (kind === "topic") return { ...value, ...detail(root, kind, value) };
      if (value.status === "historical") {
        const original = read(path.join(folder(root, kind, key), "original.md"));
        check(digest(original) === value.origin.sha256, "Historical document changed");
        const plan = detail(root, kind, value);
        const data = lifecycle.view(value, plan, child => load(root, "task", child), false);
        for (const n of data.nodes) {
          n.status = n.taskId ? load(root, "task", n.taskId).origin.status : value.origin.steps[n.id] ?? "unknown";
          delete n.reason; delete n.waitingFor;
        }
        data.progress.completed = data.nodes.filter(n => n.status === "completed").length;
        return { ...value, ...plan, ...data, original, stale: [], parentId: value.origin.parent,
          topicCurrent: value.topic ? load(root, "topic", value.topic.id).specHash === value.topic.specHash : undefined };
      }
      const result = context(root, value, new Set(), operation === "context" && input?.verifyChildren === true);
      const parent = ownerOf(root, key);
      if (parent) {
        result.parentId = parent.id;
        try { authorize(root, value); } catch (error) { result.ready = []; result.hold = error.message; }
      }
      if (result.hold || result.stale.length) for (const n of result.nodes) if (n.status === "ready") n.status = "pending";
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
