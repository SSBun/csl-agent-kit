import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { settle } from '../pi/lib/guard-execution.ts';
import { GuardRuntime } from "../pi/lib/guard-runtime.ts";
import { runtimePreview } from "../pi/lib/guard-runtime-preview.ts";
import { store } from "../pi/lib/task-store.ts";
import io from "../bin/guards/runtime.js";
import calendar from "../bin/guards/schedule.js";
const config = {
  mode: "loop",
  name: "Read",
  instructions: "Read status",
  schedule: { intervalSeconds: 10 },
  runLimit: 1,
};
test('Guard counts each completed node and milestone once and ignores restored counts', () => {
  const m = { config: { ...config, noProgressLimit: 10 }, run: { progress: {} }, noProgressCount: 0 };
  const observe = (id, completed, milestoneIds) => {
    settle(m, { status: 'in_progress', nodes: [
      { id, status: 'completed' },
      { id: 'scan', progress: { completed, advancedAt: 'observed' } },
      { id: 'stage', progress: { milestoneIds } },
    ] });
    return m.noProgressCount;
  };
  assert.equal(observe('a', 37, ['x']), 0);
  assert.equal(observe('a', 30, []), 1);
  assert.equal(observe('a', 37, ['x']), 2);
  assert.equal(observe('b', 37, ['x']), 0);
  assert.equal(observe('a', 37, ['x']), 1);
  assert.equal(observe('a', 37, ['y']), 0);
});
test("Review repairs and open discoveries advance once per change", () => {
  const m = { config: { ...config, noProgressLimit: 10 }, run: { progress: {} }, noProgressCount: 0 };
  const observe = (task) => {
    settle(m, { status: "in_progress", nodes: [], ...task });
    return m.noProgressCount;
  };
  const pending = { status: "in_review", review: { status: "pending" } };
  const reports = [{ runId: "first" }];
  assert.equal(observe(pending), 0);
  assert.equal(observe({ reports }), 0);
  assert.equal(observe({ reports }), 1);
  assert.equal(observe({ ...pending, reports }), 0);
  const found = (summary, advancedAt) => ({ reports, nodes: [
    { id: "scan", tracking: { mode: "open" }, progress: { completed: 1, summary, advancedAt } },
  ] });
  assert.equal(observe(found("A", "2026-01-01T00:00:00Z")), 0);
  assert.equal(observe(found("B", "2026-01-01T00:00:01Z")), 0);
  assert.equal(observe(found("B", "2026-01-01T00:00:01Z")), 1);
});
const change = (e, action, extra = {}) =>
  e.manage(action, { missionId: e.active.missionId, revision: e.active.revision, ...extra });
function fixture(t) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "guard-"))),
    old = process.env.CSL_AGENT_KIT_HOME;
  process.env.CSL_AGENT_KIT_HOME = root;
  const sent = [],
    engines = [];
  let idle = true;
  t.after(() => {
    engines.forEach((e) => e.dispose());
    if (old === undefined) delete process.env.CSL_AGENT_KIT_HOME;
    else process.env.CSL_AGENT_KIT_HOME = old;
    rmSync(root, { recursive: true, force: true });
  });
  function open() {
    const e = new GuardRuntime(join(root, "session"), "main", root, {
      idle: () => idle,
      focus: () => undefined,
      changed() {},
      error: assert.fail,
      send(d, text) {
        sent.push([d, text]);
      },
    });
    engines.push(e);
    return e;
  }
  return {
    root,
    open,
    sent,
    busy(value) {
      idle = !value;
    },
  };
}
test("E2E planning hold, open discovery and a paused step preserve the run", (t) => {
  const { root, open, sent } = fixture(t), e = open();
  e.manage("create", { ...config, noProgressLimit: 1 });
  e.tick();
  const [first] = sent[0];
  e.receive(...sent[0], true);
  e.note(first, "Missing input", true);
  e.settled(first, false, false);
  assert.equal(e.active.issue.code, "planning_blocked");
  assert.equal(e.active.issue.attemptId, first.attemptId);
  change(e, "resume");
  e.tick();
  const [d] = sent[1];
  assert.equal(d.taskId, first.taskId);
  e.receive(...sent[1], true);
  e.register(d, { steps: [{ id: "scan", description: "Find issues", tracking: { mode: "open" } }] });
  const context = () => store(root, "context", "task", d.taskId);
  const node = (status) => store(root, "node", "task", d.taskId, {
    expected: context().version, nodeId: "scan", status, ...(status === "paused" && { reason: "Missing file" }),
  });
  node("in_progress");
  const task = context();
  store(root, "progress", "task", d.taskId, {
    nodeId: "scan", attempt: task.nodes[0].attempt, generation: task.progressGeneration,
    planRevision: task.planRevision, summary: "Found an empty folder",
  });
  e.settled(d, false, false);
  assert.equal(e.active.noProgressCount, 0);
  node("paused");
  change(e, "pause");
  assert.throws(() => change(e, "resume"), /Missing file/);
});

test("E2E unique owner, paused slot, stale update, UI and paginated history", (t) => {
  const f = fixture(t),
    e = f.open();
  assert.throws(f.open, { code: "LOCKED" });
  for (const bad of [
    { ...config, mode: undefined },
    { ...config, tool: "read" },
    { ...config, cadence: "delay", missed: "skip" },
  ])
    assert.throws(() => e.manage("create", bad));
  const m = e.manage("create", config);
  assert.throws(() => e.manage("create", config));
  change(e, "pause");
  assert.throws(() => e.manage("create", config));
  assert.throws(() => e.manage("resume", { missionId: m.missionId, revision: m.revision }));
  const panel = runtimePreview(
    { terminal: { rows: 32 }, requestRender() {} },
    { fg: (_, v) => v, bold: (v) => v },
    assert.fail,
    e,
  );
  t.after(() => panel.dispose());
  for (const k of ["p", "s"]) panel.handleInput(k);
  assert.equal(e.active.status, "paused");
  assert.match(panel.render(82).join(" "), /Paused/);
  change(e, "stop");
  for (let i = 0; i < 14; i++) {
    e.manage("create", config);
    change(e, "stop");
  }
  assert.equal(e.manage("history", { offset: 10 }).length, 5);
  assert.equal(e.manage("inspect", { missionId: m.missionId }).mission.status, "stopped");
  e.manage("create", config);
  f.busy(true);
  e.tick();
  assert.equal(f.sent.length, 0);
  f.busy(false);
  e.tick();
  assert.throws(() => e.manage("create", config));
  assert.equal(f.sent.length, 1);
});
test("E2E uncertain outcome survives restart and stop, stale evidence and late events rejected", (t) => {
  const { root, open, sent } = fixture(t),
    e = open();
  e.manage("create", config);
  e.tick();
  const [d, text] = sent[0];
  assert.ok(e.receive(d, text, true));
  assert.equal(e.receive(d, text, true), false);
  e.register(d, { steps: [], atomicReason: "One external action" });
  e.dispose();
  const r = open();
  assert.equal(r.active.issue.code, "outcome_unconfirmed");
  change(r, "stop");
  assert.throws(() => r.manage("create", config));
  assert.throws(() => change(r, "resume"));
  const check = {
    taskId: d.taskId,
    attemptId: d.attemptId,
    runId: d.runId,
    evidence: "Checked external record without resending",
    taskVersion: store(root, "context", "task", d.taskId).version,
  };
  assert.throws(() => change(r, "reconcile", { ...check, taskVersion: 0 }));
  change(r, "reconcile", check);
  assert.equal(r.active, null);
  r.manage("create", config);
  r.tick();
  assert.ok(r.receive(...sent[1], true));
  r.settled(d, false, false);
  assert.equal(r.active.attempt.attemptId, sent[1][0].attemptId);
  assert.equal(r.receive(d, text, true), false);
});
test("E2E blocked Task retains reason, closure recovered once, old storage ignored and corruption refused", (t) => {
  const { root, open, sent } = fixture(t);
  const old = join(root, "guards", "targets", "old", "embedded-v2.json");
  io.write(old, { rows: [1] });
  const e = open();
  e.manage("create", config);
  e.tick();
  const [d, msg] = sent[0];
  e.receive(d, msg, true);
  e.register(d, { steps: [], atomicReason: "Check one item" });
  const task = (op, input) =>
    store(root, op, "task", d.taskId, { expected: store(root, "context", "task", d.taskId).version, ...input });
  task("block", { reason: "External verification needed" });
  e.settled(d, false, false);
  assert.match(e.active.issue.message, /External verification/);
  assert.throws(() => change(e, "resume"));
  task("start");
  change(e, "resume");
  e.tick();
  assert.equal(sent[1][0].taskId, d.taskId);
  e.receive(...sent[1], true);
  task("cancel", { reason: "No eligible item" });
  e.dispose();
  const r = open();
  assert.equal(r.active, null);
  assert.equal(r.manage("history").length, 1);
  assert.deepEqual(io.read(old), { rows: [1] });
  r.dispose();
  writeFileSync(join(r.db.dir, "runtime.json"), "null");
  assert.throws(open, /Invalid Guard checkpoint/);
});
test("E2E unseen wake retries original Task, freezes instructions, deadline stops dispatch", (t) => {
  const { open, sent } = fixture(t),
    e = open();
  const clock = Date.now;
  let now = clock();
  Date.now = () => now;
  t.after(() => (Date.now = clock));
  e.manage("create", { ...config, durationSeconds: 50 });
  e.tick();
  now += 30001;
  e.tick();
  assert.equal(e.active.dispatchFailureCount, 1);
  change(e, "update", { patch: { instructions: "Next run only" } });
  now += 10001;
  e.tick();
  assert.equal(sent[1][0].taskId, sent[0][0].taskId);
  assert.match(sent[1][1], /Read status/);
  assert.equal(e.receive(...sent[0], true), false);
  now += 31000;
  e.tick();
  e.tick();
  assert.equal(e.active, null);
  assert.match(e.manage("history")[0].reason, /Duration/);
});
test('E2E Loop resumes at 37/100 with one registered Task and one settlement', t => {
  const { root, open, sent } = fixture(t), e = open();
  const original = Date.now;
  let now = original();
  Date.now = () => now;
  t.after(() => { Date.now = original; });
  e.manage('create', { ...config, instructions: 'Process positions 1 through 100' });
  e.tick();
  const [d] = sent[0];
  e.receive(...sent[0], true);
  assert.equal(e.gate(d), 'plan');
  assert.throws(() => e.register(d, { steps: [] }));
  assert.deepEqual(store(root, 'list', 'task'), []);
  e.register(d, { steps: [{ id: 'batch', description: 'Process positions', tracking: { mode: 'count', unit: 'positions', total: 100 } }] });
  const context = () => store(root, 'context', 'task', d.taskId);
  const changeTask = (op, data) => store(root, op, 'task', d.taskId, { expected: context().version, ...data });
  changeTask('node', { nodeId: 'batch', status: 'in_progress' });
  const outcomes = new Set();
  function batch(end) {
    const current = context(), node = current.nodes[0];
    for (let i = (node.progress?.completed ?? 0) + 1; i <= end; i++) {
      assert.ok(!outcomes.has(i));
      outcomes.add(i);
    }
    store(root, 'progress', 'task', d.taskId, { nodeId: 'batch', attempt: node.attempt, generation: current.progressGeneration, planRevision: current.planRevision, completed: outcomes.size });
  }
  batch(37);
  e.settled(d, false, false);
  now = e.active.nextAt + 1;
  e.tick();
  const [next] = sent[1];
  assert.equal(next.taskId, d.taskId);
  assert.equal(next.runId, d.runId);
  e.receive(...sent[1], true);
  assert.throws(() => e.register(next, {}));
  batch(100);
  assert.equal(outcomes.size, 100);
  changeTask('node', { nodeId: 'batch', status: 'completed', result: 'Verified 100 unique positions' });
  changeTask('result', { targetId: 'delivery', evidence: '100 distinct positions' });
  changeTask('note', { kind: 'summary', text: 'Finished batch' });
  changeTask('assess', { required: false, reason: 'Local fixture only', files: [] });
  changeTask('complete', {});
  e.settled(next, false, false);
  e.settled(next, false, false);
  assert.equal(store(root, 'list', 'task').length, 1);
  assert.equal(e.manage('inspect', { missionId: d.missionId }).mission.completedRuns, 1);
});
test("E2E retry budget, uncertain notes and explicit recovery preserve original run", (t) => {
  const { open, root, sent } = fixture(t),
    e = open();
  const original = Date.now;
  let now = original();
  Date.now = () => now;
  t.after(() => (Date.now = original));
  e.manage("create", { ...config, noProgressLimit: 1 });
  e.tick();
  const [first] = sent[0];
  e.receive(...sent[0], true);
  e.register(first,{steps:[],atomicReason:'Single local read'});
  e.note(first, "Still working", false);
  e.settled(first, false, false);
  assert.equal(e.active.issue.code, "retry_exhausted");
  assert.throws(() => change(e, "resume"));
  assert.throws(() => e.manage("create", config));
  change(e, "resume", { resetRetries: true });
  e.tick();
  const [d] = sent[1];
  assert.equal(d.taskId, first.taskId);
  e.receive(...sent[1], true);
  e.note(d, "Check external outcome", true);
  assert.equal(e.gate(d), "report");
  e.settled(d, false, false);
  assert.equal(e.active.issue.code, "outcome_unconfirmed");
  change(e, "reconcile", {
    runId: d.runId,
    taskId: d.taskId,
    attemptId: d.attemptId,
    taskVersion: store(root, "context", "task", d.taskId).version,
    evidence: "Read original result",
  });
  assert.equal(e.active.status, "paused");
  now += 60000;
  e.tick();
  assert.equal(sent.length, 2);
});
for (const policy of ["skip", "coalesce"])
  test(`E2E missed windows ${policy} and fixed-delay cancellation`, (t) => {
    const { open, root, sent } = fixture(t),
      e = open();
    const original = Date.now;
    let now = original();
    Date.now = () => now;
    t.after(() => (Date.now = original));
    e.manage("create", { ...config, missed: policy });
    now += 25000;
    e.tick();
    assert.equal(sent.length, policy === "skip" ? 0 : 1);
    assert.equal(e.active.missedRuns, policy === "skip" ? 3 : 2);
    if (!sent.length) {
      now += 5000;
      e.tick();
    }
    const close = () => {
      const [d] = sent.at(-1);
      e.receive(...sent.at(-1), true);
      e.register(d,{steps:[],atomicReason:'Single local read'});
      store(root, "cancel", "task", d.taskId, {
        expected: store(root, "context", "task", d.taskId).version,
        reason: "No match",
      });
      e.settled(d, false, false);
    };
    close();
    assert.equal(e.active, null);
    e.manage("create", { ...config, cadence: "delay", runLimit: 2 });
    e.tick();
    now += 4000;
    close();
    assert.equal(e.active.nextAt, now + 10000);
    assert.equal(e.active.cancelledRuns, 1);
    assert.ok(e.active.warning);
  });
test("calendar preserves timezone and refuses ambiguous schedules", () => {
  assert.equal(
    calendar.next({ cron: "0 9 * * 1-5", timeZone: "Asia/Shanghai" }, Date.UTC(2026, 0, 2, 2)),
    Date.UTC(2026, 0, 5, 1),
  );
  assert.throws(() => calendar.normalize({ intervalSeconds: 1 }));
  assert.throws(() => calendar.normalize({ intervalSeconds: 30, cron: "* * * * *" }));
});
