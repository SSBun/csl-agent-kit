"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { check, id, digest, encode, record, acyclic } = require("./model.js");
const { stat, read } = require("./files.js");
const { sectionsOf } = require("../../skills/meta/task-core-lib/shared/lib/task-core.js");
const legacy = require("../../skills/meta/task-core-lib/shared/lib/topic-core.js");

const section = (source, name) => sectionsOf(source, name)[0]?.body.join("\n") ?? "";
const field = (header, name) => header.match(new RegExp(`^(?:\\| ${name} \\| |${name}: *|- ${name}: *)([^|\\n]+)`, "mi"))?.[1].trim();
function normalize(value = "") {
  const word = value.split(/[（(]/)[0].trim().replace("已完成", "Completed").toLowerCase().replaceAll(" ", "_");
  return ["completed", "in_progress", "pending", "in_review", "paused", "blocked", "aborted", "cancelled"].includes(word) ? word : "unknown";
}
function index(root, name, ids) {
  const rows = new Map();
  for (const line of read(path.join(root, `${name}.md`)).split(/\r?\n/)) {
    const match = line.match(new RegExp(`\\]\\(${name}/([^/)]+)\\.md\\)(.*)`));
    if (!match) continue;
    const key = id(match[1]);
    check(!rows.has(key), `Duplicate index entry: ${key}`);
    rows.set(key, match[2].trim().replace(/^— */, ""));
  }
  check(rows.size === ids.length && ids.every(key => rows.has(key)), `${name} index differs from source files`);
  return rows;
}
function inventory(root, project = false, excluded = []) {
  const files = {};
  const visit = relative => {
    const file = path.join(root, relative);
    const info = stat(file);
    if (info.isDirectory()) {
      if (project && /^artifacts\/[^/]+\/evidence\/DerivedData$/.test(relative) &&
          stat(path.join(file, 'info.plist'))?.isFile() && stat(path.join(file, 'Build'))?.isDirectory()) {
        excluded.push(relative);
        return;
      }
      for (const name of fs.readdirSync(file).sort()) visit(`${relative}/${name}`);
    } else files[relative] = { sha256: digest(fs.readFileSync(file)), size: info.size, mode: info.mode & 0o777 };
  };
  for (const name of ["tasks", "topics"]) {
    const dir = path.join(root, name);
    if (project && name === 'topics') {
      check(!stat(path.join(root, 'topics.md')) && (!stat(dir) || !fs.readdirSync(dir).length), 'Project topics require unified root migration');
      continue;
    }
    check(stat(dir)?.isDirectory(), `Missing ${name}`);
    visit(`${name}.md`);
    for (const file of fs.readdirSync(dir).sort()) {
      if (!file.endsWith(".md")) continue;
      const key = id(file.slice(0, -3));
      visit(`${name}/${file}`);
      if (name === "topics") {
        const base = path.join(dir, key);
        if (stat(base)) for (const sub of ["resources", "revisions"]) if (stat(path.join(base, sub))) visit(`topics/${key}/${sub}`);
      }
    }
  }
  for (const sub of ["artifacts", "conversations"]) if (stat(path.join(root, sub))) visit(sub);
  if (project) for (const name of ['todo', 'todo.md', 'context.md', 'lessons.md']) if (stat(path.join(root, name))) visit(name);
  return files;
}
function parseTask(key, source, indexed, files) {
  const header = source.split(/^## /m, 1)[0];
  const title = header.match(/^#\s+(.+)$/m)?.[1].trim();
  const original = field(header, "Status") || indexed;
  const status = normalize(original);
  check(title && (normalize(indexed) === "unknown" || normalize(indexed) === status), `Check title or status: ${key}`);
  const kind = field(header, "Kind")?.toLowerCase();
  const parent = field(header, "Parent");
  const targets = [];
  const targetText = section(source, "Target") || section(source, "目标");
  const targetStates = {};
  for (const m of targetText.matchAll(/^\s*[-*+] \[([xX ])\]\s+(T\d+)[:：]\s*(.+)$/gmi)) {
    const targetId = m[2].toLowerCase();
    targets.push({ id: targetId, description: m[3] });
    targetStates[targetId] = m[1] === " " ? "pending" : "done";
  }
  const plan = section(source, "Plan") || section(source, "计划");
  const steps = [], states = {};
  let fence;
  for (const line of plan.split("\n")) {
    const marker = line.trim().match(/^(`{3,}|~{3,})/)?.[1];
    if (marker) { if (!fence) fence = marker; else if (line.trim() === fence) fence = undefined; continue; }
    const match = line.match(/^\s*(?:[-*+]|\d+[.)])\s+\[([ xX>~!])\]\s+(.+)$/);
    if (!match || fence) continue;
    const stepId = `s${steps.length + 1}`;
    steps.push({ id: stepId, description: match[2] });
    states[stepId] = ({ x: "completed", " ": "pending", ">": "in_progress", "~": "in_progress", "!": "blocked" })[match[1].toLowerCase()];
  }
  const children = [...section(source, "Children").matchAll(/^\d+\. \[.+\]\(([^/)]+)\.md\)$/gm)].map(m => id(m[1]));
  check((kind === "queue") === Boolean(children.length), `Unrecognized child plan: ${key}`);
  const topicText = section(source, "Topic");
  const ref = field(topicText, "Reference");
  check(!topicText || ref?.startsWith("self:"), `Unsupported topic reference: ${key}`);
  const topic = ref && { id: id(ref.slice(5)), specHash: field(topicText, "Revision") };
  const reports = [];
  for (const line of section(source, "Review Reports").split("\n")) {
    if (!/^\| \d+/.test(line)) continue;
    const report = line.match(/\]\(\.\.\/(artifacts\/[^)]+)\)/)?.[1];
    const hash = line.match(/([a-f0-9]{64}) \|$/)?.[1];
    const snap = line.match(/(?:snapshot:|external-manifest:)(?:\.csl-agent-kit\/)?(?:tasks\/)?(artifacts\/[^# ]+)#([a-f0-9]{64})/);
    const missing = !files[report] || (snap && !files[snap[1]]);
    const valid = hash && snap && files[report]?.sha256 === hash && files[snap[1]]?.sha256 === snap[2];
    reports.push({ report, hash, snapshot: snap?.[1], digest: snap?.[2], integrity: missing ? "missing" : valid ? "matched" : "unverified" });
  }
  return { title, targets, topic, scope: section(source, "Scope") || undefined, intent: kind === "plan" ? "plan" : "execute",
    children, steps, origin: { kind, parent, status, original, steps: states, targetStates, reports,
      plan, result: section(source, "Result"), verification: section(source, "Verification"), block: section(source, "Block") } };
}
function inventoryHash(files, project, excluded) {
  return digest(encode(project ? { sourceRoot: 'tasks', excluded, files } : files));
}
function convert(root, migrationId, at, project = false) {
  const excluded = [], files = inventory(root, project, excluded), outputs = new Map(), members = new Map(), links = new Map(), parents = new Map();
  const summary = { tasks: 0, topics: 0, versions: 0, resources: 0, members: 0, historicalLinks: 0, olderSpecs: 0, queues: 0, children: 0, statuses: {}, reports: {}, missing: [], sources: Object.keys(files).length };
  const save = (kind, key, value, extra) => {
    const dir = `${kind}s/${key}`;
    const source = `${dir}.md`;
    const origin = { format: "markdown", migrationId, source, ...(project ? { sourceRoot: 'tasks' } : {}), sha256: files[source].sha256, ...value.origin };
    const entry = { schema: `${kind}/v2`, id: key, version: 1, updatedAt: at, ...value, origin };
    record(kind, key, entry);
    outputs.set(`${dir}/original.md`, read(path.join(root, source)));
    outputs.set(`${dir}/events.jsonl`, JSON.stringify({ id: key, version: 1, type: `${kind}.created`, at, change: { status: entry.status } }) + "\n");
    for (const [name, content] of Object.entries(extra)) outputs.set(`${dir}/${name}`, content);
    outputs.set(`${dir}/${kind}.json`, encode(entry));
  };
  const indexes = name => index(root, name, Object.keys(files).filter(x => x.match(new RegExp(`^${name}/[^/]+\\.md$`))).map(x => x.split('/')[1].slice(0, -3)));
  if (project) summary.excluded = excluded;
  for (const [key, state] of project ? [] : indexes("topics")) {
    const t = legacy.readTopic(path.resolve(root, "../.."), key);
    check(state === t.state && t.file === path.join(root, `topics/${key}.md`), `Topic mismatch: ${key}`);
    const revisions = Object.keys(files).filter(x => x.startsWith(`topics/${key}/revisions/`) && x.endsWith('.md')).map(x => {
      const hash = path.basename(x, '.md'); check(hash === files[x].sha256, `Revision mismatch: ${x}`); return hash;
    });
    check(revisions.includes(t.revision), `Missing revision: ${key}`);
    for (const res of [...t.resources, ...t.spec.dependencies]) {
      const src = (res.target ?? res.path).replace(/^tasks\//, '');
      check(files[src] && (!res.sha256 || res.sha256 === files[src].sha256), `Resource mismatch: ${src}`);
    }
    const history = [];
    for (const link of t.tasks) {
      if (link.relation === 'history') { history.push(link); continue; }
      check(link.reference.startsWith('self:') && !members.has(link.reference.slice(5)), `Invalid membership: ${link.reference}`);
      members.set(link.reference.slice(5), key);
    }
    summary.topics++; summary.resources += t.resources.length; summary.versions += revisions.length; summary.historicalLinks += history.length;
    save('topic', key, { title: t.title, status: state.toLowerCase(), specHash: t.revision,
      origin: { revisions, history, resources: t.resources, revision: t.revision } }, { 'spec.md': read(path.join(root, `topics/${key}/revisions/${t.revision}.md`)) });
  }
  for (const [key, indexed] of indexes('tasks')) {
    const task = parseTask(key, read(path.join(root, `tasks/${key}.md`)), indexed, files);
    const { children, ...value } = task;
    links.set(key, children);
    if (task.origin.parent) parents.set(key, task.origin.parent);
    check(members.get(key) === task.topic?.id, `Membership conflict: ${key}`);
    if (task.topic) {
      const { id: topicId, specHash } = task.topic;
      check(files[`topics/${topicId}/revisions/${specHash}.md`]?.sha256 === specHash && specHash, `Missing adopted spec: ${key}`);
      if (digest(outputs.get(`topics/${topicId}/spec.md`)) !== specHash) summary.olderSpecs++;
      members.delete(key); summary.members++;
    }
    const extra = {};
    if (children.length) {
      const nodes = children.map((taskId, i) => ({ id: `n${i+1}`, taskId }));
      const edges = nodes.slice(1).map((node, i) => ({ from: nodes[i].id, to: node.id, kind: 'after' }));
      extra['graph.json'] = encode({ nodes, edges }); value.graphHash = digest(extra['graph.json']); delete value.steps;
      summary.queues++; summary.children += nodes.length;
    }
    summary.tasks++;
    const status = value.origin.status;
    summary.statuses[status] = (summary.statuses[status] ?? 0) + 1;
    for (const r of value.origin.reports) {
      summary.reports[r.integrity] = (summary.reports[r.integrity] ?? 0) + 1;
      if (r.integrity === 'missing') summary.missing.push({ task: key, report: r.report, snapshot: r.snapshot });
    }
    save('task', key, { ...value, status: 'historical', planRevision: 1, executions: [] }, extra);
  }
  check(!members.size, 'Dangling topic memberships');
  acyclic(links);
  for (const [key, children] of links) for (const child of children) {
    check(parents.get(child) === key, `Invalid parent: ${child}`); parents.delete(child);
  }
  check(!parents.size, 'Orphan child');
  return { files, outputs, summary, hash: inventoryHash(files, project, excluded) };
}
module.exports = { inventory, inventoryHash, convert };
