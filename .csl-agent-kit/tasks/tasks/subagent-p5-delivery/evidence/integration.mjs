import {SessionRuns} from './pi/lib/subagent-runtime.ts';
import {createFauxCore,fauxAssistantMessage as answer,fauxToolCall} from '@earendil-works/pi-ai';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const home=fs.realpathSync(fs.mkdtempSync(join(tmpdir(),'p5-flow-')));process.env.CSL_AGENT_KIT_HOME=home;
try {
const cwd=join(home,'repo');fs.mkdirSync(cwd);const a=join(cwd,'a');fs.writeFileSync(a,'old');
const provider=createFauxCore({});let data,writes=0;
const ctx={cwd,tools:[{name:'read'},{name:'write'}],sessionManager:{getSessionId:()=> 's'},modelRegistry:provider,model:provider.getModel(),async executeTool(name,{path,content}){
if(name==='read')return {result:{content:[{type:'text',text:fs.readFileSync(path,'utf8')}]}};
assert.equal(name,'write');if(++writes===2)return {isError:true};fs.writeFileSync(path,content);return {isError:false};}};
const open=()=>new SessionRuns(undefined,undefined,{check(){},load:()=>structuredClone(data),save(d){data=structuredClone(d)}});
const tool=(n,args)=>answer([fauxToolCall(n,args)],{stopReason:'toolUse'});
provider.setResponses([tool('edit',{file:'a',revision:0,oldText:'old',newText:'new'}),tool('write',{file:'b',content:'created'}),answer('done')]);
const owner=open(),sig=new AbortController().signal;
const run=await owner.spawn(ctx,'off',{task:'draft',role:'worker',permissions:{edit:['a'],create:['b']}});
const {changeSet}=await owner.wait(run.runId);assert.equal(changeSet.paths.length,2);fs.writeFileSync(a,'local\nold');
const merged=await owner.merge(ctx,changeSet,sig);assert.notEqual(merged.digest,changeSet.digest);
await assert.rejects(owner.apply(ctx,merged,sig),/not verified/);owner.shutdown();
const restored=open();assert.equal(restored.sessions().length,0);assert.equal(writes,2);
const {files}=await restored.apply(ctx,merged,sig,'inspect');console.log(files.map(f=>f.state));assert.deepEqual(files.map(f=>f.state),['target','original']);
await restored.apply(ctx,merged,sig,'acknowledge');assert.equal(writes,2);await restored.apply(ctx,merged,sig);assert.equal(writes,3);
assert.equal(fs.readFileSync(a,'utf8'),'local\nnew');assert.equal(fs.readFileSync(join(cwd,'b'),'utf8'),'created');restored.shutdown();console.log('verified: 3 attempts, 2 successful writes, 0 automatic replays');
} finally {fs.rmSync(home,{recursive:true,force:true});}
