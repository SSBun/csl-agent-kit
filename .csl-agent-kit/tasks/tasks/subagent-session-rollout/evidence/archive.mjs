import {SessionRuns} from './pi/lib/subagent-runtime.ts';
import {sessionStore} from './pi/lib/subagent-store.ts';
import {ModelRuntime,ModelRegistry,AgentSession} from '@earendil-works/pi-coding-agent';
import {fauxProvider,fauxAssistantMessage as answer} from '@earendil-works/pi-ai';
import fs from 'node:fs';import os from 'node:os';import assert from 'node:assert/strict';
const cwd=fs.realpathSync(fs.mkdtempSync(os.tmpdir()+'/disk-'));process.env.CSL_AGENT_KIT_HOME=cwd;
const p=fauxProvider(),m=await ModelRuntime.create({authPath:cwd+'/auth.json',modelsPath:null,allowModelNetwork:false,refreshOnCreate:false});m.registerNativeProvider(p.provider);await m.setRuntimeApiKey('faux','local-only');
const ctx={cwd,model:p.getModel(),modelRegistry:new ModelRegistry(m),sessionManager:{getSessionId:()=> 'owner',getSessionFile:()=>cwd+'/owner.jsonl'}};
let count=0;const dispose=AgentSession.prototype.dispose;AgentSession.prototype.dispose=function(){count++;return dispose.call(this)};
const configure=engine=>fs.writeFileSync(cwd+'/settings.json',JSON.stringify({subagent:{analysis:{engine}}}));
const open=()=>new SessionRuns(undefined,undefined,sessionStore(ctx));let runs=open();
try{
 configure('core');p.setResponses(['legacy-marker','legacy-again','session-marker','session-again','default'].map((text,i)=>c=>{if(i===1||i===3)assert.match(JSON.stringify(c.messages),i===1?/legacy-marker/:/session-marker/);return answer(text)}));
 const launch=async()=>{const j=await runs.spawn(ctx,'off',{task:'one'});assert.equal((await runs.wait(j.runId)).status,'completed');return j.agentId};
 const legacy=await launch();runs.shutdown();const before=sessionStore(ctx);const snapshot=before.load();delete snapshot.conversations[0].engine;before.save(snapshot);before.close();
 configure('session');runs=open();const reply=async id=>(await runs.wait((await runs.send(ctx,id,'continue')).runId)).output;
 assert.equal(await reply(legacy),'legacy-again');assert.equal(count,0);const fresh=await launch();assert.equal(count,1);runs.shutdown();
 configure('core');runs=open();assert.equal(await reply(fresh),'session-again');assert.equal(count,2);configure(undefined);await launch();console.log('legacy and session persisted, default',count===3?'session':'core');if(process.env.DEFAULT_SESSION)assert.equal(count,3);
}finally{runs.shutdown();fs.rmSync(cwd,{recursive:true,force:true})}
