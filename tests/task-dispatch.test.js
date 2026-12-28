"use strict";
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { store } = require('../bin/tasks/store.js');
const { createProgressWriter } = require('../bin/tasks/progress.js');
const base = { title: 'Dispatch', targets: [{ id: 'done', description: 'Inspect the records' }] };
const atomic = { steps: [], atomicReason: 'Inspect one item' };
const local = tracking => ({ id: 'scan', description: 'Scan records', tracking });
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dispatch-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const { root } = store(dir, 'init');
  const task = (op, input, key = 'demo') => store(dir, op, 'task', key, input);
  const node = (status, expected) => task('node', { expected, nodeId: 'scan', status, ...(status === 'completed' && { result: 'Verified' }) });
  return { dir, root, task, node };
}
test('reject old storage without modifying the marker or accepting a partial root', t => {
  const { dir, root } = fixture(t);
  const marker = path.join(root, 'format.json');
  const old = '{"schema":"task-storage/v2"}';
  fs.writeFileSync(marker, old);
  assert.throws(() => store(dir, 'init'), /v3/);
  assert.equal(fs.readFileSync(marker, 'utf8'), old);
  fs.unlinkSync(marker);
  assert.throws(() => store(dir, 'init'), /nonempty/);
});
test('reject incomplete plans on create and revise without publishing records', t => {
  const { dir, task } = fixture(t);
  const invalid = [{}, { steps: [] }, { steps: [], atomicReason: ' ' }, { steps: [local()] },
    { steps: [local({ mode: 'none', total: 3 })] }, { graph: { nodes: [local()], edges: [] } },
    { ...atomic, steps: [local({ mode: 'none' })] }, { ...atomic, graph: { nodes: [], edges: [] } }];
  for (const plan of invalid) assert.throws(() => task('create', { ...base, ...plan }));
  assert.deepEqual(store(dir, 'list', 'task'), []);
  task('create', { ...base, ...atomic });
  for (const plan of invalid) assert.throws(() => task('revise', { expected: 1, ...plan }));
  assert.equal(task('context').version, 1);
  task('revise', { expected: 1, steps: [local({ mode: 'none' })] });
  assert.equal(task('context').atomicReason, undefined);
  assert.equal(task('record').revisions[0].atomicReason, atomic.atomicReason);
});
test('reserved child cannot run until the parent graph is registered and active', t => {
  const { task } = fixture(t);
  task('create', { ...base, ...atomic, parentId: 'parent' });
  const start = () => task('start', { expected: 1 });
  assert.throws(start, /Parent/);
  const graph = { nodes: [{ id: 'child', taskId: 'demo' }], edges: [] };
  assert.throws(() => task('create', { ...base, graph }, 'other'), /reserved/);
  task('create', { ...base, graph }, 'parent');
  assert.throws(start, /Parent/);
  task('start', { expected: 1 }, 'parent');
  assert.equal(start().status, 'in_progress');
});
for (const mode of ['none', 'count', 'milestone', 'open']) test(`completion requires current ${mode} evidence`, t => {
  const { dir, task, node } = fixture(t);
  const tracking = { mode };
  if (mode === 'count') tracking.unit = 'records';
  if (mode === 'milestone') tracking.milestones = ['one','two'].map(id => ({ id, description: id }));
  task('create', { ...base, steps: [local(tracking)] });
  task('start', { expected: 1 });
  node('in_progress', 2);
  const writer = () => createProgressWriter(dir, 'demo', 'scan');
  if (mode === 'none') assert.throws(writer);
  if (mode === 'count') {
    assert.throws(() => task('progress', { nodeId: 'scan', completed: 1 }));
    assert.throws(() => writer()({ completed: 0, total: 0 }));
    writer()({ completed: 0, total: 0, evidence: { observed: 'Empty directory' } });
  }
  if (mode === 'milestone') {
    writer()({ milestoneIds: ['one'] });
    assert.throws(() => node('completed', 3), /Finish tracked/);
    writer()({ milestoneIds: ['one','two'] });
  }
  node('completed', 3);
  assert.equal(task('context').progress.completed, 1);
  assert.throws(() => task('complete', { expected: 4 }), /target evidence/);
});
test('restart fences a previously complete attempt and stale writers', t => {
  const { dir, task, node } = fixture(t);
  task('create', { ...base, steps: [local({mode:'count',unit:'positions',total:100})] });
  task('start', { expected: 1 });
  node('in_progress', 2);
  const prior = createProgressWriter(dir, 'demo', 'scan');
  prior({ completed: 100 });
  task('pause', { expected: 3, reason: 'Check results' });
  task('start', { expected: 4 });
  node('in_progress', 5);
  assert.throws(() => prior({completed:100}), /Stale/);
  assert.throws(() => node('completed', 6), /Finish tracked/);
  createProgressWriter(dir, 'demo', 'scan')({completed:100});
  node('completed', 6);
  assert.equal(task('context').nodes[0].progress.completed, 100);
});
