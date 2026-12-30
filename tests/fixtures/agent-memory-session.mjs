import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import core, { runMemory } from '../../bin/memory/core.js';
import { projectMemory } from '../../pi/lib/subagent-memory.ts';
import { SubagentRuntime } from './registered-runtime.mjs';
import { ModelRuntime, ModelRegistry } from '@earendil-works/pi-coding-agent';
import { fauxProvider, fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-ai';

export async function memoryProbe() {
  const root = fs.realpathSync(fs.mkdtempSync(join(os.tmpdir(), 'agent-memory-')));
  const cwd = join(root,'project');
  const env = {CSL_AGENT_KIT_HOME:root,CSL_MEMORY_ENABLED:'1',CSL_MEMORY_EMBEDDING:'0'};
  const saved = Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]]));
  Object.assign(process.env,env);
  let runs;
  try {
    fs.mkdirSync(cwd);
    const p = fauxProvider();
    const runtime = await ModelRuntime.create({authPath:join(root,'auth.json'),modelsPath:null,allowModelNetwork:false,refreshOnCreate:false});
    runtime.registerNativeProvider(p.provider);
    await runtime.setRuntimeApiKey('faux','local-only');
    const ctx = {cwd,model:p.getModel(),modelRegistry:new ModelRegistry(runtime),sessionManager:{getSessionId:()=> 'parent'}};
    const tools = () => projectMemory(ctx,new AbortController().signal);
    assert.equal(tools().length,0);
    const memory = (op,args) => runMemory(op,args,{workspace:cwd,deferIndex:true}).data;
    memory('init',{name:'sample'});
    const record = {content:'fixturetoken project-only',basis:'observed',sources:[{type:'file',uri:'evidence.md'}],idempotencyKey:'sample:project:1'};
    memory('remember',record);
    memory('remember',{...record,scope:{kind:'user'},content:'fixturetoken user-private',idempotencyKey:'sample:user:1'});
    const query = 'fixturetoken';
    const {id,revision} = memory('retrieve',{query,includeUser:false,search:'fts5'}).items[0];
    const [list,get] = tools();
    await assert.rejects(get.execute('id',{id}));
    const found = await list.execute('id',{query});
    assert.doesNotMatch(JSON.stringify(found),/user-private/);
    assert.match(JSON.stringify(await get.execute('id',{id})),/evidence.md/);
    const other = join(root,'copy');
    fs.cpSync(cwd,other,{recursive:true});
    const [copy] = projectMemory({...ctx,cwd:other},new AbortController().signal);
    await assert.rejects(copy.execute('id',{query}));
    runs = new SubagentRuntime().main;
    const requests = [];
    const call = (name,args) => fauxAssistantMessage([fauxToolCall(name,args)],{stopReason:'toolUse'});
    p.setResponses([call('memory_list',{query}),call('memory_read',{id}),fauxAssistantMessage('checked'),fauxAssistantMessage('disabled'),fauxAssistantMessage('isolated')].map(response=>c=>{
      requests.push(structuredClone(c.messages));return response;
    }));
    for (const args of [{role:'agent',input:{tools:[]}},{role:'agent',input:{tools:[],memory:false}},{role:'analysis'}]) {
      const job = await runs.spawn(ctx,'off',{task:'check',...args});
      assert.equal((await runs.wait(job.runId)).status,'completed');
    }
    assert.doesNotMatch(JSON.stringify(requests[0]),/project-only/);
    assert.match(JSON.stringify(requests[1]),/project-only/);
    assert.match(JSON.stringify(requests[2]),/evidence.md/);
    assert.doesNotMatch(JSON.stringify(requests),/user-private/);
    assert.doesNotMatch(JSON.stringify(requests.slice(3)),/memory_list|memory_read|project-only/);
    memory('revise',{id,expectedRevision:revision,content:'fixturetoken updated',basis:'observed',sources:record.sources,idempotencyKey:'sample:revision:2'});
    await assert.rejects(get.execute('id',{id}));
    // Simulate an entity rename without changing its supporting revision.
    const edge = {id:'edge:1',scope:memory('retrieve',{query,includeUser:false,search:'fts5'}).items[0].scope,
      source:'original',target:'module',knowledgeRefs:[{id,revision}],sources:record.sources};
    try {
      core.runMemory = (op,args,options) => {
        if (op !== 'retrieve') return runMemory(op,args,options);
        assert.equal(args.includeSources,true);
        return {data:{items:[structuredClone(edge)]}};
      };
      const [searchEdge,readEdge] = tools();
      await searchEdge.execute('id',{query});
      assert.match(JSON.stringify(await readEdge.execute('id',{id:edge.id})),/evidence.md/);
      edge.source='renamed';
      await assert.rejects(readEdge.execute('id',{id:edge.id}));
      await searchEdge.execute('id',{query});
      assert.match(JSON.stringify(await readEdge.execute('id',{id:edge.id})),/renamed/);
    } finally { core.runMemory = runMemory; }
    process.env.CSL_MEMORY_ENABLED='0';
    assert.equal(tools().length,0);
    await assert.rejects(list.execute('id',{query}));
    return 'project recall, sources, edge rename, stale revision, scope, session isolation and opt-out passed';
  } finally {
    runs?.shutdown();
    for(const [key,value] of Object.entries(saved)) if(value===undefined) delete process.env[key]; else process.env[key]=value;
    fs.rmSync(root,{recursive:true,force:true});
  }
}
