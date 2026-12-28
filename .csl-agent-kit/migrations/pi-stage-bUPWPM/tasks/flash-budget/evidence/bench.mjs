import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {Type} from 'typebox';
import {Agent} from '@earendil-works/pi-agent-core';
import {createReadTool,createLsTool,ModelRuntime} from '@earendil-works/pi-coding-agent';
import {registerWorkspaceAccess} from '../../../../../pi/lib/subagent-workspace.ts';
import {builtins} from '../../../../../pi/lib/subagent-registry.ts';
import {ChangeBook} from '../../../../../pi/lib/subagent-changes.ts';
import {reviewMethod} from '../../../../../pi/lib/subagent-review-method.ts';
import {reportContract} from '../../../../../pi/lib/subagent-review-report.ts';
import {cases} from './cases.mjs';
const dir=import.meta.dirname, live=process.argv[2]==='live';
const sha=s=>createHash('sha256').update(s).digest('hex');
const rt=await ModelRuntime.create({allowModelNetwork:false});
const model=(await rt.getAvailable()).find(m=>m.provider==='magpie'&&m.id==='opencode-go/deepseek-v4.1-flash');
assert(model);
const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'ablation-')));
process.env.CSL_AGENT_KIT_HOME=root+'/settings';
const plain='Give findings in plain text or explicitly say none. Include the evidence and any limits.';
const arms='DGH';
const verify=`Before deciding, evaluate one concrete public input through the old and proposed code, including the active configuration. Check which guard or conversion could defeat the claim. Write evidence first, then findings, then outcome last. If your own evidence disproves an issue, omit it from findings. Never include a hypothetical finding for another configuration.\n`;
async function run({row,arm,rep,budget=2300,parent=null}){
 const {key,files,file,base,task}=row,id=`${key}-${rep}${arm}`,out=`${dir}/${parent?'retry-'+parent:budget}-${id}.json`;
 if(live&&fs.existsSync(out))return JSON.parse(fs.readFileSync(out));
 const sessionId=randomUUID(),cwd=root+'/'+sessionId;
 fs.mkdirSync(cwd);
 for(const [name,src] of Object.entries(files))fs.writeFileSync(cwd+'/'+name,name===file?base:src);
 const book=new ChangeBook(),part=content=>({content,sha256:sha(content)});
 book.submit({id:sha(base).slice(0,24),files:[{file,base:{...part(base),mode:fs.statSync(cwd+'/'+file).mode&0o7777},proposed:part(files[file])}]},'fixture');
 const {id:cid,revision,digest}=book.list()[0];
 const host=[createReadTool(cwd),createLsTool(cwd)];registerWorkspaceAccess({registerTool:t=>host.push(t)});
 const ctx={cwd,model,sessionManager:{getSessionId:()=>sessionId},tools:host,executeTool:async(name,args)=>({result:await host.find(t=>t.name===name).execute(randomUUID(),args,undefined,undefined,ctx)}),modelRegistry:{getAvailable:()=>[model]}};
 const role=builtins.resolve({task,role:'reviewer',directories:['.'],input:{mode:'candidate',ref:{id:cid,revision,digest}}},ctx,'low');
 const p=await role.plan.prepare({ctx,signal:new AbortController().signal,candidate:x=>book.get(x)});
 const method=reviewMethod(task,[file]);assert(p.prompt.endsWith(method)&&method.endsWith(reportContract));
 const common=p.prompt.slice(0,-method.length),guidance=method.slice(0,-reportContract.length);
 const json=arm!=='A',prompt=common+('DG'.includes(arm)?guidance:'FH'.includes(arm)?verify:'')+(json?reportContract:plain);
 if(arm==='D')assert.equal(prompt,p.prompt);
 const trace=[];
 const tools=p.tools.map(t=>({...t,execute:async(...args)=>{
  try{const response=await t.execute(...args);trace.push([t.name,args[1],response.content[0].text]);return response}
  catch(e){trace.push([t.name,args[1],null]);throw e}
 }}));
 const preload={};
 if('GH'.includes(arm)){
  // 只沿入口的静态相对导入预读，不使用真值或场景标记。
  const pending=new Set(['api.mjs']);
  for(const f of pending){if(f===file)continue;
   const text=(await tools.find(t=>t.name==='read').execute('preload',{file:f})).content[0].text;
   preload[f]=text;
   for(const m of text.matchAll(/from '\.\/(\w+\.mjs)'/g))pending.add(m[1]);
  }
  assert.equal(Object.keys(preload).length,3);
 }
 const input=JSON.stringify({...p.input,...(Object.keys(preload).length?{authorizedSource:preload}:{})});
 const names=tools.map(t=>t.name);
 if(!live){
  const read=tools.find(t=>t.name==='read');
  for(const f of Object.keys(files)){const text=(await read.execute('preview',{file:f})).content[0].text;assert(text.includes('1: '+files[f].split('\n')[0]));if(f===file)assert(text.includes('DIFF'))}
  p.validation.check();
  console.log(id,sha(input),sha(prompt),names.join(','));return;
 }
 const rec={id,budget,parent,sessionId,model:model.id,input:sha(input),prompt,tools:names,trace,preloaded:Object.keys(preload),calls:0,tokens:0,usd:0};
 const agent=new Agent({initialState:{model,thinkingLevel:'low',systemPrompt:prompt,tools,messages:[]},streamFn:(m,c,o)=>{if(rec.calls>=14||o.reasoning!=='low')throw Error('budget');rec.calls++;return rt.streamSimple(m,c,{...o,sessionId,maxRetries:0,maxTokens:budget})}});
 const start=Date.now(),timer=setTimeout(()=>agent.abort(),120000);
 try{
  await agent.prompt(input);const last=agent.state.messages.at(-1);
  rec.text=last.content.filter(c=>c.type==='text').map(c=>c.text).join('');
  if(last.stopReason!=='stop')throw Error(last.stopReason);
  p.validation.check();if(!rec.text.trim())throw Error('empty');
  if(json){const v=p.validation.finalize(rec.text);if(v.error)throw Error(v.error);if(JSON.parse(v.output).format!=='structured')throw Error('not structured')}
 }catch(e){rec.error=e.message}
 finally{
  clearTimeout(timer);rec.ms=Date.now()-start;
  for(const m of agent.state.messages.filter(m=>m.role==='assistant')){rec.tokens+=m.usage?.totalTokens||0;rec.usd+=m.usage?.cost?.total||0}
  fs.writeFileSync(out,JSON.stringify(rec),{flag:'wx',mode:0o600});console.log(out.split('/').at(-1),rec.error||'ok',rec.calls,rec.ms);
 }
 return rec;
}
const jobs=cases.flatMap(row=>[1,2].flatMap(rep=>[...arms].map(arm=>({row,arm,rep,order:sha(row.key+rep+arm)})))).sort((a,b)=>a.order.localeCompare(b.order));
if(live){
 const grid=jobs.filter(j=>j.arm==='G').flatMap(j=>[2300,4096,8192,16384].map(budget=>({...j,budget,order:sha(j.order+budget)})));
 jobs.splice(0,jobs.length,...grid.sort((a,b)=>a.order.localeCompare(b.order)));
}
async function review(job){
 const rec=await run(job);
 if(live&&rec.error)await run({...job,arm:'H',parent:job.budget,budget:Math.max(8192,job.budget)});
}
try{await Promise.all(Array.from({length:6},async()=>{while(jobs.length)await review(jobs.shift())}))}finally{fs.rmSync(root,{recursive:true,force:true})}
