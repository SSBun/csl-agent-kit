import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {ModelRuntime} from '@earendil-works/pi-coding-agent';
import {createFauxCore,fauxAssistantMessage as answer,fauxToolCall} from '@earendil-works/pi-ai';
import {Value} from 'typebox/value';
import settings from '../../../../../pi/extensions/csl-settings.ts';
import extension from '../../../../../pi/extensions/csl-subagent.ts';
import {store} from '../../../../../pi/lib/task-store.ts';
const dir=fileURLToPath(new URL('.',import.meta.url));const mode=process.argv[2];assert(['task','candidate'].includes(mode));
const output=dir+'public-'+mode+'.json';assert(!fs.existsSync(output));const packet=JSON.parse(fs.readFileSync(dir+'../../cab-blind-review/evidence/packet.json'));
const runtime=await ModelRuntime.create({allowModelNetwork:false});const models=await runtime.getAvailable(),model=models.find(m=>m.provider==='magpie'&&m.id==='codex/gpt-5.6-luna');assert(model);
const home=fs.realpathSync(fs.mkdtempSync(join(os.tmpdir(),'roles-'))),cwd=home+'/project';fs.mkdirSync(cwd);process.env.CSL_AGENT_KIT_HOME=home+'/kit';const parent=randomUUID();let calls=0;
const tools=new Map(),pi={getThinkingLevel:()=> 'low',registerTool(t){tools.set(t.name,t)},on(){},registerCommand(){},getSettings:()=>({})};settings(pi);extension(pi);
const ctx={cwd,model,sessionManager:{getSessionId:()=>parent,getSessionFile:()=>undefined},isIdle:()=>false,tools:[{name:'read'}],async executeTool(name,args){assert.equal(name,'read');assert(packet.files.some(f=>join(cwd,f.file)===args.path));return {result:{content:[{type:'text',text:fs.readFileSync(args.path,'utf8')}]}}}};
const invoke=async(name,input)=>{const t=tools.get(name);assert(Value.Check(t.parameters,input),name);return (await t.execute('x',input,undefined,undefined,ctx)).details};
const run=async args=>{const item=await invoke('csl_subagent_spawn',args);assert(!item.agentId);return invoke('csl_subagent_wait',{runId:item.runId})};
const files=packet.files.map(f=>f.file);let request;
if(mode==='candidate'){
 const faux=createFauxCore({});ctx.modelRegistry=faux;ctx.model=faux.getModel();
 faux.setResponses([...packet.files.map(f=>answer([fauxToolCall('write',{file:f.file,content:f.proposed.content})],{stopReason:'toolUse'})),answer('fixture')]);
 const draft=await run({task:'Stage supplied fixture',role:'worker',input:{permissions:{create:files}},maxTurns:12});assert.equal(draft.status,'completed');const {id,revision,digest,paths}=draft.changeSet;assert.deepEqual(paths.slice().sort(),files.slice().sort());request={input:{mode,ref:{id,revision,digest}}};
}else{
 for(const f of packet.files)fs.writeFileSync(join(cwd,f.file),f.proposed.content);store(cwd,'init');const taskId='orders';const change=(a,p)=>store(cwd,a,'task',taskId,p);change('create',{title:'Orders',targets:[{id:'t',description:'Deliver the supplied order service requirements'}]});change('start',{expected:1});change('result',{expected:2,targetId:'t',evidence:'Implementation supplied for independent inspection'});change('assess',{expected:3,grade:'R2',files,reason:'Integration'});request={files,input:{mode,taskId,snapshot:change('context').review.snapshot}};
}
ctx.model=model;ctx.modelRegistry={getAvailable:()=>models,streamSimple(m,c,o){assert(m.id===model.id&&o.reasoning==='low'&&++calls<=12);const text=JSON.stringify(c.messages);assert(!/replay1.txt|grade.mjs|rubric.md|cab-blind-review/.test(text));return runtime.streamSimple(m,c,{...o,maxRetries:0,maxTokens:4096})}};
const {launch}=await invoke('csl_review_config',{});request.input.model=launch.model;const result=await run({role:'reviewer',task:packet.task,maxTokens:140000,maxTurns:12,timeoutMs:150000,...request});
fs.writeFileSync(output,JSON.stringify({launch,calls,result},null,2),{flag:'wx',mode:0o600});console.log(mode,result.status,result.error,calls,result.toolCalls,result.usage);if(mode==='task'&&result.status==='completed'){const t=store(cwd,'context','task','orders');assert.equal(t.status,'in_review');assert.equal(t.review.feedback.runId,result.runId)}
