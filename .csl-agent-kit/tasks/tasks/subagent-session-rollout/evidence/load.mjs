import {SessionRuns} from './pi/lib/subagent-runtime.ts';
import {ModelRuntime,ModelRegistry,AgentSession} from '@earendil-works/pi-coding-agent';
import {fauxProvider,fauxAssistantMessage as answer} from '@earendil-works/pi-ai';
import fs from 'node:fs';import os from 'node:os';import assert from 'node:assert/strict';
const cwd=fs.mkdtempSync(os.tmpdir()+'/sessions-');process.env.CSL_AGENT_KIT_HOME=cwd;
const p=fauxProvider(),m=await ModelRuntime.create({authPath:cwd+'/auth.json',modelsPath:null,allowModelNetwork:false,refreshOnCreate:false});m.registerNativeProvider(p.provider);await m.setRuntimeApiKey('faux','local-only');
const ctx={cwd,model:p.getModel(),modelRegistry:new ModelRegistry(m),sessionManager:{getSessionId:()=> 'owner'}};
// 模拟提供方以 sessionId 为键永久保留提示，单独测量关闭此缓存的情况。
if(process.env.NO_FAUX_CACHE){const stream=ctx.modelRegistry.streamSimple.bind(ctx.modelRegistry);ctx.modelRegistry.streamSimple=(model,context,options)=>stream(model,context,{...options,cacheRetention:'none'});}
const configure=concurrency=>fs.writeFileSync(cwd+'/settings.json',JSON.stringify({subagent:{concurrency,analysis:{engine:'session'}}}));
const dispose=AgentSession.prototype.dispose;let closed=0,started=0;
AgentSession.prototype.dispose=function(){closed++;return dispose.call(this)};
try {
 configure(16);let saved;const store={load:()=>structuredClone(saved),check(){},save(data){saved=structuredClone(data)}};
 const host={idle:()=>false,settings:()=>({enabled:true,reserveTokens:ctx.model.contextWindow-200,keepRecentTokens:30})};
 const inputs=[];p.setResponses(['first','summary-marker','next','updated-summary','last'].map(text=>c=>{inputs.push(JSON.stringify(c.messages));return answer(text)}));
 let runs=new SessionRuns(undefined,host,store);const first=await runs.spawn(ctx,'off',{task:'original-marker '+'a'.repeat(5000)});await runs.wait(first.runId);
 const follow=async task=>(await runs.wait((await runs.send(ctx,first.agentId,task)).runId)).output;
 assert.equal(await follow('next-marker '+'b'.repeat(1800)),'next');assert.doesNotMatch(inputs[2],/original-marker/);assert.match(inputs[2],/summary-marker/);
 runs.shutdown();assert.match(JSON.stringify(saved.conversations[0].history),/original-marker/);runs=new SessionRuns(undefined,host,store);
 assert.equal(await follow('recent '+'c'.repeat(300)),'last');assert.match(inputs[4],/updated-summary/);assert.equal(runs.sessions()[0].compaction.count,2);runs.shutdown();console.log('compaction + restart OK');
 const start=Date.now();let last=start;
 for(let i=0;i<5||Date.now()-start<Number(process.env.DURATION||0);i++){
  const n=[1,4,16,32,64][i%5];configure(n);runs=new SessionRuns();assert.equal(runs.metrics().concurrency,n);
  for(let k=0;k<(i<5?2:4);k++){
   const tasks=Array.from({length:n},(_,j)=>`case-${i}-${k}-${j}-end`);
   p.setResponses(tasks.map(()=>c=>answer(JSON.stringify(c.messages).match(/case-\d+-\d+-\d+-end/)[0])));
   const jobs=await Promise.all(tasks.map(task=>runs.spawn(ctx,'off',{task})));started+=n;
   await Promise.all(jobs.map(async (job,j)=>{const r=await runs.wait(job.runId);assert.equal(r.output,tasks[j]);runs.close(job.agentId)}));
   assert.equal(runs.metrics().unclaimed,0);assert.equal(runs.metrics().running,0);
  }
  runs.shutdown();assert.equal(closed,started+3);
  if(i<5||Date.now()-last>15000){global.gc?.();console.log({n,started,closed,elapsed:Date.now()-start,heap:process.memoryUsage().heapUsed,rss:process.memoryUsage().rss});last=Date.now()}
  if(i>=5)await new Promise(resolve=>setTimeout(resolve,120));
 }console.log('PASS',started,closed,Date.now()-start);
}finally{fs.rmSync(cwd,{recursive:true,force:true})}
