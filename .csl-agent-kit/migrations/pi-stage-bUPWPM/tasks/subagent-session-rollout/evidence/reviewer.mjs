import {SessionRuns} from './pi/lib/subagent-runtime.ts';
import {store} from './pi/lib/task-store.ts';
import {ModelRuntime,ModelRegistry} from '@earendil-works/pi-coding-agent';
import {fauxProvider,fauxAssistantMessage as answer,fauxToolCall} from '@earendil-works/pi-ai';
import fs from 'node:fs';import os from 'node:os';import assert from 'node:assert/strict';
const cwd=fs.mkdtempSync(os.tmpdir()+'/review-');process.env.CSL_AGENT_KIT_HOME=cwd;
fs.writeFileSync(cwd+'/settings.json',JSON.stringify({subagent:{worker:{engine:'session'},reviewer:{engine:'session'}}}));
fs.writeFileSync(cwd+'/sample','old');
const p=fauxProvider(),m=await ModelRuntime.create({authPath:cwd+'/auth.json',modelsPath:null,allowModelNetwork:false,refreshOnCreate:false});m.registerNativeProvider(p.provider);await m.setRuntimeApiKey('faux','local-only');
const ctx={cwd,model:p.getModel(),modelRegistry:new ModelRegistry(m),sessionManager:{getSessionId:()=> 'owner'},tools:[{name:'read'}],executeTool:async(name,args)=>({result:{content:[{type:'text',text:fs.readFileSync(args.path,'utf8')}]}})};
ctx.modelRegistry.getAvailable=()=>[ctx.model];const runs=new SessionRuns();
const tool=(name,args)=>answer([fauxToolCall(name,args)],{stopReason:'toolUse'});
const launch=async input=>{const run=await runs.spawn(ctx,'off',{task:'check',timeoutMs:6000,...input});assert.equal(run.agentId,undefined);return runs.wait(run.runId)};
try {
 p.setResponses([tool('edit',{file:'sample',revision:0,oldText:'old',newText:'new'}),answer('private-worker-message')]);
 const {changeSet:{id,revision,digest}}=await launch({role:'worker',input:{permissions:{edit:['sample']}}});
 const ref={id,revision,digest};let prompt;
 p.setResponses([c=>{prompt=JSON.stringify(c.messages);return tool('read',{file:'sample'})},answer('inspected')]);
 const r=await launch({role:'reviewer',input:{mode:'candidate',ref}});assert.equal(r.status,'completed');assert.doesNotMatch(prompt,/private-worker-message|request_write_access/);runs.updateChanges('reject',ref);assert.equal((await runs.wait(r.runId)).status,'failed');console.log('candidate isolation + drift OK');
 store(cwd,'init');const taskId='review-example';let t=store(cwd,'create','task',taskId,{title:'Review',scope:'example',targets:[{id:'one',description:'Read sample'}],steps:[]});
 for(const [op,payload] of [['start',{}],['result',{targetId:'one',evidence:'sample'}],['assess',{grade:'R2',reason:'integration',files:['sample']}]])t=store(cwd,op,'task',taskId,{expected:t.version,...payload});
 const input={mode:'task',taskId,snapshot:t.review.snapshot};const review=()=>launch({role:'reviewer',files:['sample'],input});
 const report=()=>answer(JSON.stringify({outcome:'no blocking findings',findings:[],previous:[],risks:[],checks:'sample:1',authorEvidence:'sample',limits:'only sample'}));
 p.setResponses([report()]);assert.equal((await review()).status,'failed');
 p.setResponses([tool('read',{file:'sample'}),answer('{}')]);assert.equal((await review()).status,'failed');
 p.setResponses([tool('read',{file:'sample'}),report()]);const final=await review();assert.equal(final.status,'completed',final.error);assert.equal(store(cwd,'context','task',taskId).review.feedback.runId,final.runId);
 fs.writeFileSync(cwd+'/sample','changed');assert.equal((await runs.wait(final.runId)).status,'failed');console.log('missing read, malformed, registration, snapshot drift OK');
} finally {runs.shutdown();fs.rmSync(cwd,{recursive:true,force:true})}
