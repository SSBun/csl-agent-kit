import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
let skip = false;
try { import.meta.resolve('@earendil-works/pi-coding-agent'); } catch { skip = 'Optional Pi SDK unavailable'; }
async function fixture(t) {
  const {SubagentRuntime} = await import('./fixtures/registered-runtime.mjs');
  const {fauxRegistry} = await import('../evals/faux-registry.mjs');
  const {fauxAssistantMessage: answer, fauxToolCall} = await import('@earendil-works/pi-ai');
  const cwd = fs.mkdtempSync(join(tmpdir(),'worker-'));
  const runs = new SubagentRuntime().main, provider = fauxRegistry();
  t.after(()=>{runs.shutdown();fs.rmSync(cwd,{recursive:true,force:true});});
  fs.writeFileSync(join(cwd,'sample'),'old');
  const ctx = {cwd,tools:[{name:'read'}],sessionManager:{getSessionId:()=> 'parent'},model:provider.getModel(),modelRegistry:provider,
    async executeTool(name,args){assert.equal(name,'read');return {result:{content:[{type:'text',text:fs.readFileSync(args.path,'utf8')}]}};}};
  const tool=(name,args)=>answer([fauxToolCall(name,args)],{stopReason:'toolUse'});
  const spawn=permissions=>runs.spawn(ctx,'off',{task:'draft',role:'worker',input:{permissions},timeoutMs:4000});
  return {runs,ctx,provider,answer,tool,spawn};
}

test('Worker session isolates edits, restores frozen candidates and revokes active drafts', {skip}, async ()=>{
  const {workerPilot} = await import('./fixtures/worker-session.mjs');
  await workerPilot();
});

test('worker edit approval, scope and cumulative budget', {skip}, async t=>{
  const {runs,ctx,provider,answer,tool,spawn}=await fixture(t);
  const edit=tool('edit',{file:'sample',revision:0,oldText:'old',newText:'new'});
  let prompt;
  provider.setResponses([context=>{prompt=JSON.stringify(context.messages);return edit;},tool('request_write_access',{file:'sample',reason:'needed'}),edit,
    tool('write',{file:'extra',content:'x'}),answer('done')]);
  const {runId}=await spawn({read:['sample'],create:['extra'],maxBytes:6});
  const q=await runs.wait(runId);
  assert.equal(q.request.kind,'edit');assert.equal(runs.draft(runId).files.length,0);
  await runs.reply(ctx,runId,{requestId:q.request.requestId,decision:'approve'});
  const final=await runs.wait(runId);
  assert.equal(final.status,'completed');
  assert.ok(prompt.includes('candidateId') && prompt.includes(final.changeSet.id));
  const {files}=runs.draft(runId);assert.equal(files.length,1);assert.equal(files[0].proposed.content,'new');
  assert.equal(fs.readFileSync(join(ctx.cwd,'sample'),'utf8'),'old');
});

test('frozen change sets survive restart without grants and reject stale revisions', {skip}, async t=>{
  const {ctx,provider,answer,tool}=await fixture(t);
  const {SubagentRuntime}=await import('./fixtures/registered-runtime.mjs');
  let data;
  const open=()=>new SubagentRuntime(undefined,undefined,{check(){},load:()=>structuredClone(data),save(d){data=structuredClone(d)}}).main;
  const a=open();
  for(const value of ['first','second']){
    provider.setResponses([tool('edit',{file:'sample',revision:0,oldText:'old',newText:value}),answer('done')]);
    const run=await a.spawn(ctx,'off',{task:'edit',role:'worker',input:{permissions:{edit:['sample']}}});
    assert.ok((await a.wait(run.runId)).changeSet);
  }
  a.shutdown();const b=open();assert.equal(b.sessions().length,0);
  const [old,next]=b.changes();const copy=b.changes(old);copy.files.length=0;
  assert.equal(b.changes(old).files.length,1);
  b.updateChanges('reject',old);const [newer]=b.updateChanges('revise',old,next);
  assert.equal(newer.revision,2);assert.throws(()=>b.changes(old));
  assert.equal(b.changes(newer).files[0].proposed.content,'second');
  b.updateChanges('discard',newer);b.shutdown();assert.deepEqual(open().changes(),[]);
});

test('two active Workers announce overlapping intents until cancellation', {skip}, async t=>{
  const {runs,provider,tool,spawn}=await fixture(t);
  provider.setResponses([1,2].map(()=>tool('ask_parent',{message:'which area?'})));
  const pair=await Promise.all([spawn({edit:['sample']}),spawn({edit:['sample']})]);
  await Promise.all(pair.map(r=>runs.wait(r.runId)));
  assert.equal(runs.list()[0].writeIntents[0].overlap,true);
  for(const run of pair){runs.cancel(run.runId);await runs.wait(run.runId);}
  assert.deepEqual(runs.coordination().intents,[]);
});

test('candidate review has fresh tools and rechecks the bound revision at retrieval', {skip}, async t=>{
  const {runs,ctx,provider,tool,answer,spawn}=await fixture(t);
  const prev=process.env.CSL_AGENT_KIT_HOME;process.env.CSL_AGENT_KIT_HOME=ctx.cwd;
  t.after(()=>{if(prev===undefined)delete process.env.CSL_AGENT_KIT_HOME;else process.env.CSL_AGENT_KIT_HOME=prev;});
  ctx.modelRegistry.getAvailable=()=>[ctx.model];
  provider.setResponses([tool('edit',{file:'sample',revision:0,oldText:'old',newText:'new'}),answer('private-worker-message')]);
  const worker=await spawn({edit:['sample']});const {changeSet}=await runs.wait(worker.runId);
  const {id,revision,digest}=changeSet;
  const candidate={mode:'candidate',ref:{id,revision,digest}};
  let seen;
  provider.setResponses([c=>{seen=JSON.stringify(c.messages);return tool('read',{file:'sample'});},answer('inspected')]);
  const reviewer=await runs.spawn(ctx,'off',{task:'check edit',role:'reviewer',input:candidate});
  const result=await runs.wait(reviewer.runId);assert.equal(result.status,'completed');assert.match(result.output,/inspected/);
  assert.equal(reviewer.agentId,undefined);assert.doesNotMatch(seen,/private-worker-message|request_write_access/);
  runs.updateChanges('reject',candidate.ref);
  assert.equal((await runs.wait(reviewer.runId)).status,'failed');
});

test('denial and revocation grant no draft access', {skip}, async t=>{
  const {runs,ctx,provider,answer,tool,spawn}=await fixture(t);
  for(const revoke of [false,true]){
    provider.setResponses([tool('request_write_access',{file:'sample',reason:'needed'}),tool('edit',{file:'sample',revision:0,oldText:'old',newText:'new'}),answer('done')]);
    const {runId}=await spawn({read:['sample']});const q=await runs.wait(runId);
    if(revoke)runs.revoke(runId);else await runs.reply(ctx,runId,{requestId:q.request.requestId,decision:'deny'});
    assert.equal((await runs.wait(runId)).status,revoke?'cancelled':'completed');
    assert.equal(runs.draft(runId)?.files.length??0,0);
    await assert.rejects(runs.reply(ctx,runId,{requestId:q.request.requestId,decision:'approve'}));
  }
});
