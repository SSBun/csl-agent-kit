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
const model=(await rt.getAvailable()).find(m=>m.provider==='magpie'&&m.id==='codex/gpt-5.6-luna');
assert(model);
const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'ablation-')));
process.env.CSL_AGENT_KIT_HOME=root+'/settings';
const plain='Give findings in plain text or explicitly say none. Include the evidence and any limits.';
const viaTool='Submit each confirmed defect once with report_finding. End in plain text summarizing the evidence and limits, explicitly saying none if there are no findings.';
const field=Type.String({pattern:'\\S'});
async function run({row,arm,rep}){
 const {key,files,file,base,task}=row,id=`${key}-${rep}${arm}`,out=`${dir}/${id}.json`;
 if(live&&fs.existsSync(out))return;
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
 const json='BD'.includes(arm),prompt=common+('CDE'.includes(arm)?guidance:'')+(json?reportContract:arm==='E'?viaTool:plain);
 if(arm==='D')assert.equal(prompt,p.prompt);
 const input=JSON.stringify(p.input),findings=[],trace=[];
 const tools=p.tools.map(t=>({...t,execute:async(...args)=>{
  try{const response=await t.execute(...args);trace.push([t.name,args[1],response.content[0].text]);return response}
  catch(e){trace.push([t.name,args[1],null]);throw e}
 }}));
 if(arm==='E')tools.push({name:'report_finding',label:'Record defect',description:'Record one reachable defect with code location, issue, trigger and observable impact. The host assigns an ID.',parameters:Type.Object({location:field,issue:field,trigger:field,impact:field},{additionalProperties:false}),executionMode:'sequential',async execute(_,args){const item={...args,id:'TR-'+(findings.length+1)};findings.push(item);return {content:[{type:'text',text:'Recorded '+item.id}],details:{}}}});
 const names=tools.map(t=>t.name);
 if(!live){
  const read=tools.find(t=>t.name==='read');
  for(const f of Object.keys(files)){const text=(await read.execute('preview',{file:f})).content[0].text;assert(text.includes('1: '+files[f].split('\n')[0]));if(f===file)assert(text.includes('DIFF'))}
  p.validation.check();if(arm==='E'){await tools.at(-1).execute('preview',{location:'test',issue:'test',trigger:'test',impact:'test'});assert.equal(findings[0].id,'TR-1')}
  console.log(id,sha(input),sha(prompt),names.join(','));return;
 }
 const rec={id,model:model.id,input:sha(input),prompt,tools:names,trace,findings,calls:0,tokens:0,usd:0};
 const agent=new Agent({initialState:{model,thinkingLevel:'low',systemPrompt:prompt,tools,messages:[]},streamFn:(m,c,o)=>{if(rec.calls>=14||o.reasoning!=='low')throw Error('budget');rec.calls++;return rt.streamSimple(m,c,{...o,sessionId,maxRetries:0,maxTokens:2300})}});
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
  fs.writeFileSync(out,JSON.stringify(rec),{flag:'wx',mode:0o600});console.log(id,rec.error||'ok',rec.calls,rec.ms);
 }
}
const jobs=cases.flatMap(row=>[1,2].flatMap(rep=>[...'ABCDE'].map(arm=>({row,arm,rep,order:sha(row.key+rep+arm)})))).sort((a,b)=>a.order.localeCompare(b.order));
try{await Promise.all(Array.from({length:6},async()=>{while(jobs.length)await run(jobs.shift())}))}finally{fs.rmSync(root,{recursive:true,force:true})}
