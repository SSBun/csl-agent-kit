import { writeFileSync, mkdtempSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EmbeddedGuard } from '../pi/lib/embedded-guard.ts';
import { store } from '../pi/lib/task-store.ts';
function fixture(t, extra = {}) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'guard-control-'))),
    old = process.env.CSL_AGENT_KIT_HOME;
  process.env.CSL_AGENT_KIT_HOME = root;
  const sent = [],
    engines = [];
  function open() {
    const e = new EmbeddedGuard(join(root, 'session'), 'main', root, {
      idle: () => true,
      focus: () => undefined,
      changed() {},
      error: assert.fail,
      send(g, a, text) {
        sent.push([g.guardId, a.attempt, text]);
      },
      ...extra,
    });
    engines.push(e);
    return e;
  }
  t.after(() => {
    engines.forEach((e) => e.dispose());
    if (old === undefined) delete process.env.CSL_AGENT_KIT_HOME;
    else process.env.CSL_AGENT_KIT_HOME = old;
    rmSync(root, { recursive: true, force: true });
  });
  return { root, sent, open };
}
function finish(root, id) {
  const change = (action, input = {}) =>
    store(root, action, 'task', id, { expected: store(root, 'context', 'task', id).version, ...input });
  change('result', {
    targetId: 'delivery',
    evidence: {
      summary: 'Verified',
      evidence: [{ kind: 'observation', observed: 'Verified location and receipt', criteria: loop.criteria }],
    },
  });
  change('note', { kind: 'summary', text: 'Verified weather' });
  change('assess', {
    required: false,
    reason: 'Isolated fixture, simulated data only. Verified receipt. No irreversible action.',
    files: [],
  });
  change('verify', { evidence: 'Observed simulated result' });
  change('complete');
}
test('P3 bounded loop sends ten times, distinct tasks, no eleventh', (t) => {
  const { root, sent, open } = fixture(t),
    e = open(),
    g = e.manage('create', undefined, { ...loop, tool: 'notify', rounds: 10, match: { to: 'self' } });
  const ids = new Set();
  for (let i = 0; i < 10; i++) {
    g.nextAt = Date.now();
    e.tick();
    assert.equal(g.status, 'running', g.reason);
    assert.ok(e.receive(...sent.at(-1), true));
    assert.ok(!sent.at(-1)[2].includes(loop.goal));
    const key = g.control.round.taskId;
    ids.add(key);
    e.toolStart('a', 'notify');
    assert.equal(e.reserve('a', 'notify', { to: 'other' }), false);
    assert.ok(e.reserve('a', 'notify', { to: 'self' }));
    assert.equal(e.reserve('b', 'notify', { to: 'self' }), false);
    e.toolResult('a', 'notify', { to: 'self' }, true, `post-${i}`);
    e.toolEnd('a', 'notify', true);
    e.toolEnd('a', 'notify', true);
    finish(root, key);
    e.settled(false, false);
    assert.equal(g.verified, i + 1, g.reason);
  }
  e.tick();
  assert.equal(ids.size, 10);
  assert.equal(sent.length, 10);
  assert.equal(g.status, 'completed');
  assert.equal(g.control.delivered, 10);
});
test('P3 weather coalesces missed windows, preserves anchor and resumes same task', (t) => {
  const { root, sent, open } = fixture(t),
    e = open(),
    g = e.manage('create', undefined, loop);
  const anchor = Date.now() - 7 * 3600000;
  g.nextAt = anchor;
  e.tick();
  assert.ok(e.receive(...sent[0], true));
  const id = g.control.round.taskId;
  e.settled(false, false);
  assert.equal(g.finished, 0);
  g.nextAt = Date.now();
  e.tick();
  assert.equal(g.control.round.taskId, id);
  assert.ok(e.receive(...sent[1], true));
  finish(root, id);
  e.settled(false, false);
  assert.equal(g.control.missed, 2);
  assert.equal(g.nextAt, anchor + 9 * 3600000);
  assert.equal(g.status, 'waiting');
});
import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcile, policy, initialControl } from '../pi/lib/guard-controller.ts';
test('P3 no-progress limit ignores notes and resets only on a new receipt', (t) => {
  const { root, sent, open } = fixture(t);
  const e = open(),
    g = e.manage('create', undefined, { ...loop, tool: 'notify', noProgressLimit: 2 });
  for (const [index, expected] of [1, 0, 1, 2].entries()) {
    g.nextAt = Date.now();
    e.tick();
    assert.ok(e.receive(...sent.at(-1), true));
    const key = g.control.round.taskId;
    store(root, 'note', 'task', key, {
      expected: store(root, 'context', 'task', key).version,
      kind: 'progress',
      text: 'Still working',
    });
    if (index === 1) {
      e.toolStart('a', 'notify');
      assert.ok(e.reserve('a', 'notify', {}));
      e.toolResult('a', 'notify', {}, true, 'message-one');
      e.toolEnd('a', 'notify', true);
    }
    e.settled(false, false);
    assert.equal(g.retries, expected);
  }
  assert.equal(g.status, 'exhausted');
  assert.equal(g.verified, 0);
});
function syncFixture(t, assess) {
  const f = fixture(t, { focus: () => 'sync', assess });
  const { root } = f;
  store(root, 'init');
  writeFileSync(join(root, 'sync.txt'), 'A uploaded');
  store(root, 'create', 'task', 'sync', {
    title: 'Sync',
    required: true,
    targets: [{ id: 'sync', description: 'Sync' }],
    steps: [{ id: 'upload', description: 'Upload progress' }],
  });
  const change = (action, input = {}) =>
    store(root, action, 'task', 'sync', { expected: store(root, 'context', 'task', 'sync').version, ...input });
  change('start');
  function complete() {
    change('result', { targetId: 'sync', evidence: 'A uploaded' });
    change('note', { kind: 'summary', text: 'A uploaded' });
    const { review } = change('assess', { required: true, reason: 'Fixture review', files: ['sync.txt'] });
    const runId = 'fixture-' + Math.random();
    change('feedback', {
      report: {
        runId,
        taskId: 'sync',
        mode: 'independent subagent',
        snapshot: review.snapshot,
        fingerprint: review.fingerprint,
        files: ['sync.txt'],
        model: 'fixture',
        checks: 'fixture',
        authorEvidence: 'fixture',
        limits: 'simulated',
        findings: [],
        risks: [],
        previous: [],
        workspaceEvidence: [],
        outcome: 'no blocking findings',
      },
    });
    change('report', { runId, evidence: 'fixture' });
    change('verify', { evidence: 'fixture' });
    change('complete');
  }
  const e = f.open(),
    g = e.manage('create', undefined, {
      name: 'Reader',
      mode: 'goal',
      taskId: 'sync',
      goal: 'Sync progress',
      criteria: ['Upload', 'Restore'],
    });
  return { ...f, e, g, change, complete };
}
const flush = () => new Promise((resolve) => setImmediate(resolve));
test('P4 stage verification, reopen a completed task and finish after reassessment', async (t) => {
  let fixed = false;
  const { root, e, g, sent, complete, change } = syncFixture(t, async (input) => [
    { status: 'passed', evidence: 'A uploaded' },
    { status: fixed ? 'passed' : input.final ? 'unmet' : 'pending', evidence: fixed ? 'B restored' : 'B missing' },
  ]);
  e.tick();
  assert.ok(e.receive(...sent[0], true));
  change('node', { nodeId: 'upload', status: 'in_progress' });
  change('node', { nodeId: 'upload', status: 'completed', result: 'Upload receipt A' });
  change('describe', {
    deliverables: [{ id: 'upload', targetIds: ['sync'], kind: 'file', path: 'sync.txt', change: 'created' }],
  });
  change('note', { kind: 'progress', text: 'Upload ready' });
  e.settled(false, false);
  e.tick();
  await flush();
  assert.equal(g.control.passed, 1, g.reason);
  complete();
  e.tick();
  await flush();
  e.tick();
  assert.equal(g.status, 'running', g.reason);
  assert.match(sent.at(-1)[2], /B missing/);
  assert.ok(e.receive(...sent.at(-1), true));
  const repaired = store(root, 'context', 'task', 'sync');
  assert.equal(repaired.states.upload.status, 'completed');
  assert.equal(repaired.states.upload.result, 'Upload receipt A');
  assert.equal(repaired.deliverables[0].path, 'sync.txt');
  assert.deepEqual(repaired.results, {});
  assert.equal(repaired.verification, undefined);
  fixed = true;
  complete();
  e.settled(false, false);
  e.tick();
  await flush();
  e.tick();
  assert.equal(g.status, 'completed', g.reason);
  assert.equal(g.control.assessmentCount, 3);
});
test('P4 a second writer completing a replacement Task cannot reuse an old goal assessment', async (t) => {
  const { root, e, g, change, complete } = syncFixture(t, async () => Array(2).fill({status:'passed',evidence:'Version one'}));
  change('node', {nodeId:'upload',status:'in_progress'});
  change('node', {nodeId:'upload',status:'completed',result:'Uploaded'});
  complete();
  e.tick();
  await flush();
  const original = e.task.bind(e);
  e.task = (guard, snapshot) => {
    e.task = original;
    change('reopen', {goalRepair:true,reason:'Second writer'});
    complete();
    return original(guard, snapshot);
  };
  e.tick();
  assert.notEqual(store(root,'context','task','sync').version, g.control.assessed);
  assert.equal(g.status,'waiting');
  assert.equal(g.verified,0);
  e.tick();
  await flush();
  e.tick();
  assert.equal(g.control.assessmentCount,2);
  assert.equal(g.status,'completed');
});
test('P4 stale assessments cannot close a changed task', async (t) => {
  let reply;
  const { e, g, sent, change } = syncFixture(t, () => new Promise((resolve) => (reply = resolve)));
  e.tick();
  e.receive(...sent[0], true);
  e.settled(false, false);
  e.tick();
  await flush();
  change('note', { kind: 'progress', text: 'New evidence' });
  reply(Array(2).fill({ status: 'passed', evidence: 'old' }));
  await flush();
  assert.equal(g.control.assessmentCount, 0);
});
import guardExtension from '../pi/extensions/csl-guard.ts';
import { guardLines } from '../pi/lib/guard-label.ts';
import { assessWithModel } from '../pi/lib/guard-goal.ts';
test('P5 committed Goal Task before settlement needs explicit reconciliation and fresh assessment', async (t) => {
  const {e, g, sent, change, complete, open} = syncFixture(t, async () => Array(2).fill({status:'passed',evidence:'Verified sync'}));
  e.tick();
  assert.ok(e.receive(...sent[0], true));
  change('node', {nodeId:'upload',status:'in_progress'});
  change('node', {nodeId:'upload',status:'completed',result:'Uploaded'});
  complete();
  e.dispose();
  const next = open(), saved = next.get(g.guardId);
  assert.equal(saved.status,'unknown');
  const decision = {outcome:'reconciled',taskId:'sync',attempt:sent[0][1],evidence:'Original operations checked'};
  assert.throws(()=>next.manage('resolve', g.guardId, {...decision, attempt:'old'}));
  next.manage('resolve', g.guardId, decision);
  assert.equal(saved.status,'paused');
  assert.throws(()=>next.manage('resolve', g.guardId, decision));
  next.manage('resume',g.guardId);
  next.tick();
  await flush();
  next.tick();
  assert.equal(saved.status,'completed');
  assert.equal(saved.control.assessmentCount,1);
  assert.equal(sent.length,1);
});
test('P5 timed out unreceived wake retries the same Task and rejects the old wake', (t) => {
  const { open, sent } = fixture(t);
  const e = open(), g = e.manage('create', undefined, loop);
  e.tick();
  const {taskId} = g.control.round;
  g.pending.startedAt -= 31000;
  e.tick();
  assert.equal(g.status, 'waiting');
  g.nextAt = Date.now();
  e.tick();
  assert.equal(g.control.round.taskId, taskId);
  assert.equal(e.receive(...sent[0], true), false);
  assert.equal(e.receive(...sent[1], true), true);
});
for (const bounded of [true, false]) test(`P5 confirmed non-delivery after restart, bounded=${bounded}`, (t) => {
  const { root, open, sent } = fixture(t);
  let e = open();
  const g = e.manage('create', undefined, { ...loop, tool: 'notify', rounds: bounded ? 10 : undefined });
  e.tick();
  e.receive(...sent[0], true);
  const {taskId} = g.control.round;
  g.control.round.due -= 10800000;
  e.toolStart('call', 'notify');
  assert.ok(e.reserve('call', 'notify', {}));
  e.toolResult('call', 'notify', {}, false);
  e.dispose();
  e = open();
  const saved = e.get(g.guardId);
  assert.equal(saved.status, 'unknown');
  const decision = {taskId, outcome:'not_sent', attempt:sent[0][1], callId:'call', evidence:'Provider query confirms rejected before delivery'};
  assert.throws(()=>e.manage('resolve',g.guardId,{...decision,attempt:'stale'}));
  assert.throws(()=>e.manage('resolve',g.guardId,{...decision,evidence:''}));
  e.manage('resolve',g.guardId,decision);
  assert.throws(()=>e.manage('resolve',g.guardId,decision));
  assert.equal(saved.status,'paused');
  assert.equal(saved.control.delivered,0);
  assert.equal(saved.control.missed,bounded?0:1);
  assert.equal(store(root,'context','task',taskId).status,bounded?'in_progress':'cancelled');
  e.manage('resume',g.guardId);
  e.tick();
  assert.equal(saved.control.round.taskId===taskId,bounded);
  assert.equal(saved.verified,0);
});
test('P5 late result after stop and restart only updates the receipt ledger', (t) => {
  const { sent, open } = fixture(t);
  let e = open();
  const g = e.manage('create', undefined, { ...loop, tool: 'notify' });
  e.tick();
  e.receive(...sent[0], true);
  e.toolStart('pending', 'notify');
  assert.ok(e.reserve('pending', 'notify', {}));
  e.manage('stop', g.guardId);
  assert.throws(() => e.manage('delete', g.guardId));
  e.dispose();
  e = open();
  for (let i = 0; i < 2; i++) e.toolResult('pending', 'notify', {}, true, 'late-message');
  e.dispose();
  e = open();
  e.tick();
  const saved = e.get(g.guardId);
  assert.equal(saved.status, 'stopped');
  assert.equal(saved.control.delivered, 1);
  assert.equal(saved.control.round.receipt, 'late-message');
  assert.equal(saved.verified, 0);
  assert.equal(sent.length, 1);
});
test('P5 loss after goal repair commit recovers the original running task', async (t) => {
  const { root, e, g, complete, open, sent, change } = syncFixture(t, async () => [
    { status: 'passed', evidence: 'Uploaded' }, { status: 'unmet', evidence: 'Not restored' },
  ]);
  change('node', {nodeId:'upload',status:'in_progress'});
  change('node', {nodeId:'upload',status:'completed',result:'Uploaded'});
  complete();
  e.tick();
  await flush();
  const version = store(root, 'context', 'task', 'sync').version;
  // Stop immediately after the repair transaction, before wake dispatch.
  assert.equal(e.goal(g), true);
  e.dispose();
  const saved = store(root, 'context', 'task', 'sync');
  assert.equal(saved.version, version + 1);
  assert.equal(saved.status, 'in_progress');
  const recovered = open();
  recovered.tick();
  await flush();
  recovered.tick();
  assert.equal(sent.length, 1);
  assert.match(sent[0][2], /Not restored/);
  assert.equal(recovered.current().plan.taskId, 'sync');
});
test('P5 persisted last slot cannot replay, verified reconciliation closes once', (t) => {
  const { root, sent, open } = fixture(t);
  let e = open();
  const g = e.manage('create', undefined, { ...loop, tool: 'notify', rounds: 1 });
  e.tick();
  assert.ok(e.receive(...sent[0], true));
  e.toolStart('post', 'notify');
  assert.ok(e.reserve('post', 'notify', {}));
  const taskId = g.control.round.taskId;
  e.dispose();
  e = open();
  assert.equal(e.get(g.guardId).status, 'unknown');
  e.tick();
  assert.equal(sent.length, 1);
  assert.throws(() => e.manage('resume', g.guardId));
  assert.throws(() => e.manage('resolve', g.guardId, { taskId, receipt: 'id' }));
  finish(root, taskId);
  e.manage('resolve', g.guardId, { taskId, receipt: 'id' });
  assert.equal(e.get(g.guardId).status, 'completed');
  assert.throws(() => e.manage('resolve', g.guardId, { taskId, receipt: 'id' }));
  assert.equal(e.get(g.guardId).verified, 1);
});
test('P5 restart before wake, stop fence, UI and stale event rejection', (t) => {
  const { sent, open } = fixture(t);
  let e = open();
  const g = e.manage('create', undefined, { ...loop, tool: 'notify' });
  e.tick();
  e.dispose();
  e = open();
  e.tick();
  assert.equal(sent.length, 2);
  assert.equal(e.receive(...sent[0], true), false);
  assert.equal(e.receive(...sent[1], true), true);
  const theme = { fg: (_, s) => s };
  assert.match(guardLines(e.list(), theme, 90)[0], /Loop 0/);
  e.manage('stop', g.guardId);
  assert.equal(e.eligible(), false);
  e.tick();
  assert.equal(sent.length, 2);
});
test('P5 duplicate delivery ID in a later round is held', (t) => {
  const { sent, open, root } = fixture(t),
    e = open(),
    g = e.manage('create', undefined, { ...loop, tool: 'notify' });
  for (let i = 0; i < 2; i++) {
    g.nextAt = Date.now();
    e.tick();
    e.receive(...sent.at(-1), true);
    e.toolStart('x', 'notify');
    assert.ok(e.reserve('x', 'notify', {}));
    e.toolResult('x', 'notify', {}, true, 'duplicate');
    e.toolEnd('x', 'notify', true);
    if (!i) {
      finish(root, g.control.round.taskId);
      e.settled(false, false);
    }
  }
  assert.equal(g.status, 'unknown');
  assert.equal(g.control.delivered, 1);
  assert.equal(g.verified, 1);
});
test('P5 evaluator gets a single isolated message with no tools', async () => {
  const ctx = {
    model: {},
    modelRegistry: {
      streamSimple(_, request) {
        assert.equal(request.messages.length, 1);
        assert.equal(request.tools, undefined);
        return { result: async () => ({ stopReason: 'stop', content: [{ type: 'text', text: '[]' }] }) };
      },
    },
  };
  assert.deepEqual(await assessWithModel(ctx, { goal: 'test' }), []);
});
test('P5 Pi extension dispatch, tool admission, external receipt and settlement', async (t) => {
  const { root } = fixture(t),
    hooks = {},
    tools = {};
  let message;
  const pi = {
    registerCommand() {},
    registerTool(tool) {
      tools[tool.name] = tool;
    },
    on(k, f) {
      hooks[k] = f;
    },
    events: {
      on() {
        return () => {};
      },
      emit() {},
    },
    sendMessage(m) {
      message = { role: 'custom', ...m };
    },
  };
  const ctx = {
    mode: 'rpc',
    cwd: root,
    sessionManager: { getSessionFile: () => join(root, 'main'), getSessionId: () => 'main', getBranch: () => [] },
    isIdle: () => true,
    hasPendingMessages: () => false,
    abort: assert.fail,
  };
  guardExtension(pi);
  hooks.session_start({}, ctx);
  try {
    hooks.input({ source: 'user' }, ctx);
    const manage = async (params) => JSON.parse((await tools.guard_manage.execute('id', params)).content[0].text);
    const { guardId } = await manage({
      action: 'create',
      config: JSON.stringify({ ...loop, tool: 'notify', match: { to: 'self' }, rounds: 1 }),
    });
    for (let i = 0; !message && i < 100; i++) await new Promise((resolve) => setTimeout(resolve, 20));
    assert.ok(message);
    hooks.before_agent_start({ messageType: 'custom', message }, ctx);
    hooks.message_start({ message }, ctx);
    const event = { toolName: 'notify', toolCallId: 'n', input: { to: 'self' } };
    hooks.tool_execution_start(event);
    assert.equal(hooks.tool_call(event, ctx), undefined);
    hooks.tool_result({ ...event, details: { deliveryId: 'ext-1' } });
    hooks.tool_execution_end({ ...event, durationMs: 1 });
    assert.ok(hooks.tool_call({ ...event, toolCallId: 'again' }, ctx).block);
    const state = await manage({ action: 'inspect', guardId });
    finish(root, state.control.round.taskId);
    hooks.agent_settled({ aborted: false }, ctx);
    assert.equal((await manage({ action: 'inspect', guardId })).status, 'completed');
  } finally {
    hooks.session_shutdown();
  }
});
test('P2 replay and precedence', () => {
  const state = Object.freeze({ active: false, due: true });
  for (const mode of ['loop', 'goal'])
    for (const [flag, action] of Object.entries({
      stopped: 'wait',
      expired: 'expire',
      uncertain: 'reconcile',
      busy: 'wait',
    })) {
      assert.equal(reconcile(mode, { ...state, [flag]: true, completed: true, full: true, satisfied: true }), action);
    }
  for (let i = 0; i < 100; i++) assert.equal(reconcile('loop', state), 'create');
  assert.equal(reconcile('loop', { ...state, quotaUnavailable: true }), 'block');
  assert.equal(reconcile('loop', { ...state, active: true }), 'continue');
  assert.equal(reconcile('goal', { ...state, completed: true, assessmentDue: true }), 'assess');
  assert.equal(reconcile('goal', { ...state, completed: true }), 'reopen');
  assert.equal(reconcile('goal', { ...state, completed: true, satisfied: true }), 'complete');
});
const loop = {
  mode: 'loop',
  name: 'Weather',
  goal: 'Long term',
  instruction: 'Send weather',
  criteria: ['Location and receipt'],
  schedule: { intervalSeconds: 10800 },
};
test('P1 contracts distinguish goal, infinite and bounded loops', () => {
  assert.equal(policy(loop).cadence, 'rate');
  assert.equal(policy({ ...loop, rounds: 10 }).mode, 'loop');
  assert.equal(policy({ mode: 'goal', taskId: 'sync', criteria: ['Cross device'] }).mode, 'goal');
  assert.deepEqual(policy({ taskId: 'legacy' }), {});
  assert.equal(initialControl().delivered, 0);
  for (const change of [
    { mode: 'other' },
    { taskId: 'fixed' },
    { criteria: [] },
    { instruction: '' },
    { cadence: 'bad' },
    { minimumDeliverySeconds: 1 },
  ])
    assert.throws(() => policy({ ...loop, ...change }));
});
