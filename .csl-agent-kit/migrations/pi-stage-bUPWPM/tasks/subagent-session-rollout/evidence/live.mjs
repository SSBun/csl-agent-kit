import {SessionRuns} from './pi/lib/subagent-runtime.ts';
import {ModelRuntime,ModelRegistry} from '@earendil-works/pi-coding-agent';
import fs from 'node:fs';import os from 'node:os';import assert from 'node:assert/strict';
const cwd=fs.realpathSync(fs.mkdtempSync(os.tmpdir()+'/live-'));process.env.CSL_AGENT_KIT_HOME=cwd;
const runtime=await ModelRuntime.create({allowModelNetwork:false});const modelRegistry=new ModelRegistry(runtime);
const model=modelRegistry.find('magpie','codex/gpt-6.1-sol');assert.ok(model);
const ctx={cwd,model,modelRegistry,sessionManager:{getSessionId:()=> 'probe'},tools:[{name:'read'}],executeTool:async(name,args)=>{assert.equal(name,'read');assert.equal(args.path,cwd+'/sample');return {result:{content:[{type:'text',text:'PEAR_4381'}]}}}};
fs.writeFileSync(cwd+'/sample','PEAR_4381');
const runs=new SessionRuns();
const run=async input=>{const job=await runs.spawn(ctx,'low',{timeoutMs:90000,maxTurns:8,...input});const r=await runs.wait(job.runId);console.log(input.role,r.status,r.turns,r.toolCalls,r.usage.total,r.error);assert.equal(r.status,'completed');return r};
try {
 const [a,b,w,g]=await Promise.all([run({role:'analysis',task:'Reply with only ALPHA_572.'}),run({role:'explorer',files:['sample'],task:'Use read on sample and return only the exact file content.'}),run({role:'worker',input:{permissions:{edit:['sample']}},task:'Edit sample replacing PEAR_4381 with APPLE_19 in your draft and finish.'}),run({role:'agent',files:['sample'],input:{tools:[]},task:'Use read to inspect sample and reply only with its content.'})]);
 assert.match(a.output,/ALPHA_572/);assert.match(b.output,/PEAR_4381/);assert.match(g.output,/PEAR_4381/);assert.equal(runs.changes(w.changeSet).files[0].proposed.content,'APPLE_19');
 const {id,revision,digest}=w.changeSet;
 const r=await run({role:'reviewer',input:{mode:'candidate',ref:{id,revision,digest}},task:'Read the candidate file sample and check only whether PEAR_4381 was replaced with APPLE_19. This is the complete requirement.'});assert.ok(r.toolCalls);assert.equal(fs.readFileSync(cwd+'/sample','utf8'),'PEAR_4381');console.log('PASS',model.provider,model.id);
}finally{runs.shutdown();fs.rmSync(cwd,{recursive:true,force:true})}
