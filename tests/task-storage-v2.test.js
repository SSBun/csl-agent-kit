"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { store } = require("../bin/tasks/store.js");

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "task-v2-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const call = (...args) => store(dir, ...args);
  return { call, root: call("init").root };
}

test("short cross-process contention waits without replaying the action", async t => {
  const { root } = fixture(t);
  const { locked } = require("../bin/tasks/files.js");
  const child = require("node:child_process").spawn(process.execPath, ["-e", `
    require(process.argv[1]).locked(process.argv[2], false, () => {
      require('node:fs').writeSync(1, 'ready');
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60);
    });`, require.resolve("../bin/tasks/files.js"), root]);
  const done = require("node:events").once(child, "exit");
  await require("node:events").once(child.stdout, "data");
  let calls = 0;
  assert.equal(locked(root, false, () => ++calls), 1);
  assert.equal((await done)[0], 0);
  assert.throws(() => locked(root, false, () => { calls++; throw Object.assign(new Error("action"), { code: "EEXIST" }); }), /action/);
  assert.equal(calls, 2);
  fs.writeFileSync(path.join(root, ".lock"), "occupied");
  assert.throws(() => locked(root, false, () => calls++, true), /Task store is busy/);
  assert.equal(fs.readFileSync(path.join(root, ".lock"), "utf8"), "occupied");
  assert.equal(calls, 2);
  assert.ok(!fs.readdirSync(root).some(name => name.startsWith(".owner-")));
});

test("eight concurrent clients publish and list distinct tasks without losing records", async t => {
  const { call, root } = fixture(t);
  const execute = require("node:util").promisify(require("node:child_process").execFile);
  const program = `
    const [modulePath, dir, client] = process.argv.slice(1);
    const { store } = require(modulePath);
    for (let i = 0; i < 8; i++) {
      store(dir, 'create', 'task', 'probe-' + client + '-' + i, {
        title: 'Probe', scope: 'Concurrency', targets: [{ id: 'one', description: 'Publish' }], steps: []
      });
      store(dir, 'list', 'task');
    }`;
  const clients = Array.from({ length: 8 }, (_, i) => execute(process.execPath,
    ["-e", program, require.resolve("../bin/tasks/store.js"), path.resolve(root, "../.."), String(i)]));
  for (const result of await Promise.allSettled(clients)) if (result.status === "rejected") throw result.reason;
  const rows = call("list", "task");
  assert.equal(rows.length, 64);
  assert.equal(new Set(rows.map(row => row.id)).size, 64);
});

test("import project Markdown without moving native tasks or requiring topics", t => {
  const { call, root } = fixture(t);
  const workspace = path.resolve(root, '../..');
  const source = path.join(workspace, 'tasks');
  const run = (...args) => require('../bin/tasks/migrate.js').migrate(workspace, ...args);
  call('create', 'task', 'native', { title: 'Native', targets: [{ id: 't', description: 'Keep' }] });
  fs.mkdirSync(path.join(source, 'tasks'), { recursive: true });
  fs.writeFileSync(path.join(source, 'tasks.md'), '- [Old](tasks/old.md) — Completed\n');
  const original = path.join(source, 'tasks/old.md');
  fs.writeFileSync(original, '# Old\nStatus: Completed\n');
  const plan = run('preview');
  assert.equal(plan.conflicts, 0);
  fs.appendFileSync(original, 'More\n');
  assert.throws(() => run('apply', 'history', plan.hash), /Source changed/);
  run('apply', 'history', run('preview').hash);
  assert.equal(run('verify', 'history').sourceUnchanged, true);
  assert.equal(call('context', 'task', 'native').title, 'Native');
  assert.equal(call('context', 'task', 'old').status, 'historical');
  assert.ok(run('preview').conflicts > 0);
  assert.deepEqual(fs.readFileSync(original), fs.readFileSync(path.join(root, 'tasks/old/original.md')));
});

test("complete records bind criterion observations to the current deliverables", t => {
  const { call } = fixture(t);
  const task = (action, input) => call(action, "task", "sample", input);
  task("create", { title: "Record", targets: [{ id: "t", description: "Check", acceptanceCriteria: ["Visible"] }] });
  task("start", { expected: 1 });
  assert.throws(() => task("result", { expected: 2, targetId: "t", evidence: "Missing" }), /criterion/);
  const deliverables = [{ id: "doc", kind: "url", url: "https://example.org", targetIds: ["t"] }];
  task("describe", { expected: 2, deliverables });
  const evidence = { summary: "Seen", evidence: [{ kind: "artifact", deliverableId: "doc", observed: "Visible", criteria: ["Visible"] }] };
  task("result", { expected: 3, targetId: "t", evidence });
  task("describe", { expected: 4, deliverables: [] });
  assert.deepEqual(task("record").results, {});
  assert.throws(() => task("result", { expected: 5, targetId: "t", evidence }), /Unlinked/);
  assert.equal(task("record").timeline.length, 5);
});

const task = { title: "Example", targets: [{ id: "t1", description: "Deliver" }] };
const child = taskId => ({ nodes: [{ id: "node", taskId }], edges: [] });

test("steps promote to a graph without copying children or agent histories", t => {
  const { call, root } = fixture(t);
  call("create", "proposal", "api", { title: "API", tags: ["api", "ui"], plan: "v1" });
  call("create", "task", "parent", { ...task, proposalId: "api" });
  call("create", "task", "child", { ...task, references: [{ kind: "proposal", id: "api" }] });
  assert.deepEqual(call("context", "proposal", "api").related.map(t => t.id), ["child"]);
  assert.throws(() => call("assign", "task", "parent", { expected: 1, proposalId: "api" }), /Unassign/);
  call("revise", "task", "parent", { expected: 1, graph: child("child") });
  assert.throws(() => call("revise", "task", "parent", { expected: 1, steps: [] }), /conflict/);
  assert.throws(() => call("revise", "task", "child", { expected: 1, graph: child("parent") }), /Cycle/);
  assert.throws(() => call("link", "task", "parent", { expected: 2, provider: "pi", executionId: "r1", history: [] }), /Unknown field/);
  call("start", "task", "parent", { expected: 2 });
  call("link", "task", "parent", { expected: 3, provider: "pi", executionId: "r1" });
  call("revise", "proposal", "api", { expected: 1, plan: "v2" });
  assert.equal(call("version", "proposal", "api", 1).body, "v1");
  assert.deepEqual(call("context", "proposal", "api").activity, { in_progress: 1 });
  assert.equal(call("list", "proposal", "ui,api").length, 1);
  assert.equal(call("list", "proposal", "ui,other").length, 0);
  assert.throws(() => call("revise", "proposal", "api", { expected: 1, tags: [] }), /conflict/);
  const context = call("context", "task", "parent");
  assert.equal(context.version, 4);
  assert.deepEqual(context.graph, child("child"));
  assert.equal(context.executions[0].planRevision, 2);
  assert.deepEqual(call("context", "proposal", "api").tasks.map(item => item.id), ["parent"]);
  const dir = path.join(root, "tasks", "parent");
  call("revise", "task", "parent", { expected: 4, steps: [] });
  assert.equal(fs.existsSync(path.join(dir, "graph.json")), false);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, "revisions", "plan-2.json"))).graph, child("child"));
});

test("invalid or incomplete event lines block changes before publishing a journal", t => {
  const { call, root } = fixture(t);
  call("create", "task", "one", task);
  const log = path.join(root, "tasks", "one", "events.jsonl");
  const original = fs.readFileSync(log, "utf8");
  for (const value of [original.slice(0, -3), original.slice(0, -1), "bad\n", original.replace("task.created", "task.completed"), original + original]) {
    fs.writeFileSync(log, value);
    assert.throws(() => call("revise", "task", "one", { expected: 1, steps: [] }));
    assert.equal(call("show", "task", "one").version, 1);
    assert.equal(fs.readFileSync(log, "utf8"), value);
    assert.equal(fs.existsSync(path.join(root, ".pending.json")), false);
  }
});

test("recovery finishes a published transaction without duplicate events", t => {
  const { call, root } = fixture(t);
  const unlink = fs.unlinkSync;
  const pending = path.join(root, ".pending.json");
  try {
    fs.unlinkSync = file => { if (file === pending) throw new Error("interrupted"); return unlink(file); };
    assert.throws(() => call("create", "task", "one", task), /interrupted/);
  } finally { fs.unlinkSync = unlink; }
  assert.throws(() => call("list", "task"), /Pending transaction/);
  assert.equal(call("recover").version, 1);
  assert.deepEqual(call("recover"), { recovered: false });
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, "tasks", "one", "events.jsonl"))).version, 1);
});

test("completed child can change proposal ownership without invalidating its accepted result", t => {
  const { call, root } = fixture(t);
  const childTask = (op, input) => call(op, "task", "child", input);
  const parent = (op, input) => call(op, "task", "parent", input);
  call("create", "proposal", "roadmap", { title: "Roadmap" });
  childTask("create", task);
  parent("create", { ...task, graph: child("child") });
  parent("start", { expected: 1 });
  childTask("start", { expected: 1 });
  childTask("result", { expected: 2, targetId: "t1", evidence: "Delivered" });
  childTask("assess", { expected: 3, required: false, reason: "Fixture" });
  childTask("verify", { expected: 4, evidence: "Verified" });
  const completed = childTask("complete", { expected: 5 });
  parent("integrate", { expected: 2, evidence: "Child integrated" });
  const pending = path.join(root, ".pending.json");
  const unlink = fs.unlinkSync;
  try {
    fs.unlinkSync = file => { if (file === pending) throw new Error("interrupted grouping"); return unlink(file); };
    assert.throws(() => childTask("assign", { expected: completed.version, proposalId: "roadmap" }), /interrupted grouping/);
  } finally { fs.unlinkSync = unlink; }
  const bound = call("recover");
  const { proposalId, ownership, ...unchanged } = bound;
  assert.deepEqual(unchanged, completed);
  assert.equal(proposalId, "roadmap");
  assert.equal(ownership.revision, 1);
  assert.deepEqual(parent("context").stale, []);
  assert.equal(parent("context").childVersions.child, completed.version);
  assert.equal(call("context", "proposal", "roadmap").activity.completed, 1);
  assert.throws(() => childTask("unassign", { expected: completed.version }), /Ownership conflict/);
  const unbound = childTask("unassign", { expected: completed.version, expectedOwnershipRevision: ownership.revision });
  assert.equal(unbound.version, completed.version);
  assert.equal(unbound.proposalId, undefined);
  assert.equal(call("context", "proposal", "roadmap").tasks.length, 0);
  const history = childTask("history");
  assert.equal(history.length, completed.version + 2);
  assert.equal(history.at(-1).change.previousProposalId, "roadmap");
  assert.deepEqual(parent("context").stale, []);
});

test("checkpoint commit recovers once and plan revision keeps old progress out of the live step", t => {
  const { call, root } = fixture(t);
  const change = (op, input) => call(op, "task", "batch", input);
  const steps = [{ id: "scan", description: "Scan candidates", tracking: { mode: "count", unit: "items", total: 1000 } }];
  change("create", { ...task, steps });
  change("start", { expected: 1 });
  const started = change("node", { expected: 2, nodeId: "scan", status: "in_progress" });
  call("create", "proposal", "roadmap", { title: "Roadmap" });
  assert.equal(change("assign", { expected: 3, proposalId: "roadmap" }).version, 3);
  const input = { expected: 3, planRevision: 1, generation: started.checkpointGeneration, nodeId: "scan", checkpointId: "first",
    progress: { completed: 328 }, summary: "328 verified", evidence: { observed: "Local ledger checked" } };
  const append = fs.writeFileSync;
  const log = path.join(root, "tasks", "batch", "events.jsonl");
  try {
    fs.writeFileSync = (fd, bytes, ...args) => {
      if (typeof fd === "number" && Buffer.isBuffer(bytes) && bytes.includes('"type":"task.checkpoint"')) {
        append(fd, bytes.subarray(0, 20), ...args);
        throw new Error("interrupted event write");
      }
      return append(fd, bytes, ...args);
    };
    assert.throws(() => change("checkpoint", input), /interrupted event write/);
  } finally { fs.writeFileSync = append; }
  assert.throws(() => change("context"), /Pending transaction/);
  assert.equal(call("recover").version, 4);
  const item = change("checkpoint", input);
  assert.equal(item.version, 4);
  assert.equal(change("checkpoints").checkpoints.length, 1);
  assert.equal(change("context").progress.completed, 0);
  assert.equal(change("history").at(-1).change.taskVersion, item.version);
  assert.equal(fs.readFileSync(log, "utf8").match(/task\.checkpoint/g).length, 1);
  change("pause", { expected: 4, reason: "Revise the batch" });
  change("revise", { expected: 5, steps });
  change("start", { expected: 6 });
  change("node", { expected: 7, nodeId: "scan", status: "in_progress" });
  assert.equal(change("context").nodes[0].checkpoint, undefined);
  assert.equal(change("checkpoints").checkpoints[0].generation, input.generation);
  assert.throws(() => change("checkpoint", { ...input, expected: 8, checkpointId: "stale" }), /Stale checkpoint/);
});

test("init is idempotent and Markdown is ignored without weakening lock checks", t => {
  const { call, root } = fixture(t);
  assert.equal(call("init").root, root);
  fs.writeFileSync(path.join(root, "tasks.md"), "legacy");
  fs.writeFileSync(path.join(root, "tasks", "old.md"), "legacy");
  fs.writeFileSync(path.join(root, "..", "task-storage.json"), "{}");
  assert.deepEqual(call("list", "task"), []);
  assert.equal(fs.readFileSync(path.join(root, "tasks", "old.md"), "utf8"), "legacy");
  assert.throws(() => call("create", "task", "../bad", task), /Invalid ID/);
  fs.writeFileSync(path.join(root, ".lock"), JSON.stringify({ pid: process.pid, host: os.hostname() }));
  assert.throws(() => call("recover"), /busy/);
});

for (const hold of ["pause", "block"]) test(`${hold} restores only interrupted work to ready`, t => {
  const { call } = fixture(t);
  const nodes = ["running", "manual"].map(id => ({ id, description: id }));
  call("create", "task", "owner", { ...task, graph: { nodes, edges: [] } });
  const context = () => call("context", "task", "owner");
  const change = (op, data = {}) => call(op, "task", "owner", { expected: context().version, ...data });
  change("start");
  change("node", { nodeId: "manual", status: "paused", reason: "hold" });
  change("node", { nodeId: "running", status: "in_progress" });
  change(hold, { reason: "checkpoint" });
  assert.deepEqual(context().ready, []);
  change("start");
  assert.deepEqual(context().ready, ["running"]);
  change("node", { nodeId: "running", status: "in_progress" });
  change("node", { nodeId: "manual", status: "pending", reason: "cleared" });
  assert.deepEqual(context().ready, ["manual"]);
});

test("review lock invalidates exemption and survives reset", t => {
  const { call } = fixture(t);
  const change = (op, expected, data = {}) => call(op, "task", "run", { expected, ...data });
  const result = { targetId: "t1", evidence: "observed" };
  const exempt = { required: false, reason: "bounded" };
  call("create", "task", "run", task);
  change("start", 1);
  change("result", 2, result);
  change("assess", 3, exempt);
  change("verify", 4, { evidence: "verified" });
  const locked = change("require-review", 5, { reason: "new risk" });
  assert.equal(locked.required, true);
  assert.equal(locked.verification, undefined);
  assert.throws(() => change("complete", 6), /assessment/);
  change("reset", 6, { reason: "scope changed" });
  change("start", 7);
  change("result", 8, result);
  assert.throws(() => change("assess", 9, exempt), /still required/);
});

test("parallel branches must join before acceptance and review snapshots expire", t => {
  const { call, root } = fixture(t);
  const graph = { nodes: ["a", "b", "c"].map(id => ({ id, description: id })),
    edges: ["a", "b"].map(from => ({ from, to: "c", kind: "depends_on" })) };
  call("create", "task", "run", { ...task, graph });
  const context = () => call("context", "task", "run");
  const change = (op, data = {}) => call(op, "task", "run", { expected: context().version, ...data });
  const start = nodeId => change("node", { nodeId, status: "in_progress" });
  const finish = nodeId => change("node", { nodeId, status: "completed", result: "checked" });
  change("start");
  assert.deepEqual(context().ready, ["a", "b"]);
  start("a"); start("b"); finish("a");
  assert.throws(() => start("c"), /eligible/);
  finish("b"); start("c"); finish("c");
  assert.throws(() => change("assess", { required: false, reason: "local" }), /evidence/);
  change("result", { targetId: "t1", evidence: "observed" });
  const file = path.resolve(root, "../..", "output.txt");
  fs.writeFileSync(file, "accepted");
  change("assess", { required: false, reason: "local", files: ["output.txt"] });
  assert.equal(context().status, "in_progress");
  assert.equal(context().review.status, "not_required");
  assert.throws(() => change("complete"), /verification/);
  change("verify", { evidence: "observed" });
  fs.writeFileSync(file, "changed");
  assert.throws(() => change("complete"), /changed/);
  fs.writeFileSync(file, "accepted");
  assert.equal(change("complete").status, "completed");
});
