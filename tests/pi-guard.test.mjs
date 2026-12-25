import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { EmbeddedGuard } from '../pi/lib/embedded-guard.ts';
import io from '../bin/guards/runtime.js';
import calendar from '../bin/guards/schedule.js';

function fixture(t) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'guard-')));
  const old = process.env.CSL_AGENT_KIT_HOME;
  process.env.CSL_AGENT_KIT_HOME = root;
  const file = join(root, 'session.jsonl');
  const target = io.hash(`${file}\nmain`);
  const sent = [];
  let idle = true;
  const engines = [];
  t.after(() => {
    engines.forEach(e => e.dispose());
    if (old === undefined) delete process.env.CSL_AGENT_KIT_HOME;
    else process.env.CSL_AGENT_KIT_HOME = old;
    rmSync(root, {recursive:true,force:true});
  });
  function open() {
    const engine = new EmbeddedGuard(file, 'main', root, {
      idle: () => idle, focus: () => undefined, changed() {}, error: assert.fail,
      send(g,a,text) { sent.push([g.guardId,a.attempt,text]); },
    });
    engines.push(engine);
    return engine;
  }
  const plan = {name:'Read', goal:'Read sample', tool:'read', match:{path:'sample'}, rounds:1, noProgressLimit:1};
  return {open, plan, target, sent, busy() {idle=false;}};
}

test('busy host defers delivery, duplicate messages and mismatched evidence cannot complete', t => {
  const f = fixture(t), e = f.open();
  const g = e.manage('create', undefined, f.plan);
  e.tick();
  assert.equal(f.sent.length, 1);
  assert.ok(e.receive(...f.sent[0], true));
  assert.equal(e.receive(...f.sent[0], true), false);
  e.note('Done', false);
  e.toolStart('c','read'); e.toolResult('c','read',{path:'other'},true); e.toolEnd('c','read',true);
  e.settled(false,false);
  assert.equal(g.status,'exhausted');
  f.busy(); e.manage('restart',g.guardId); e.tick();
  assert.equal(f.sent.length,1);
});

test('a crash after tool start holds all plans and preserves the original operation', t => {
  const f = fixture(t), e = f.open();
  const g = e.manage('create',undefined,f.plan);
  e.manage('create',undefined,{...f.plan,name:'Other',goal:'Other'});
  assert.throws(f.open,{code:'LOCKED'});
  e.tick(); e.receive(...f.sent[0],true); e.toolStart('c','write'); e.dispose();
  const recovered = f.open();
  assert.equal(recovered.get(g.guardId).status,'unknown');
  assert.throws(()=>recovered.manage('resume',g.guardId));
  assert.equal(recovered.get(g.guardId).history[0].attempt,f.sent[0][1]);
  assert.equal(f.sent.length,1);
});

test('legacy delivery blocks scheduling without changing old data', t => {
  const f = fixture(t), id = io.id();
  const config = join(io.location(f.target,id),'config.json');
  const inbox = join(io.location(f.target),'inbox.json');
  const unresolved = {schema:'csl-guard-inbox/v1',entries:[{state:'observed'}]};
  io.write(config,{guardId:id}); io.write(inbox,unresolved);
  const e = f.open();
  assert.deepEqual(e.legacy,[id]);
  assert.throws(()=>e.manage('create',undefined,f.plan),/legacy delivery/);
  assert.deepEqual(io.read(config),{guardId:id});
  assert.deepEqual(io.read(inbox),unresolved);
});

test('calendar preserves timezone and refuses ambiguous schedules', () => {
  assert.equal(calendar.next({cron:'0 9 * * 1-5',timeZone:'Asia/Shanghai'},Date.UTC(2026,0,2,2)),Date.UTC(2026,0,5,1));
  assert.throws(()=>calendar.normalize({intervalSeconds:1}));
  assert.throws(()=>calendar.normalize({intervalSeconds:30,cron:'* * * * *'}));
});
