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

test("alignment content survives replanning independently of execution targets", t => {
  const { root, call } = fixture(t);
  const plan = { steps: [], atomicReason: "One change" };
  const task = { ...plan, title: "Overview", targets: [{ id: "ui", description: "Render details" }] };
  const alignmentTarget = { outcome: "Read goals", doneWhen: ["Show goals first"], boundaries: ["Preserve history"] };
  call("create", "task", "legacy", task);
  assert.equal(call("context", "task", "legacy").alignmentTarget, undefined);
  assert.throws(() => call("create", "task", "invalid", { ...task, alignmentTarget: { ...alignmentTarget, doneWhen: [] } }));
  const change = (op, data) => call(op, "task", "aligned", data);
  change("create", { ...task, alignmentTarget });
  change("revise", { ...plan, expected: 1, targets: [{ id: "view", description: "Adapt view" }] });
  assert.deepEqual(change("context").alignmentTarget, alignmentTarget);
  const replacement = { outcome: "Read results", doneWhen: ["Show results first"] };
  change("revise", { ...plan, expected: 2, alignmentTarget: replacement });
  assert.deepEqual(change("record").alignmentTarget, replacement);
  const prior = JSON.parse(fs.readFileSync(path.join(root, "tasks/aligned/revisions/plan-2.json"), "utf8"));
  assert.deepEqual(prior.alignmentTarget, alignmentTarget);
});

test("owner can record review limits after file edits without claiming a pass", t => {
  const { root, call } = fixture(t);
  const file = path.resolve(root, "../../example.txt");
  fs.writeFileSync(file, "original");
  const change = (op, data) => call(op, "task", "limited", data);
  change("create", { title: "Review", steps: [], atomicReason: "Check one review outcome", scope: "Demo", required: true, targets: [{ id: "t", description: "Check file" }] });
  change("start", { expected: 1 });
  change("result", { expected: 2, targetId: "t", evidence: "Checked original" });
  change("assess", { expected: 3, required: true, reason: "Independent check", files: ["example.txt"] });
  const input = { expected: 4, unavailable: "Reviewer timed out. Owner checked the result." };
  fs.writeFileSync(file, "changed");
  change("complete", input);
  const record = change("record");
  assert.equal(record.status, "completed");
  assert.equal(record.review.status, undefined);
  assert.equal(record.review.unavailable, input.unavailable);
  assert.deepEqual(record.verification.limitations, [input.unavailable]);
});

test("task feedback survives changes to the task record and reviewed files but stays bound to its round", t => {
  const { root, call } = fixture(t);
  const change = (op, input) => call(op, "task", "reads", input);
  const file = path.resolve(root, "../../read.txt");
  fs.writeFileSync(file, "original");
  change("create", { title: "Reads", steps: [], atomicReason: "Read one artifact", scope: "Demo", required: true, targets: [{ id: "t", description: "Check" }] });
  change("start", { expected: 1 });
  change("result", { expected: 2, targetId: "t", evidence: "Read" });
  const { review } = change("assess", { expected: 3, required: true, files: ["read.txt"], reason: "Check" });
  assert.equal(review.status, "pending");
  assert.deepEqual(review.files, [{ file: "read.txt" }]);
  const report = { taskId: "reads", snapshot: review.snapshot, fingerprint: review.fingerprint,
    files: ["read.txt"], mode: "independent subagent", model: "fixture", runId: "run", checks: "read", limits: "none",
    authorEvidence: "none",
    findings: [], risks: [], previous: [], outcome: "no blocking findings" };
  assert.throws(() => change("feedback", { expected: 4, report: { ...report, snapshot: "old" } }), /identity mismatch/);
  change("feedback", { expected: 4, report });
  fs.writeFileSync(file, "later edit");
  assert.throws(() => change("complete", { expected: 5, unavailable: "No report" }), /pending feedback/);
  assert.equal(change("report", { expected: 5, runId: "run", evidence: "Checked feedback" }).review.status, "reviewed");
  assert.equal(change("complete", { expected: 6 }).status, "completed");
});

test("omitted findings survive another round until the owner records a disposition", t => {
  const { root, call } = fixture(t);
  fs.writeFileSync(path.resolve(root, "../../review.txt"), "sample");
  const run = (op, data = {}) => call(op, "task", "ledger", { expected: call("context", "task", "ledger").version, ...data });
  call("create", "task", "ledger", { title: "Review", steps: [], atomicReason: "Check one review outcome", targets: [{ id: "t", description: "Check" }] });
  run("start");
  function round(runId, findings) {
    run("result", { targetId: "t", evidence: "Inspected" });
    const { review } = run("assess", { required: true, files: ["review.txt"], reason: "Check" });
    run("feedback", { report: { taskId: "ledger", runId, files: ["review.txt"], snapshot: review.snapshot,
      fingerprint: review.fingerprint, mode: "independent subagent", model: "fixture", checks: "Read sample",
      authorEvidence: "none", limits: "Only current scope", previous: [], risks: [], findings,
      outcome: findings.length ? "findings" : "no blocking findings" } });
    return run("report", { runId, evidence: "Owner checked the feedback" });
  }
  assert.equal(round("first", ["TR-1: missing output"]).status, "in_progress");
  assert.equal(round("second", []).reviewLedger.entries[0].id, "TR-1");
  assert.throws(() => run("complete"), /Unresolved review findings/);
  assert.equal(run("complete", { dispositions: { "TR-1": { status: "fixed", evidence: "Observed output" } } }).status, "completed");
});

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
        title: 'Probe', scope: 'Concurrency', targets: [{ id: 'one', description: 'Publish' }], steps: [], atomicReason: "Publish one probe"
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

test("complete records bind criterion observations to the current deliverables", t => {
  const { call } = fixture(t);
  const task = (action, input) => call(action, "task", "sample", input);
  task("create", { title: "Record", steps: [], atomicReason: "Check a single file", targets: [{ id: "t", description: "Check", acceptanceCriteria: ["Visible"] }] });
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

const atomic = { steps: [], atomicReason: "Verify one result" };
const task = { title: "Example", targets: [{ id: "t1", description: "Deliver" }] };
const child = taskId => ({ nodes: [{ id: "node", taskId }], edges: [] });

test("steps promote to a graph without copying children or agent histories", t => {
  const { call, root } = fixture(t);
  call("create", "proposal", "api", { title: "API", tags: ["api", "ui"], body: "v1" });
  call("create", "task", "parent", { ...task, ...atomic, proposalId: "api" });
  call("create", "task", "child", { ...task, ...atomic, references: [{ kind: "proposal", id: "api" }] });
  assert.deepEqual(call("context", "proposal", "api").related.map(t => t.id), ["child"]);
  assert.throws(() => call("assign", "task", "parent", { expected: 1, proposalId: "api" }), /Unassign/);
  call("revise", "task", "parent", { expected: 1, graph: child("child") });
  assert.throws(() => call("revise", "task", "parent", { expected: 1, steps: [], atomicReason: "Verify one result" }), /conflict/);
  assert.throws(() => call("revise", "task", "child", { expected: 1, graph: child("parent") }), /Cycle/);
  assert.throws(() => call("link", "task", "parent", { expected: 2, provider: "pi", executionId: "r1", history: [] }), /Unknown field/);
  call("start", "task", "parent", { expected: 2 });
  call("link", "task", "parent", { expected: 3, provider: "pi", executionId: "r1" });
  call("revise", "proposal", "api", { expected: 1, body: "v2" });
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
  call("revise", "task", "parent", { expected: 4, steps: [], atomicReason: "Verify one result" });
  assert.equal(fs.existsSync(path.join(dir, "graph.json")), false);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, "revisions", "plan-2.json"))).graph, child("child"));
});

test("invalid or incomplete event lines block changes before publishing a journal", t => {
  const { call, root } = fixture(t);
  call("create", "task", "one", { ...task, ...atomic });
  const log = path.join(root, "tasks", "one", "events.jsonl");
  const original = fs.readFileSync(log, "utf8");
  for (const value of [original.slice(0, -3), original.slice(0, -1), "bad\n", original.replace("task.created", "task.completed"), original + original]) {
    fs.writeFileSync(log, value);
    assert.throws(() => call("revise", "task", "one", { expected: 1, steps: [], atomicReason: "Verify one result" }));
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
    assert.throws(() => call("create", "task", "one", { ...task, ...atomic }), /interrupted/);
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
  childTask("create", { ...task, ...atomic });
  parent("create", { ...task, graph: child("child") });
  parent("start", { expected: 1 });
  childTask("start", { expected: 1 });
  childTask("result", { expected: 2, targetId: "t1", evidence: "Delivered" });
  childTask("assess", { expected: 3, required: false, reason: "Fixture" });
  const completed = childTask("complete", { expected: 4 });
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

test("progress commit recovers once and plan revision keeps old progress out of the live step", t => {
  const { call, root } = fixture(t);
  const change = (op, input) => call(op, "task", "batch", input);
  const steps = [{ id: "scan", description: "Scan candidates", tracking: { mode: "count", unit: "items", total: 1000 } }];
  change("create", { ...task, steps });
  change("start", { expected: 1 });
  const started = change("node", { expected: 2, nodeId: "scan", status: "in_progress" });
  call("create", "proposal", "roadmap", { title: "Roadmap" });
  assert.equal(change("assign", { expected: 3, proposalId: "roadmap" }).version, 3);
  const input = { planRevision: 1, generation: started.progressGeneration, attempt: started.states.scan.attempt, nodeId: "scan",
    completed: 328, summary: "328 verified", evidence: { observed: "Local ledger checked" } };
  const append = fs.writeFileSync;
  const log = path.join(root, "tasks", "batch", "events.jsonl");
  try {
    fs.writeFileSync = (fd, bytes, ...args) => {
      if (typeof fd === "number" && Buffer.isBuffer(bytes) && bytes.includes('"type":"task.progress"')) {
        append(fd, bytes.subarray(0, 20), ...args);
        throw new Error("interrupted event write");
      }
      return append(fd, bytes, ...args);
    };
    assert.throws(() => change("progress", input), /interrupted event write/);
  } finally { fs.writeFileSync = append; }
  assert.throws(() => change("context"), /Pending transaction/);
  const recovered = call("recover");
  const item = change("progress", input);
  assert.deepEqual(item, recovered);
  assert.equal(item.seq, 5);
  assert.equal(change("progress-history").progress.length, 1);
  assert.equal(change("context").progress.completed, 0);
  assert.equal(change("history").at(-1).version, 3);
  assert.equal(fs.readFileSync(log, "utf8").match(/task\.progress/g).length, 1);
  change("pause", { expected: 3, reason: "Revise the batch" });
  change("revise", { expected: 4, steps });
  change("start", { expected: 5 });
  change("node", { expected: 6, nodeId: "scan", status: "in_progress" });
  assert.equal(change("context").nodes[0].progress, undefined);
  assert.equal(change("progress-history").progress[0].generation, input.generation);
  assert.throws(() => change("progress", input), /Stale progress/);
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
  const nodes = ["running", "manual"].map(id => ({ id, description: id, tracking: { mode: "none" } }));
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
  call("create", "task", "run", { ...task, ...atomic });
  change("start", 1);
  change("result", 2, result);
  change("assess", 3, exempt);
  assert.throws(() => change("verify", 4, { evidence: "verified" }), /Unsupported change/);
  const locked = change("require-review", 4, { reason: "new risk" });
  assert.equal(locked.required, true);
  assert.equal(locked.verification, undefined);
  assert.throws(() => change("complete", 5), /assessment/);
  change("reset", 5, { reason: "scope changed" });
  change("start", 6);
  change("result", 7, result);
  assert.throws(() => change("assess", 8, exempt), /still required/);
});

test("parallel branches must join before acceptance but file edits do not expire assessment", t => {
  const { call, root } = fixture(t);
  const graph = { nodes: ["a", "b", "c"].map(id => ({ id, description: id, tracking: { mode: "none" } })),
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
  const file = path.resolve(root, "../..", "output.txt");
  fs.writeFileSync(file, "accepted");
  change("describe", { deliverables: [{ id: "out", kind: "file", path: "output.txt", targetIds: ["t1"] }] });
  change("result", { targetId: "t1", evidence: "observed" });
  fs.writeFileSync(file, "unverified");
  assert.throws(() => change("assess", { required: false, reason: "local", files: [] }), /Missing deliverable/);
  change("assess", { required: false, reason: "local", files: ["output.txt"] });
  assert.equal(context().status, "in_progress");
  assert.equal(context().review.status, "not_required");
  const version = context().version;
  fs.writeFileSync(file, "changed");
  assert.equal(context().completionIssue, undefined);
  const done = change("complete");
  assert.equal(done.status, "completed");
  assert.equal(done.verification.status, "passed");
  assert.equal(done.version, version + 1);
});
