// Run from the repository root with Node 22+ and --experimental-strip-types.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createProgressWriter } from '../bin/tasks/progress.js';
import { workflowData, overviewText } from '../pi/lib/task-workflow.ts';
import { load, summary, taskPages } from '../pi/lib/current-plan.ts';

const workspace = mkdtempSync(join(tmpdir(), 'task-progress-'));
const cli = resolve('bin/csl-agent-kit.js');
function call(op, body) {
  const args = [cli, 'tasks', '--workspace', workspace, op];
  if (op !== 'init') args.push('task', 'batch');
  if (body) args.push('-');
  return JSON.parse(execFileSync(process.execPath, args, { input: JSON.stringify(body), encoding: 'utf8', stdio: 'pipe' }));
}
try {
  const dir = join(call('init').root, 'tasks', 'batch');
  const snapshot = () => readFileSync(join(dir, 'task.json'), 'utf8');
  const steps = [
    { id: 'run', description: 'Verify records', tracking: { mode: 'count', unit: 'records', total: 100 } },
    { id: 'checks', description: 'Validate', tracking: { mode: 'milestone', milestones: [{ id: 'one', description: 'Check' }] } },
    { id: 'inspect', description: 'Investigate', tracking: { mode: 'open' } },
  ];
  call('create', { title: 'Batch', scope: 'Local', targets: [{ id: 'done', description: 'Verified' }], steps });
  call('start', { expected: 1 });
  const transition = (expected, nodeId, status) => call('node', { expected, nodeId, status, result: status === 'completed' ? 'Verified' : undefined });
  transition(2, 'run', 'in_progress');
  const initial = snapshot();
  const report = createProgressWriter(workspace, 'batch', 'run');
  const first = report({ completed: 1 });
  assert.deepEqual(report({ completed: 1 }), first);
  assert.throws(() => report({ completed: 101 }), /exceeds total/);
  assert.throws(() => report({ completed: 0 }), /Correct/);
  report({ completed: 0, correction: { seq: first.seq, reason: 'Duplicate' }, evidence: { observed: 'Duplicate found' } });
  for (let i = 1; i <= 37; i++) report({ completed: i, summary: '已验证'.repeat(80), resume: `Next ${i+1}` });
  assert.equal(snapshot(), initial);
  assert.equal(existsSync(join(dir, 'checkpoints')), false);
  const task = load(workspace, 'batch');
  assert.equal(task.nodes[0].progress.completed, 37);
  assert.equal(summary(task).plan[0].quantity, '37/100 records');
  const page = taskPages([task], () => call('record'), workspace)[0];
  const history = page.sections().find(s => s.name === 'History').progressPage();
  assert.match(history.body, /Next 38/);
  assert.doesNotMatch(history.body, /undefined/);
  assert.equal(call('progress-history', { before: history.nextBefore, limit: 1 }).progress[0].completed, 27);
  assert.throws(() => transition(3, 'run', 'completed'), /Finish tracked/);
  report({ completed: 100 });
  assert.equal(call('context').progress.completed, 0);
  transition(3, 'run', 'completed');
  assert.throws(() => report({ completed: 100 }), /active tracked/);
  transition(4, 'checks', 'in_progress');
  assert.equal(createProgressWriter(workspace, 'batch', 'checks')({ milestoneIds: ['one'] }).completed, 1);
  transition(5, 'checks', 'completed');
  transition(6, 'inspect', 'in_progress');
  createProgressWriter(workspace, 'batch', 'inspect')({ summary: 'Verified finding' });
  assert.equal(call('context').nodes[2].progress.summary, 'Verified finding');
  const events = call('history');
  assert.ok(events.every((e,i) => e.seq === i+1));
  call('pause', { expected: 7, reason: 'Change plan' });
  call('revise', { expected: 8, steps });
  call('start', { expected: 9 });
  transition(10, 'run', 'in_progress');
  assert.equal(call('context').nodes[0].progress, undefined);
  assert.throws(() => report({ completed: 88 }), /Stale progress/);
  call('pause', { expected: 11, reason: 'Parallel work' });
  const nodes = ['a','b'].map(id => ({ ...steps[0], id }));
  call('revise', { expected: 12, graph: { nodes, edges: [] } });
  call('start', { expected: 13 });
  transition(14, 'a', 'in_progress');
  transition(15, 'b', 'in_progress');
  const writer = createProgressWriter(workspace, 'batch', 'a');
  createProgressWriter(workspace, 'batch', 'b')({ completed: 1, summary: 'Older result' });
  writer({ completed: 2, summary: 'Newest result' });
  call('pause', { expected: 16, reason: 'Inspect' });
  const overview = workflowData(call('record'));
  assert.deepEqual(overview.rows.find(r => r.id === 'summary').details, ['Newest result']);
  assert.match(overviewText(overview), /Latest progress\s+Newest result/);
  call('reset', { expected: 17, reason: 'Restart' });
  call('start', { expected: 18 });
  transition(19, 'a', 'in_progress');
  assert.equal(call('context').nodes[0].progress, undefined);
  assert.throws(() => writer({ completed: 5 }), /Stale progress/);
  let version = 20;
  for (const operation of ['pause', 'block']) {
    const old = createProgressWriter(workspace, 'batch', 'a');
    old({ completed: 3 });
    call(operation, { expected: version++, reason: 'Hold' });
    call('start', { expected: version++ });
    transition(version++, 'a', 'in_progress');
    assert.equal(call('context').nodes[0].progress, undefined);
    assert.throws(() => old({ completed: 5 }), /Stale progress/);
  }
  transition(version++, 'b', 'in_progress');
  const parallel = createProgressWriter(workspace, 'batch', 'b');
  for (const status of ['paused', 'blocked']) {
    const old = createProgressWriter(workspace, 'batch', 'a');
    call('node', { expected: version++, nodeId: 'a', status, reason: 'Hold' });
    call('node', { expected: version++, nodeId: 'a', status: 'pending', reason: 'Released' });
    transition(version++, 'a', 'in_progress');
    assert.throws(() => old({ completed: 5 }), /Stale progress/);
    assert.equal(parallel({ completed: version }).completed, version);
  }
  assert.equal(createProgressWriter(workspace, 'batch', 'a')({ completed: 4 }).completed, 4);
  console.log('PASS CLI, writer, Pi plan/history, recovery fences, all modes, sequence', call('history').length);
} finally { rmSync(workspace, { recursive: true, force: true }); }
