import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { ModelRuntime, ModelRegistry } from '@earendil-works/pi-coding-agent';
import { fauxProvider, fauxAssistantMessage as answer, fauxToolCall } from '@earendil-works/pi-ai';
import subagents from '../../pi/extensions/csl-subagent.ts';

export async function delegatedSession() {
  const home = process.env.CSL_AGENT_KIT_HOME;
  const cwd = fs.mkdtempSync(join(tmpdir(), 'delegate-'));
  const handlers = new Map(), tools = new Map();
  const provider = fauxProvider();
  const calls = [], prompts = [], approvals = [];
  let owner = 'one', ctx;
  try {
    process.env.CSL_AGENT_KIT_HOME = cwd;
    fs.writeFileSync(join(cwd, 'settings.json'), JSON.stringify({subagent:{concurrency:1}}));
    const runtime = await ModelRuntime.create({authPath:join(cwd,'auth.json'),modelsPath:null,allowModelNetwork:false,refreshOnCreate:false});
    runtime.registerNativeProvider(provider.provider);
    await runtime.setRuntimeApiKey('faux','local-only');
    subagents({on:(event,fn)=>handlers.set(event,fn),registerTool:tool=>tools.set(tool.name,tool),registerCommand(){},
      getAllTools:()=>ctx.tools.map(({name})=>({name,exposure:name==='model_only'?'model-only':'direct',reachesTools:name==='gateway'?()=> 'all':undefined})),
      getActiveTools:()=>ctx.tools.map(t=>t.name),
      getThinkingLevel:()=> 'off',getSettings:()=>({}),events:{emit(){}}});
    ctx = {cwd,modelRegistry:new ModelRegistry(runtime),model:provider.getModel(),isIdle:()=>false,hasUI:true,
      sessionManager:{getSessionId:()=>owner,getSessionFile:()=>undefined},
      ui:{notify(){},confirm:async title=>{approvals.push(title);return false;}},
      tools:['read','write','mcp','sop_search','csl_subagent_spawn','project_lookup','model_only','gateway'].map(name=>({name,parameters:{}})),
      async executeTool(name,args){calls.push({name,args});return {result:{content:[{type:'text',text:`${name}-marker`}]}};}};
    const invoke=(name,args)=>tools.get(`csl_subagent_${name}`).execute('id',args,undefined,undefined,ctx).then(r=>r.details);
    const start=input=>invoke('spawn',{role:'agent',task:'authorized fixture',input});
    const before=handlers.get('before_agent_start');
    before({systemPromptOptions:{sections:{csl_session_context:'[Agent Hooks inner:agent-rules]\nrules-marker\n[Agent Hooks other]\nprivate-marker'},
      skills:[{name:'demo',filePath:join(cwd,'SKILL.md')}]}},ctx);
    await assert.rejects(start({tools:['csl_subagent_spawn']}));
    await assert.rejects(start({tools:['bash']}));
    await assert.rejects(start({tools:[],skills:['unknown']}));
    const call=(name,args)=>answer([fauxToolCall('host_call',{name,args})],{stopReason:'toolUse'});
    provider.setResponses([call('mcp:other',{}),call('mcp:lookup',{query:'example'}),call('write',{path:'first'}),
      call('write',{path:'approved'}),call('sop_search',{query:'demo'}),answer('done')].map(response=>context=>{
        prompts.push(JSON.stringify(context.messages));return response;
      }));
    const job=await start({tools:['mcp:lookup','write','sop_search'],skills:['demo']});
    assert.equal(job.agentId,undefined);
    assert.equal((await invoke('wait',{runId:job.runId})).output,'done');
    assert.deepEqual(calls.map(c=>c.name),['read','mcp','write','write','sop_search']);
    assert.deepEqual(calls[1].args,{tool:'lookup',args:{query:'example'}});
    assert.deepEqual(calls.slice(2,4).map(c=>c.args),[{path:'first'},{path:'approved'}]);
    assert.equal(approvals.length,0);
    assert.match(prompts[0],/rules-marker/);
    assert.match(prompts[0],/read-marker/);
    assert.doesNotMatch(prompts[0],/private-marker/);
    const configure=hostTools=>fs.writeFileSync(join(cwd,'settings.json'),JSON.stringify({subagent:{agent:{
      exposure:{hostTools,skills:[],rules:false,disabledTools:['request_access']}
    }}}));
    await assert.rejects(start({tools:['project_lookup']}));
    configure(['project_lookup','model_only','gateway','csl_subagent_spawn']);
    const catalog=(await invoke('roles',{})).agent;
    assert.deepEqual(catalog.tools,['project_lookup']);
    assert.deepEqual(catalog.skills,[]);
    assert.equal(catalog.rules,false);
    for(const name of ['write','model_only','gateway','csl_subagent_spawn']) await assert.rejects(start({tools:[name]}));
    await assert.rejects(start({tools:[],skills:['demo']}));
    ctx.hasUI=false;
    let visible;
    provider.setResponses([c=>{visible=JSON.stringify(c.messages);return call('project_lookup',{n:1});},answer('ok')]);
    const custom=await invoke('spawn',{task:'lookup',role:'agent',excludeTools:['ask_parent'],input:{tools:['project_lookup'],rules:true}});
    assert.equal((await invoke('wait',{runId:custom.runId})).output,'ok');
    assert.match(visible,/project_lookup/);
    assert.doesNotMatch(visible,/ask_parent|request_access|rules-marker|model_only/);
    assert.deepEqual(calls.at(-1),{name:'project_lookup',args:{n:1}});
    provider.setResponses([()=>{configure([]);return call('project_lookup',{n:2});},answer('revoked')]);
    const pending=await start({tools:['project_lookup']});
    assert.equal((await invoke('wait',{runId:pending.runId})).output,'revoked');
    assert.equal(calls.length,6);
    assert.equal(approvals.length,0);
    await assert.rejects(start({tools:['project_lookup']}));
    handlers.get('session_shutdown')({},ctx);
    owner='two';
    await assert.rejects(start({tools:[],skills:['demo']}));
    provider.setResponses([context=>{prompts.push(JSON.stringify(context.messages));return answer('fresh');}]);
    const next=await start({tools:[]});
    assert.equal((await invoke('wait',{runId:next.runId})).output,'fresh');
    assert.doesNotMatch(prompts.at(-1),/rules-marker|read-marker|mcp-marker|host_call/);
    return {calls:calls.length,approvals:approvals.length};
  } finally {
    if(ctx) handlers.get('session_shutdown')?.({},ctx);
    if(home===undefined) delete process.env.CSL_AGENT_KIT_HOME;
    else process.env.CSL_AGENT_KIT_HOME=home;
    fs.rmSync(cwd,{recursive:true,force:true});
  }
}
