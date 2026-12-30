import assert from 'node:assert/strict';
import fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {SubagentRuntime} from './registered-runtime.mjs';
import {AgentSession, ModelRuntime, ModelRegistry} from '@earendil-works/pi-coding-agent';
import {fauxProvider, fauxToolCall, fauxAssistantMessage} from '@earendil-works/pi-ai';

export async function workerPilot() {
  const home = process.env.CSL_AGENT_KIT_HOME;
  const root = fs.mkdtempSync(join(tmpdir(), 'worker-session-'));
  const cwd = join(root,'workspace');
  const dispose = AgentSession.prototype.dispose;
  let saved, runs, closed = 0;
  const store = {check(){}, load:()=>structuredClone(saved), current:()=>structuredClone(saved), save(data){saved=structuredClone(data);}};
  try {
    fs.mkdirSync(cwd);
    process.env.CSL_AGENT_KIT_HOME = root;
    fs.writeFileSync(join(cwd,'sample'),'old');
    const provider = fauxProvider();
    const runtime = await ModelRuntime.create({authPath:join(root,'auth.json'), modelsPath:null, allowModelNetwork:false, refreshOnCreate:false});
    runtime.registerNativeProvider(provider.provider);
    await runtime.setRuntimeApiKey('faux','local-only');
    const calls = [];
    const ctx = {cwd, model:provider.getModel(), modelRegistry:new ModelRegistry(runtime), tools:[{name:'read'}],
      sessionManager:{getSessionId:()=> 'parent'}, async executeTool(name,args){
        calls.push([name,args.path]);
        return {result:{content:[{type:'text',text:'old'}]}};
      }};
    AgentSession.prototype.dispose = function(){closed++;return dispose.call(this);};
    runs = new SubagentRuntime(undefined,undefined,store).main;
    const tool = (name,args)=>fauxAssistantMessage([fauxToolCall(name,args)],{stopReason:'toolUse'});
    const edit = ()=>tool('edit',{file:'sample',revision:0,oldText:'old',newText:'new-marker'});
    const request = ()=>tool('request_write_access',{file:'sample',reason:'draft'});
    const input = {task:'draft',role:'worker',input:{permissions:{read:['sample'],create:['extra']}},timeoutMs:5000};
    const requests = [];
    provider.setResponses([edit(),tool('write',{file:'blocked',content:'bad'}),request(),edit(),
      tool('write',{file:'extra',content:'created'}),tool('diff',{}),fauxAssistantMessage('done')]
      .map(response=>context=>{requests.push(structuredClone(context.messages));return response;}));
    const {runId} = await runs.spawn(ctx,'off',input);
    const q = await runs.wait(runId);
    assert.equal(q.request?.kind,'edit');
    assert.equal(runs.draft(runId).files.length,0);
    await runs.reply(ctx,runId,{requestId:q.request.requestId,decision:'approve'});
    const result = await runs.wait(runId);
    assert.equal(result.status,'completed');
    assert.deepEqual(requests[0].flatMap(m=>m.toolsAdded??[]).map(t=>t.name).sort(),
      ['ask_parent','diff','edit','find','ls','notify_parent','read','request_access','request_write_access','search','write']);
    assert.match(JSON.stringify(requests.at(-1).at(-1)),/new-marker/);
    const ref = result.changeSet;
    const check = ()=>assert.deepEqual(Object.fromEntries(runs.changes(ref).files.map(f=>[f.file,f.proposed.content])),{sample:'new-marker',extra:'created'});
    check();
    runs.shutdown();
    runs = new SubagentRuntime(undefined,undefined,store).main;
    check();
    assert.equal(runs.sessions().length,0);
    for (const revoke of [false,true]) {
      provider.setResponses([...(revoke?[tool('write',{file:'extra',content:'discard'})]:[]),request(),edit(),fauxAssistantMessage('done')]);
      const next = await runs.spawn(ctx,'off',input);
      const pending = await runs.wait(next.runId);
      const requestId = pending.request.requestId;
      if (revoke) {
        assert.equal(runs.draft(next.runId).files.length,1);
        runs.revoke(next.runId);
      } else await runs.reply(ctx,next.runId,{requestId,decision:'deny'});
      assert.equal((await runs.wait(next.runId)).status,revoke?'cancelled':'completed');
      assert.equal(runs.draft(next.runId)?.files.length??0,0);
      await assert.rejects(runs.reply(ctx,next.runId,{requestId,decision:'approve'}));
      check();
    }
    assert.equal(closed,3);
    assert.ok(calls.length && calls.every(([name,path])=>name==='read' && path.endsWith('/sample')));
    assert.equal(fs.readFileSync(join(cwd,'sample'),'utf8'),'old');
    assert.deepEqual(fs.readdirSync(cwd),['sample']);
    return {closed,hostReads:calls.length};
  } finally {
    AgentSession.prototype.dispose = dispose;
    runs?.shutdown();
    if (home===undefined) delete process.env.CSL_AGENT_KIT_HOME;
    else process.env.CSL_AGENT_KIT_HOME = home;
    fs.rmSync(root,{recursive:true,force:true});
  }
}
