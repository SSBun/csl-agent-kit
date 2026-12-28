import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { visibleWidth, setCapabilities, resetCapabilitiesCache } from '@earendil-works/pi-tui';
import session from '../pi/extensions/csl-task-session.ts';
import overlay from '../pi/extensions/csl-task-overlay.ts';
import { store } from '../pi/lib/task-store.ts';
import { PANEL_SECTION_EVENT, PANEL_READY_EVENT } from '../pi/lib/panel.ts';
import { AGENT_PANEL_EVENT } from '../pi/lib/workspace-preview.ts';
import { taskStatus } from '../pi/lib/task-status.ts';

const entry = taskId => ({ type: 'custom', customType: 'csl-task-focus', data: { taskId } });
function fixture(t, mode = 'tui', display = 'on') {
  const cwd = mkdtempSync(join(tmpdir(), 'csl task panel-'));
  const call = (...args) => store(cwd, ...args);
  const { root } = call('init');
  const handlers = new Map(), commands = new Map(), tools = new Map(), entries = [], sections = [], messages = [];
  const ctx = { cwd, hasUI: mode !== 'print', mode, sessionManager: { getBranch: () => entries, getSessionId: () => 'session' }, ui: { notify: message => messages.push(message) } };
  const listeners = new Map();
  const api = {
    events: { on(name, handler) { listeners.set(name, handler); return () => listeners.delete(name); }, emit(name, data) {
      listeners.get(name)?.(data);
      if (name === PANEL_SECTION_EVENT && display === 'broken') throw Error('Panel unavailable');
      if (name === PANEL_SECTION_EVENT && data.id === 'tasks' && display !== 'hidden') sections.push(data.content);
    } },
    on(name, handler) {
      if (!handlers.has(name)) handlers.set(name, []);
      handlers.get(name).push(handler);
    },
    registerTool: tool => tools.set(tool.name, tool),
    registerCommand: (key, command) => commands.set(key, command),
    appendEntry: (customType, data) => entries.push({ type: 'custom', customType, data }),
  };
  if (display !== 'absent') overlay(api);
  session(api);
  const fire = (name, event = {}) => {
    const results = handlers.get(name).map(handler => handler(event, ctx));
    return name === 'before_agent_start' ? results.find(Boolean) : Promise.all(results);
  };
  const focus = (args = {}) => tools.get('task_focus').execute('id', args, undefined, undefined, ctx);
  const command = (name, args) => commands.get(name).handler(args, ctx);
  const region = () => sections.at(-1)({}, { bold: s => s, fg: (_, s) => s });
  const create = (id, extra = {}) => call('create', 'task', id, { title: `Task ${id}`, scope: 'panel', targets: [{ id: 'one', description: 'Inspect' }], ...(extra.steps ? {} : { steps: [], atomicReason: "Inspect one item" }), ...extra });
  t.after(async () => { await fire('session_shutdown'); resetCapabilitiesCache(); rmSync(cwd, { recursive: true, force: true }); });
  return { cwd, root, call, create, entries, sections, messages, fire, focus, command, region, ctx, events: api.events };
}

test('task heading follows live session and linked worker activity without changing task progress', async t => {
  const f = fixture(t);
  let idle = true;
  f.ctx.isIdle = () => idle;
  f.create('sample');
  f.call('start', 'task', 'sample', { expected: 1 });
  await f.fire('session_start');
  await f.focus({ taskId: 'sample' });
  const draw = (show = false) => {
    const r = f.region();
    const theme = { bold: s => `BOLD ${s}`, fg: (_, s) => s };
    return taskStatus(r.summary, 100, theme, show, s => s, 'SPIN', r.runtime).lines;
  };
  assert.equal(draw().length, 1);
  assert.match(draw(true)[0], /○ T1.*idle.*Atomic/);
  idle = false;
  await f.fire('agent_start');
  assert.ok(draw().length > 1);
  assert.match(draw()[0], /BOLD SPIN T1/);
  idle = true;
  f.events.emit(PANEL_READY_EVENT);
  assert.equal(f.region().animating, false);
  assert.match(draw()[0], /^○ T1.*Atomic/);
  const workers = agents => f.events.emit(AGENT_PANEL_EVENT, {session: 'session', agents});
  workers([{id:'a',taskId:'sample',status:'running'}]);
  assert.ok(f.region().animating);
  assert.match(draw()[0], /SPIN/);
  workers([{id:'a',taskId:'sample',status:'needs reply'}]);
  assert.equal(draw().length, 1);
  assert.match(draw()[0], /^\? T1/);
  workers([]);
  idle = false;
  await f.fire('agent_start');
  await f.fire('agent_end');
  assert.equal(draw().length, 1);
  assert.equal(f.call('context', 'task', 'sample').version, 2);
});

test('task presentation has no execution hooks and session imports no display modules', () => {
  const source = name => readFileSync(new URL(`../pi/${name}.ts`, import.meta.url), 'utf8');
  for (const name of ['extensions/csl-task-overlay', 'lib/task-renderer', 'lib/task-interaction', 'lib/task-projection']) {
    assert.doesNotMatch(source(name), /before_agent_start|registerTool|appendEntry|sendUserMessage|sendMessage|task-store|bin\/tasks|csl-task-session/, name);
  }
  for (const name of ['extensions/csl-task-session', 'lib/task-references', 'lib/task-focus']) {
    assert.doesNotMatch(source(name), /task-(overlay|projection|interaction|renderer)|pi-tui|hasUI|PANEL_|current-plan|authorize resumption/, name);
  }
});

test('session semantics survive optional and faulty presentation', async t => {
  for (const [mode, display] of [['tui', 'on'], ['tui', 'hidden'], ['tui', 'absent'], ['print', 'on'], ['tui', 'broken']]) {
    const f = fixture(t, mode, display);
    f.create('sample', { steps: [{ id: 'step', description: 'Inspect', tracking: { mode: 'none' } }] });
    f.call('start', 'task', 'sample', { expected: 1 });
    await f.fire('session_start');
    await f.focus({ taskId: 'sample' });
    const prompt = text => f.fire('before_agent_start', { messageType: 'user', prompt: text });
    assert.equal(prompt('我现在明确授权你继续进行任务'), undefined);
    assert.equal(prompt('T1').message.content, 'T1: task sample (in_progress)');
    if (display === 'on' && mode === 'tui') {
      assert.match(f.region().render(100)[1], /○ T1/);
      assert.deepEqual(f.sections.at(-1)({}, { fg() { throw Error('theme'); } }).render(100), []);
    }
    f.call('pause', 'task', 'sample', { expected: 2, reason: 'Requested' });
    await f.fire('session_tree');
    const paused = f.call('record', 'task', 'sample');
    assert.equal(prompt('continue T1').message.content, 'T1: task sample (paused)');
    assert.equal((await f.focus({ taskNumber: 1 })).details.taskId, 'sample');
    assert.deepEqual(f.call('record', 'task', 'sample'), paused);
    f.call('start', 'task', 'sample', { expected: 3 });
    assert.equal(prompt('task #1').message.content, 'T1: task sample (in_progress)');
    assert.deepEqual(f.entries, [entry('sample')]);
  }
});

test('focus reads structured records, restores the same identity and ignores legacy indexes', async t => {
  const f = fixture(t);
  mkdirSync(join(f.cwd, 'tasks'));
  writeFileSync(join(f.cwd, 'tasks/tasks.md'), '- [Legacy](tasks/legacy.md) — Pending');
  f.create('sample');
  f.call('start', 'task', 'sample', { expected: 1 });
  await f.fire('session_start');
  assert.match(f.region().render(100)[0], /Project Tasks/);
  assert.equal((await f.focus({ taskId: 'sample' })).details.storageSchema, 'task-storage/v3');
  await f.fire('session_tree');
  assert.match(f.region().summary.progress, /Atomic/);
  assert.deepEqual(f.region().summary.plan.map(row => row.state), ['active']);
  assert.equal(f.region().summary.id, 'sample');
  await assert.rejects(f.focus({ taskId: 'legacy' }), /Unknown task/);
});

test('a damaged record does not escape refresh and the panel recovers after repair', async t => {
  const f = fixture(t);
  f.create('demo');
  f.entries.push(entry('demo'));
  await f.fire('session_start');
  const file = join(f.root, 'tasks/demo/task.json');
  const before = readFileSync(file);
  writeFileSync(file, '{broken');
  await f.fire('session_tree');
  assert.match(f.sections.at(-1)[0], /⚠/);
  assert.doesNotMatch(f.sections.at(-1)[0], /[\x00-\x1f]/);
  writeFileSync(file, before);
  await f.fire('session_tree');
  assert.match(f.region().render(120).join('\n'), /Task demo/);
});

test('active proposal comes first, numbers remain stable and rendering is bounded', async t => {
  const f = fixture(t);
  for (let i = 0; i < 7; i++) f.call('create', 'proposal', `p-${i}`, { title: `主题 ${i}` });
  f.create('demo', { proposalId: 'p-0' });
  f.call('start', 'task', 'demo', { expected: 1 });
  await f.fire('session_start');
  await f.focus({ taskId: 'demo' });
  const view = f.region();
  assert.equal(view.proposals[0].id, 'p-0');
  assert.equal(new Set(view.proposals.map(p => p.label)).size, 7);
  assert.equal(view.summary.topicKey, 'p-0');
  assert.match(view.summary.topic, /P1 主题 0/);
  for (const width of [0, 1, 2, 3, 8, 20, 40, 80, 120]) assert.ok(view.render(width).every(s => visibleWidth(s) <= width), `overflow at ${width}`);
  const prompt = f.fire('before_agent_start', { messageType: 'user', prompt: 'T1 and P1' });
  assert.match(prompt.message.content, /P1: proposal p-0/);
  assert.match(prompt.message.content, /T1: task demo/);
});

test('navigation stays compact, does not expose recovery details or follow legacy symlinks', async t => {
  const f = fixture(t);
  mkdirSync(join(f.cwd, 'tasks/tasks'), { recursive: true });
  writeFileSync(join(f.cwd, 'outside.md'), 'Private outside hint');
  symlinkSync(join(f.cwd, 'outside.md'), join(f.cwd, 'tasks/tasks/linked.md'));
  for (const id of ['blocked', 'cancelled']) {
    f.create(id);
    f.call('start', 'task', id, { expected: 1 });
    f.call(id === 'blocked' ? 'block' : 'cancel', 'task', id, { expected: 2, reason: 'Private recovery details' });
  }
  const before = f.call('record', 'task', 'blocked');
  await f.fire('session_start');
  for (const taskId of ['blocked', 'cancelled']) await f.focus({ taskId });
  await assert.rejects(f.focus({ taskId: 'linked' }), /Unknown task/);
  const text = f.region().render(200).join('\n');
  assert.match(text, /! T1 Task blocked/);
  assert.match(text, /× T2 Task cancelled/);
  assert.doesNotMatch(text, /Private|\x1b/);
  assert.deepEqual(f.call('record', 'task', 'blocked'), before);
});

test('proposal-only workspaces render without requiring tasks or hyperlinks', async t => {
  const f = fixture(t);
  f.call('create', 'proposal', 'only', { title: 'Only proposal' });
  await f.fire('session_start');
  assert.deepEqual(f.region().render(80), []);
  assert.equal(f.region().proposals[0].title, 'P1 Only proposal');
});

test('timer refreshes session data and clears on restart and shutdown', async t => {
  const timers = [];
  t.mock.method(globalThis, 'setInterval', (callback, delay) => {
    const timer = { callback, delay, unref() { this.unreferenced = true; } };
    timers.push(timer);
    return timer;
  });
  t.mock.method(globalThis, 'clearInterval', timer => { if (timer) timer.cleared = true; });
  const f = fixture(t);
  f.create('demo');
  f.entries.push(entry('demo'));
  await f.fire('session_start');
  assert.equal(timers[0].delay, 5000);
  assert.ok(timers[0].unreferenced);
  assert.equal(f.region().summary, undefined);
  f.call('start', 'task', 'demo', { expected: 1 });
  timers[0].callback();
  assert.equal(f.region().summary.id, 'demo');
  await f.fire('session_start');
  assert.ok(timers[0].cleared);
  await f.fire('session_shutdown');
  assert.ok(timers[1].cleared);
  assert.equal(f.sections.at(-1), undefined);
});

test('RPC sections are serializable and headless sessions stay inert', async t => {
  const rpc = fixture(t, 'rpc');
  rpc.create('demo');
  await rpc.fire('session_start');
  const rows = rpc.sections.at(-1);
  assert.deepEqual(JSON.parse(JSON.stringify(rows)), rows);
  assert.match(rows.at(-1), /⏳ Task demo/);
  assert.doesNotMatch(rows.join(''), /\x1b/);
  const headless = fixture(t, 'print');
  headless.create('demo');
  await headless.fire('session_start');
  assert.equal(headless.sections.length, 0);
});

test('plain session labels have bounded click targets and no link escapes', async t => {
  setCapabilities({ images: null, trueColor: true, hyperlinks: false });
  const f = fixture(t);
  f.create('demo');
  f.entries.push(entry('demo'));
  await f.fire('session_start');
  const view = f.region();
  const row = view.render(80)[1];
  assert.match(row, /⏳ T1 Task demo/);
  assert.doesNotMatch(row, /\x1b/);
  assert.equal(view.taskAt(0, 1), 'demo');
  assert.equal(view.taskAt(visibleWidth(row), 1), undefined);
  view.invalidate();
  assert.equal(view.taskAt(0, 1), undefined);
});

test('completed task retains focus until changed or cleared and lookup never changes focus', async t => {
  const f = fixture(t);
  f.create('demo'); f.create('other');
  await f.fire('session_start');
  await f.focus({ taskId: 'demo' });
  assert.deepEqual(f.entries.at(-1), entry('demo'));
  let expected = 1;
  for (const [op, data] of [['start', {}], ['result', { targetId: 'one', evidence: 'Checked' }], ['assess', { required: false, reason: 'Observation', files: [] }], ['complete', {}]]) {
    f.call(op, 'task', 'demo', { expected: expected++, ...data });
    await f.fire('session_tree');
    if (op !== 'complete') {
      const { progress, plan } = f.region().summary;
      assert.ok(progress.endsWith('Atomic'));
      assert.equal(plan.length, 1);
      assert.equal(plan[0].state, op === 'start' ? 'active' : 'done');
    } else assert.equal(f.region().summary, undefined);
  }
  await f.fire('session_tree');
  assert.equal((await f.focus()).details.taskId, 'demo');
  assert.match(f.region().render(100)[1], /✅ T1 Task demo/);
  await f.command('task-focus', 'other');
  assert.equal((await f.focus({ taskNumber: 1 })).details.taskId, 'demo');
  assert.equal((await f.focus()).details.taskId, 'other');
  await f.command('task-focus', 'clear');
  assert.deepEqual(f.entries.at(-1), entry(null));
  assert.equal((await f.focus()).details.taskId, null);
  await assert.rejects(f.focus({ taskId: 'missing' }), /Unknown task/);
});

test('branch changes rebuild numbering and ignore stale or cleared focus', async t => {
  const f = fixture(t);
  for (const id of ['a', 'b', 'c', 'd']) f.create(id);
  f.entries.push(...['a', 'b', 'c', 'd', 'b'].map(entry));
  await f.fire('session_start');
  const lines = f.region().render(100);
  assert.equal(lines.length, 5);
  assert.match(lines[1], /T2 Task b/);
  assert.equal((await f.focus({ taskNumber: 1 })).details.taskId, 'a');
  for (const id of ['b', 'missing', null]) {
    f.entries.splice(0, f.entries.length, entry(id));
    await f.fire('session_tree');
    assert.equal((await f.focus()).details.taskId, id === 'b' ? 'b' : null);
    if (id === 'b') assert.equal((await f.focus({ taskNumber: 1 })).details.taskId, 'b');
    else assert.match(f.region().render(100)[0], /Project Tasks/);
    await assert.rejects(f.focus({ taskNumber: 2 }), /Unknown session task/);
  }
});
