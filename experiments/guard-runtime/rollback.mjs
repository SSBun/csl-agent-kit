// Local migration rehearsal. No previous daemon or user configuration is loaded.
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { EmbeddedGuard } from '../../pi/lib/embedded-guard.ts';
import io from '../../bin/guards/runtime.js';
const rev = '32f69afb7d3f5750b84f63f416f9c867f034e9e2';
const stage = process.argv[2];
const root = stage ? process.env.GUARD_RECOVERY_FIXTURE : fs.realpathSync(fs.mkdtempSync(join(tmpdir(),'guard-rollback-')));
process.env.CSL_AGENT_KIT_HOME = root;
const file=join(root,'main.jsonl'), target=io.hash(`${file}\nmain`), dir=io.location(target);
const lock=join(dir,'owner.lock'), ledger=join(dir,'inbox.json');
const plan={name:'sample',goal:'read sample',tool:'read',rounds:1};
const open=()=>new EmbeddedGuard(file,'main',root,{idle:()=>false,changed(){},send:assert.fail,error:assert.fail,focus:()=>undefined});
const digest=path=>createHash('sha256').update(fs.readFileSync(path)).digest('hex');
if (stage === 'owner') {
  open().manage('create',undefined,plan);
  process.kill(process.pid,'SIGKILL');
} else if (stage === 'reaper') {
  const link=fs.linkSync;
  fs.linkSync=(src,dst)=>{
    link(src,dst);
    if (dst===`${lock}.reaper`) process.kill(process.pid,'SIGKILL');
  };
  open(); throw new Error('Recovery fault did not fire');
} else if (!stage) try {
  execFileSync('tar',['-xf','-','-C',root],{input:execFileSync('git',['archive',rev,'bin/guards','package.json'])});
  const old=createRequire(import.meta.url)(join(root,'bin/guards/runtime.js'));
  const id=old.id(), config=join(old.location(target,id),'config.json');
  old.write(config,{guardId:id,goal:'legacy'});
  const before=digest(config);
  for(const state of ['claimed','observed','unknown','unexpected']) {
    const inbox={schema:'csl-guard-inbox/v1',entries:[{state}]};
    old.write(ledger,inbox);
    const g=open(); assert.deepEqual(g.legacy,[id]);
    assert.throws(()=>g.manage('create',undefined,plan),/legacy delivery/);
    assert.deepEqual(old.read(ledger),inbox); g.dispose(); console.log(state,'held');
  }
  old.write(ledger,{schema:'csl-guard-inbox/v1',entries:['proposed','discarded','settled','acknowledged'].map(state=>({state}))});
  const owner={...old.processIdentity(),instanceId:old.id()};
  const release=old.acquire(lock,owner);
  const conflict=open(); assert.throws(()=>conflict.manage('create',undefined,plan),{code:'LOCKED'}); conflict.dispose(); release();
  for(const phase of ['owner','reaper']) {
    const result=spawnSync(process.execPath,['--experimental-strip-types',fileURLToPath(import.meta.url),phase],{env:{...process.env,GUARD_RECOVERY_FIXTURE:root},timeout:15000});
    assert.equal(result.signal,'SIGKILL',result.stderr.toString());
    console.log(phase,result.signal);
  }
  assert.ok(fs.existsSync(`${lock}.reaper`));
  const recovered=open(); assert.equal(recovered.list()[0].status,'waiting');
  assert.equal(fs.existsSync(`${lock}.reaper`),false);
  assert.throws(()=>old.acquire(lock,owner),{code:'LOCKED'});
  recovered.manage('stop',recovered.list()[0].guardId); recovered.dispose();
  const back=old.acquire(lock,owner);
  assert.deepEqual(old.list(target),[{guardId:id,goal:'legacy'}]);
  assert.equal(before,digest(config)); back();
  console.log('Waiting restored; mutual exclusion OK. Legacy reader and lock restored',rev,'before',before,'after',digest(config));
} finally {fs.rmSync(root,{recursive:true,force:true});}
