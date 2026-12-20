"use strict";

const { createHash } = require("node:crypto");
const digest = value => createHash("sha256").update(value).digest("hex");
const encode = value => JSON.stringify(value, null, 2) + "\n";

function check(ok, message) {
  if (!ok) throw new Error(message);
}
function fields(value, allowed) {
  check(value && typeof value === "object" && !Array.isArray(value), "Expected an object");
  for (const key of Object.keys(value)) check(allowed.includes(key), `Unknown field: ${key}`);
}
function id(value) {
  check(typeof value === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) && value.length <= 100, "Invalid ID");
  return value;
}
function text(value) {
  check(typeof value === "string" && value.trim().length > 0, "Expected non-empty text");
}
function version(value) {
  check(Number.isSafeInteger(value) && value > 0, "Invalid version");
}
function unique(items, validate) {
  check(Array.isArray(items), "Expected an array");
  const seen = new Set();
  for (const item of items) {
    validate(item);
    check(!seen.has(id(item.id)), `Duplicate ID: ${item.id}`);
    seen.add(item.id);
  }
  return seen;
}
const details = require("./record.js").validators({ check, fields, text, id, unique });
const checkpoint = require("./checkpoint.js").validators({ check, fields, id, text, unique, version });
function step(item) {
  fields(item, ["id", "description", "tracking"]);
  text(item.description);
  if (item.tracking !== undefined) checkpoint.tracking(item.tracking);
}
function graph(value) {
  fields(value, ["nodes", "edges"]);
  const nodes = unique(value.nodes, node => {
    if (Object.hasOwn(node, "taskId")) {
      fields(node, ["id", "taskId"]);
      id(node.taskId);
    } else step(node);
  });
  check(nodes.size && Array.isArray(value.edges), "Expected graph nodes and edges");
  const links = new Map([...nodes].map(key => [key, []]));
  for (const edge of value.edges) {
    fields(edge, ["from", "to", "kind"]);
    check(nodes.has(edge.from) && nodes.has(edge.to), "Missing edge endpoint");
    check(["after", "depends_on"].includes(edge.kind), "Invalid dependency kind");
    links.get(edge.from).push(edge.to);
  }
  acyclic(links);
}
function acyclic(links) {
  const counts = new Map([...links.keys()].map(key => [key, 0]));
  for (const children of links.values()) for (const child of children) {
    check(counts.has(child), `Unknown child: ${child}`);
    counts.set(child, counts.get(child) + 1);
  }
  const ready = [...counts.keys()].filter(key => !counts.get(key));
  for (const key of ready) for (const child of links.get(key)) {
    counts.set(child, counts.get(child) - 1);
    if (!counts.get(child)) ready.push(child);
  }
  check(ready.length === links.size, "Cycle detected");
}
function plan(input) {
  check((input.steps === undefined) !== (input.graph === undefined), "Specify either steps or graph");
  if (input.graph !== undefined) graph(input.graph);
  else unique(input.steps, step);
}
function execution(ref) {
  fields(ref, ["provider", "executionId", "scope", "planRevision", "nodeId"]);
  if (ref.nodeId !== undefined) id(ref.nodeId);
  text(ref.provider);
  text(ref.executionId);
  if (ref.scope !== undefined) text(ref.scope);
  version(ref.planRevision);
}
const proposalFields = ["title", "status", "tags", "summary", "motivation", "plan", "decisions", "resources"];
function record(kind, key, data) {
  const common = ["schema", "id", "title", "version", "updatedAt", "status", "origin"];
  fields(data, common.concat(kind === "proposal" ? [...proposalFields, "createdAt", "bodyHash", "sourceTopic"] : kind === "topic" ? ["specHash"] : ["topic", "proposalId", "targets", "steps", "graphHash", "planRevision", "executions", "scope", "states", "results", "review", "verification", "reason", "notes", "reports", "required", "integration", "intent", "childVersions", "completedAt", "inputs", "reviewLedger", "createdAt", "startedAt", "background", "references", "deliverables", "summary", "checkpointGeneration", "checkpoints", "ownership"]));
  check(data.id === key && data.schema === `${kind}/v2`, "Record identity or schema mismatch");
  version(data.version);
  text(data.title);
  text(data.updatedAt);
  const hash = h => check(typeof h === "string" && /^[a-f0-9]{64}$/.test(h), "Invalid content digest");
  if (kind === "proposal") {
    check(!Object.hasOwn(data, "origin"), "Invalid proposal origin");
    const statuses = ["draft", "accepted", "implemented", "deferred", "dropped"];
    if (data.bodyHash === undefined) statuses.push("in_progress");
    else hash(data.bodyHash);
    if (data.sourceTopic !== undefined) {
      fields(data.sourceTopic, ["id", "hash", "history", "snapshot"]);
      check(data.sourceTopic.id === key, "Invalid source topic");
      hash(data.sourceTopic.hash); hash(data.sourceTopic.snapshot);
      check(Array.isArray(data.sourceTopic.history), "Invalid historical links");
      data.sourceTopic.history.forEach(id);
    }
    check(statuses.includes(data.status), "Invalid proposal status");
    text(data.createdAt);
    for (const name of ["summary", "motivation", "plan"]) if (data[name] !== undefined) text(data[name]);
    for (const name of ["tags", "decisions"]) {
      const items = data[name];
      check(Array.isArray(items) && new Set(items).size === items.length, `Expected unique ${name}`);
      items.forEach(name === "tags" ? id : text);
    }
    if (!data.bodyHash) data.resources.forEach(text);
    else unique(data.resources, r => {
      const allowed = { file: ["path"], url: ["url"], artifact: ["taskId", "deliverableId"], proposal: ["proposalId"] };
      check(Object.hasOwn(allowed, r.kind), "Invalid resource kind");
      fields(r, ["id", "label", "kind", ...allowed[r.kind]]);
      if (r.label !== undefined) text(r.label);
      if (r.kind === "file" || r.kind === "url") details.location(r);
      else for (const name of allowed[r.kind]) id(r[name]);
    });
    return;
  }
  if (data.proposalId !== undefined) id(data.proposalId);
  if (data.origin) {
    id(data.origin.migrationId);
    hash(data.origin.sha256);
    if (kind === "task") check(data.status === "historical" && data.version === 1, "Immutable historical record");
  }
  if (kind === "topic") {
    check(["active", "archived"].includes(data.status), "Unsupported topic status");
    return hash(data.specHash);
  }
  const historical = data.status === "historical" && data.origin?.format === "markdown";
  check(historical || ["pending", "in_progress", "in_review", "paused", "blocked", "cancelled", "completed"].includes(data.status), "Unsupported task status");
  if (data.ownership !== undefined) {
    const { ownership } = data;
    fields(ownership, ["revision", "at", "taskVersion"]);
    version(ownership.revision);
    version(ownership.taskVersion);
    check(!historical && ownership.taskVersion <= data.version && Number.isSafeInteger(data.version + ownership.revision), "Invalid ownership revision");
    check(typeof ownership.at === "string" && !Number.isNaN(Date.parse(ownership.at)) && new Date(ownership.at).toISOString() === ownership.at, "Invalid ownership timestamp");
  }
  if (data.checkpointGeneration !== undefined) {
    version(data.checkpointGeneration);
    check(!historical && data.checkpointGeneration <= data.version, "Invalid checkpoint generation");
  }
  if (data.checkpoints !== undefined) {
    check(data.checkpointGeneration && data.checkpoints && typeof data.checkpoints === "object" && !Array.isArray(data.checkpoints), "Invalid checkpoint map");
    for (const [key, item] of Object.entries(data.checkpoints)) {
      checkpoint.checkpoint(item);
      check(item.nodeId === key && item.planRevision === data.planRevision && item.generation === data.checkpointGeneration && item.version <= data.version, "Invalid current checkpoint identity");
    }
  }
  if (data.reviewLedger) {
    const { entries, nextFinding, pass } = data.reviewLedger;
    version(nextFinding); version(pass);
    check(Array.isArray(entries) && new Set(entries.map(e => e.id)).size === entries.length, "Invalid review ledger");
    for (const entry of entries) {
      check(/^TR-[1-9]\d*$/.test(entry.id) && Number(entry.id.slice(3)) < nextFinding, "Invalid review ID");
      text(entry.finding);
    }
  }
  if (data.inputs !== undefined) hash(data.inputs);
  if (data.required !== undefined) check(typeof data.required === "boolean", "Invalid review requirement");
  if (data.review) {
    const { grade, status } = data.review;
    const valid = data.required
      ? (grade === undefined || grade === "R2") && ["required", "passed"].includes(status)
      : grade === undefined ? data.required === false && status === "not_required" : ["R0", "R1"].includes(grade) && status === "passed";
    check(valid && data.review.planRevision === data.planRevision, "Invalid assessment");
    hash(data.review.fingerprint);
    check(Array.isArray(data.review.files) && data.review.snapshot === `snapshot:${data.id}:${data.review.fingerprint}`, "Invalid snapshot");
    if (data.required) {
      check(data.review.files.length > 0, "Required review missing");
      if (data.review.status === "passed") {
        const last = data.reports?.at(-1);
        check(last?.outcome === "no blocking findings" && last.snapshot === data.review.snapshot, "Missing independent review");
      }
    }
  }
  details.metadata(data);
  if (data.summary !== undefined) text(data.summary);
  if (data.verification) details.verification(data.verification);
  if (data.intent !== undefined) check(["execute", "plan"].includes(data.intent), "Invalid intent");
  for (const [key, state] of Object.entries(data.states ?? {})) {
    id(key);
    fields(state, ["status", "reason", "result", "startedAt", "finishedAt", "pausedByTask"]);
    if (state.pausedByTask !== undefined) check(state.status === "paused" && state.pausedByTask === true, "Invalid pause origin");
    check(["in_progress", "completed", "blocked", "paused"].includes(state.status), "Invalid node status");
    if (state.status === "completed") text(state.result);
  }
  for (const [key, value] of Object.entries(data.results ?? {})) details.result(data, id(key), value);
  if (data.status === "completed") {
    check(["passed", "not_required"].includes(data.review?.status) && data.verification?.status === "passed", "Missing completion gates");
    check(data.targets.every(target => Object.hasOwn(data.results ?? {}, target.id)), "Missing target evidence");
  }
  version(data.planRevision);
  check(unique(data.targets, details.target).size || historical, "A target is required");
  check(Array.isArray(data.executions), "Expected execution references");
  data.executions.forEach(execution);
  if (data.topic !== undefined) {
    fields(data.topic, ["id", "specHash"]);
    id(data.topic.id);
    hash(data.topic.specHash);
  }
  if (data.graphHash !== undefined) {
    hash(data.graphHash);
    check(data.steps === undefined, "Conflicting plans");
  } else unique(data.steps, step);
}
module.exports = { proposalFields, check, fields, id, text, version, plan, graph, record, digest, encode, acyclic, checkpoint };
