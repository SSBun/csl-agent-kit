"use strict";

const path = require("node:path");
const { check, digest, encode, id } = require("./model.js");
const { folder, stat, read } = require("./files.js");
const { save, snapshot } = require("./proposals.js");

// Source topics and task records remain immutable. A committed proposal carries
// its own mapping, so interrupted batches can resume without claiming unrelated IDs.
function migrate(root, action, expected, { keys, load, detail }) {
  check(["preview", "apply", "verify"].includes(action), "Expected preview, apply or verify");
  const tasks = new Map(keys(root, "task").map(key => [key, load(root, "task", key)]));
  const entries = keys(root, "topic").map(key => {
    const topic = load(root, "topic", key);
    const { spec } = detail(root, "topic", topic);
    const history = (topic.origin?.history ?? []).map(link => {
      const name = id(link.reference.replace(/^self:/, ""));
      check(tasks.has(name), `Missing historical task ${name}`);
      return name;
    });
    const members = [...tasks.values()].filter(t => t.topic?.id === key).map(t => t.id);
    const hashes = [];
    const resources = (topic.origin?.resources ?? []).map((r, i) => {
      const base = { id: `resource-${i + 1}`, label: r.label };
      if (/^https?:\/\//.test(r.target)) return { ...base, kind: "url", url: r.target };
      const parts = r.target.split("/");
      check(parts.shift() === "tasks" && parts.every(s => s && s !== "." && s !== ".." && !/[\\:\x00-\x1f]/.test(s)), "Unsupported resource path");
      let file = root;
      for (const part of parts) { file = path.join(file, part); stat(file); }
      hashes.push(digest(read(file)));
      return { ...base, kind: "file", path: `.csl-agent-kit/${r.target}` };
    });
    const tags = [...new Set([key, key.replace(/-v\d+$/, ""), ...key.split("-").filter(tag => !["system", "design", "layered", "execution"].includes(tag) && !/^v\d+$/.test(tag))])];
    const input = { title: topic.title, tags, status: topic.status === "archived" ? "deferred" : "draft", body: spec, resources };
    const sourceTopic = { id: key, hash: topic.specHash, history, snapshot: digest(encode({ topic, members, hashes, input })) };
    const dir = folder(root, "proposal", key);
    let state = "ready";
    if (stat(dir)) {
      state = "conflict";
      if (stat(path.join(dir, "proposal.json"))) {
        const p = load(root, "proposal", key);
        snapshot(root, p, p.version);
        const initial = snapshot(root, p, 1);
        if (encode(initial.sourceTopic ?? null) === encode(sourceTopic) && Object.entries(input).every(([k, v]) => encode(initial[k]) === encode(v))) state = "migrated";
      }
    }
    return { input, sourceTopic, members, state };
  });
  const hash = digest(encode(entries.map(e => e.sourceTopic)));
  if (action !== "preview") {
    check(expected === hash, "Source changed. Preview again.");
    check(!entries.some(e => e.state === "conflict"), "Proposal ID conflict. No existing proposals replaced.");
    for (const e of entries) if (e.state === "ready") {
      check(action === "apply", "Unmigrated topics");
      save(root, { schema: "proposal/v2", id: e.sourceTopic.id, version: 1, updatedAt: new Date().toISOString() }, e.input, null, load, e.sourceTopic);
      e.state = "migrated";
    }
  }
  return { hash, entries: entries.map(({ sourceTopic, members, input, state }) => ({ id: sourceTopic.id, state, tags: input.tags, members: members.length, references: sourceTopic.history.length, resources: input.resources.length, source: sourceTopic.hash })) };
}
module.exports = { migrate };
