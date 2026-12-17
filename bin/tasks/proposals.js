"use strict";

const path = require("node:path");
const { check, fields, id, text, version, record, digest, encode, proposalFields } = require("./model.js");
const { folder, stat, read, commit, events } = require("./files.js");

function legacyBody(p) {
  return [p.motivation, p.plan, ...p.decisions].filter(Boolean).join("\n\n") || `# ${p.title}\n`;
}
function body(root, p) {
  if (!p.bodyHash) return legacyBody(p);
  const content = read(path.join(folder(root, "proposal", p.id), "proposal.md"));
  check(digest(content) === p.bodyHash, "Proposal body changed outside the store");
  return content;
}
function snapshot(root, p, number) {
  version(number);
  if (number === p.version) return { ...p, body: body(root, p) };
  check(number < p.version, "Unknown proposal version");
  const dir = path.join(folder(root, "proposal", p.id), "revisions");
  check(stat(dir)?.isDirectory(), "Missing proposal revisions");
  const { body: markdown, ...value } = JSON.parse(read(path.join(dir, `proposal-${number}.json`)));
  record("proposal", p.id, value);
  check(value.version === number && (!value.bodyHash || (typeof markdown === "string" && digest(markdown) === value.bodyHash)), "Invalid proposal revision");
  return { ...value, body: markdown ?? legacyBody(value) };
}
function save(root, current, input, prior, load, sourceTopic) {
  fields(input, [...proposalFields, "body", ...(prior ? ["expected"] : [])]);
  const { expected, body: markdown, ...patch } = input;
  const previous = prior && snapshot(root, prior, prior.version);
  if (!prior) Object.assign(current, { status: "draft", createdAt: current.updatedAt, tags: [], decisions: [], resources: [] });
  else if (!prior.bodyHash && prior.status === "in_progress") current.status = "draft";
  if (sourceTopic) current.sourceTopic = sourceTopic;
  Object.assign(current, patch);
  const shorthand = ["motivation", "plan", "decisions"].some(k => Object.hasOwn(patch, k));
  check(!shorthand || markdown === undefined, "Use body or legacy text fields");
  if (shorthand && prior?.bodyHash) check(previous.body === legacyBody(prior), "Use body to revise Markdown proposals");
  if (patch.decisions !== undefined) check(Array.isArray(patch.decisions), "Invalid decisions");
  if (current.decisions === undefined) current.decisions = [];
  const content = markdown !== undefined ? markdown : shorthand ? legacyBody(current) : previous?.body ?? legacyBody(current);
  text(content);
  if (markdown !== undefined) { delete current.motivation; delete current.plan; current.decisions = []; }
  current.bodyHash = digest(content);
  if (Array.isArray(current.resources)) current.resources = current.resources.map((r, i) => typeof r !== "string" ? r : {
    id: `resource-${i + 1}`, ...(/^https?:\/\//.test(r) ? { kind: "url", url: r } : { kind: "file", path: r })
  });
  record("proposal", current.id, current);
  for (const r of current.resources) {
    if (r.kind === "proposal") load(root, "proposal", r.proposalId);
    if (r.kind === "artifact") check(load(root, "task", r.taskId).deliverables?.some(d => d.id === r.deliverableId), "Unknown task artifact");
  }
  if (prior) check(encode({ ...current, updatedAt: prior.updatedAt, version: prior.version }) !== encode(prior), "Unchanged proposal");
  const saved = commit(root, "proposal", current, prior ? "proposal.revised" : "proposal.created", prior ?? null, content,
    prior ? { revision: prior.version, content: encode(previous) } : undefined);
  return { ...saved, body: content };
}
function owner(root, task, load) {
  if (task.ownership || task.proposalId || !task.topic) return task.proposalId;
  const key = task.topic.id;
  if (!stat(path.join(root, "proposals")) || !stat(path.join(folder(root, "proposal", key), "proposal.json"))) return;
  return load(root, "proposal", key).sourceTopic?.id;
}
function context(root, p, { load, keys }) {
  const tasks = [], related = [], activity = new Map();
  for (const name of keys(root, "task")) {
    const t = load(root, "task", name);
    const item = { id: t.id, title: t.title, status: t.status, historicalStatus: t.origin?.status, deliverables: t.deliverables };
    if (owner(root, t, load) === p.id) {
      tasks.push(item);
      activity.set(t.status, (activity.get(t.status) ?? 0) + 1);
    } else if (p.sourceTopic?.history.includes(t.id) || t.references?.some(r => r.kind === "proposal" && r.id === p.id)) related.push(item);
  }
  return { ...p, body: body(root, p), activity: Object.fromEntries(activity), tasks, related, history: events(root, "proposal", p) };
}
function list(root, tags, options, { load, keys }) {
  const required = tags === undefined ? [] : tags.split(",").map(id);
  const query = options?.query?.toLowerCase();
  return keys(root, "proposal").map(key => load(root, "proposal", key)).filter(p =>
    required.every(tag => p.tags.includes(tag)) && (!options?.status || p.status === options.status) &&
    (!options?.active || !["implemented", "dropped", "deferred"].includes(p.status)) &&
    (!query || [p.id, p.title, p.summary, ...p.tags, body(root, p), JSON.stringify(p.resources)].join("\n").toLowerCase().includes(query)))
    .map(({ id, title, status, tags, summary, version, createdAt, updatedAt, sourceTopic }) => ({ id, title, status, tags, summary, version, createdAt, updatedAt, migrated: !!sourceTopic }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
module.exports = { save, snapshot, owner, context, list };
