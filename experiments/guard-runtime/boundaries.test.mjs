// Run with node --experimental-strip-types --test. Isolated Guard / Task integration, no model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { GuardRuntime } from '../../pi/lib/guard-runtime.ts';
import { store } from '../../pi/lib/task-store.ts';

function setup(t) {
  const root = mkdtempSync(join(tmpdir(), 'guard-boundary-'));
  const old = process.env.CSL_AGENT_KIT_HOME;
  process.env.CSL_AGENT_KIT_HOME = root;
  let engine, last;
  const open = () => new GuardRuntime(join(root, 'session'), 'main', root, {
    idle: () => true, changed() {}, error: assert.fail, send(...args) { last = args; },
  });
  t.after(() => {
    engine?.dispose();
    if (old === undefined) delete process.env.CSL_AGENT_KIT_HOME;
    else process.env.CSL_AGENT_KIT_HOME = old;
    rmSync(root, { recursive: true, force: true });
  });
  engine = open();
  const create = () => engine.manage('create', { mode: 'loop', name: 'Check', instructions: 'Inspect', schedule: { intervalSeconds: 10 }, runLimit: 2 });
  const change = (action, extra = {}) => engine.manage(action, { missionId: engine.active.missionId, revision: engine.active.revision, ...extra });
  const send = () => { engine.tick(); assert.ok(engine.receive(...last, true)); return last[0]; };
  create();
  const d = send();
  const task = (op, input, id = d.taskId) => store(root, op, 'task', id, input && op !== 'create' ? { expected: store(root, 'context', 'task', id).version, ...input } : input);
  return { get e() { return engine; }, reset() { engine.dispose(); engine = open(); }, create, change, send, d, task, root };
}
const plan = { steps: [], atomicReason: 'One local check' };
for (const [op, reason] of [['block','blocked'],['pause','paused'],['cancel','cancelled']]) {
  test(`C03 child ${op} preserves parent and independent branch`, t => {
    const { e, d, task, change, send } = setup(t);
    e.register(d, plan);
    task('create', { ...plan, parentId: d.taskId, title: 'Child', targets: [{ id: 'check', description: 'Inspect' }] }, 'child');
    task('pause', { reason: 'Prepare graph' });
    e.settled(d, false, false);
    assert.equal(e.active.issue.code, 'task_paused');
    task('revise', { reason: 'Use child', graph: { nodes: [{ id: 'b', taskId: 'child' }, { id: 'c', description: 'Independent', tracking: {mode:'none'} }], edges: [] } });
    task('start', {});
    change('resume');
    const next = send();
    task('start', {}, 'child');
    task(op, { reason: 'Input unavailable' }, 'child');
    assert.equal(e.gate(next), 'allow');
    task('node', {nodeId:'c',status:'in_progress'});
    task('node', {nodeId:'c',status:'completed',result:'Verified'});
    assert.equal(e.gate(next), 'report');
    e.settled(next, false, false);
    assert.equal(e.active.issue.code, `node_${reason}`);
    assert.equal(e.active.cancelledRuns, 0);
    assert.throws(() => change('resume'), /child/);
  });
}
for (const started of [false,true]) test(`R01 recover registration after ${started ? 'start' : 'create'}`, t => {
  const x = setup(t), {d, task, change, send, root} = x;
  store(root,'init');
  task('create',{...plan,title:'Check #1',scope:'Inspect',targets:[{id:'delivery',description:'Inspect'}],dispatch:{sessionId:d.sessionId,missionId:d.missionId,runId:d.runId}});
  if (started) task('start',{});
  x.reset();
  assert.equal(x.e.active.issue.code,'planning_interrupted');
  change('resume');
  const next = send();
  assert.equal(next.taskId,d.taskId);
  assert.equal(x.e.gate(next),'allow');
  assert.equal(task('context').version,2);
  assert.equal(store(root,'list','task').length,1);
});
test('E06 S02 late settlement cannot override a stop or a new mission', t => {
  const {e,d,task,change,create,send} = setup(t);
  e.register(d,plan);
  e.interrupt('User input');
  change('stop');
  e.settled(d,true,true);
  assert.equal(e.active.unresolved.attemptId,d.attemptId);
  change('reconcile',{taskId:d.taskId,runId:d.runId,attemptId:d.attemptId,taskVersion:task('context').version,evidence:'Verified local only'});
  create();
  const next=send(), before=structuredClone(e.active);
  e.settled(d,false,false);
  assert.equal(e.gate(d),'abort');
  assert.deepEqual(e.active,before);
  assert.equal(e.gate(next),'plan');
});
