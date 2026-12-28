"use strict";

const path = require("node:path");
const { check, fields, id, text, version, record, digest, encode, proposalFields } = require("./model.js");
const { folder, stat, read, commit, events } = require("./files.js");

function body(root, p) {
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
  check(value.version === number && typeof markdown === "string" && digest(markdown) === value.bodyHash, "Invalid proposal revision");
  return { ...value, body: markdown };
}
function save(root, current, input, prior, load) {
  fields(input, [...proposalFields, "body", ...(prior ? ["expected"] : [])]);
  const { expected, body: markdown, ...patch } = input;
  const previous = prior && snapshot(root, prior, prior.version);
  if (!prior) Object.assign(current, { status: "draft", createdAt: current.updatedAt, tags: [], resources: [] });
  Object.assign(current, patch);
  const content = markdown ?? previous?.body ?? `# ${current.title}\n`;
  text(content);
  current.bodyHash = digest(content);
  record("proposal", current.id, current);
  for (const r of current.resources) {
    if (r.kind === "proposal") load(root, "proposal", r.proposalId);
    if (r.kind === "artifact" && prior?.resources.some(old => old.kind === "artifact" && old.taskId === r.taskId && old.deliverableId === r.deliverableId)) continue;
    if (r.kind === "artifact") check(load(root, "task", r.taskId).deliverables?.some(d => d.id === r.deliverableId), "Unknown task artifact");
  }
  if (prior) check(encode({ ...current, updatedAt: prior.updatedAt, version: prior.version }) !== encode(prior), "Unchanged proposal");
  const saved = commit(root, "proposal", current, prior ? "proposal.revised" : "proposal.created", prior ?? null, content,
    prior ? { revision: prior.version, content: encode(previous) } : undefined);
  return { ...saved, body: content };
}
function context(root, p, { load, taskKeys }) {
  const tasks = [], related = [], activity = new Map();
  const result = { ...p, body: body(root, p), history: events(root, "proposal", p) };
  let members;
  try {
    members = taskKeys().map(name => load(root, "task", name));
  } catch (error) {
    return { ...result, tasks: [], related: [], activity: {}, taskError: error.message };
  }
  for (const t of members) {
    const item = { id: t.id, title: t.title, status: t.status, deliverables: t.deliverables };
    if (t.proposalId === p.id) {
      tasks.push(item);
      activity.set(t.status, (activity.get(t.status) ?? 0) + 1);
    } else if (t.references?.some(r => r.kind === "proposal" && r.id === p.id)) related.push(item);
  }
  return { ...result, activity: Object.fromEntries(activity), tasks, related };
}
function list(root, tags, options, { load, keys }) {
  const required = tags === undefined ? [] : tags.split(",").map(id);
  const query = options?.query?.toLowerCase();
  return keys(root, "proposal").map(key => load(root, "proposal", key)).filter(p =>
    required.every(tag => p.tags.includes(tag)) && (!options?.status || p.status === options.status) &&
    (!options?.active || !["implemented", "dropped", "deferred"].includes(p.status)) &&
    (!query || [p.id, p.title, p.summary, ...p.tags, body(root, p), JSON.stringify(p.resources)].join("\n").toLowerCase().includes(query)))
    .map(({ id, title, status, tags, summary, version, createdAt, updatedAt }) => ({ id, title, status, tags, summary, version, createdAt, updatedAt }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
module.exports = { save, snapshot, context, list };
