const root=process.env.PI_MODULES+'/@earendil-works/';
const sdk=await import(root+'pi-coding-agent/dist/index.js');
const {fauxProvider,fauxAssistantMessage,fauxToolCall}=await import(root+'pi-ai/dist/providers/faux.js');
const {loadExtensions}=await import(root+'pi-coding-agent/dist/core/extensions/loader.js');
import fs from 'node:fs';
const cwd=process.cwd(),dir=process.env.DEMO_DIR,phase=process.argv[2];process.env.CSL_AGENT_KIT_HOME=dir+'/home';
if(!dir)throw Error('temporary DEMO_DIR required');const file=dir+'/parent.jsonl';if(phase!=='resume')fs.writeFileSync(file,JSON.stringify({type:'session',version:3,id:crypto.randomUUID(),timestamp:new Date().toISOString(),cwd})+'\n');
if(phase==='other')fs.copyFileSync(file,dir+'/other.jsonl');
const m=await sdk.ModelRuntime.create({authPath:dir+'/auth.json',modelsPath:dir+'/models.json'});
const local=fauxProvider({tokensPerSecond:10000});m.registerNativeProvider(local.provider);
const loaded=await loadExtensions([cwd+'/pi/extensions/csl-subagent.ts'],cwd,sdk.createEventBus());
const empty={diagnostics:[]};
const {session}=await sdk.createAgentSession({modelRuntime:m,model:local.getModel(),agentDir:dir,sessionManager:phase==='memory'?sdk.SessionManager.inMemory(cwd):sdk.SessionManager.open(phase==='other'?dir+'/other.jsonl':file),settingsManager:sdk.SettingsManager.inMemory({retry:{enabled:false}}),resourceLoader:{getExtensions:()=>loaded,getSkills:()=>({...empty,skills:[]}),getPrompts:()=>({...empty,prompts:[]}),getThemes:()=>({...empty,themes:[]}),getAgentsFiles:()=>({agentsFiles:[]}),getSystemPrompt:()=> 'Parent only',getSystemPromptSource:()=>undefined,getAppendSystemPrompt:()=>[],getAppendSystemPromptSources:()=>[],extendResources:()=>{},reload:async()=>{}}});
try {
session.subscribe(e=>{if(e.type==='tool_execution_end')console.log('nested',e.isError,e.result?.content?.[0]?.text?.slice(0,120),e.result?.details?.truncation)});const notifications=[],widgets=[];await session.bindExtensions({mode:'tui',uiContext:{notify:s=>notifications.push(s),setWidget:(k,w)=>widgets.push(w)}});await m.setRuntimeApiKey('faux','local-demo');
const invoke=async(name,args={})=>{const tool=session.agent.state.tools.find(t=>t.name==='csl_subagent_'+name); const res=await tool.execute(crypto.randomUUID(),args,new AbortController().signal);return res.details};
const wait=r=>invoke('wait',{runId:r.runId}),send=(r,message,mode)=>invoke('send_message',{agentId:r.agentId,message,mode});
const call=(name,args)=>fauxAssistantMessage([fauxToolCall(name,args)],{stopReason:'toolUse'});
const entry=loaded.extensions[0];const hooks=entry.handlers.get('tool_call')??[];let reads=0;hooks.push(e=>{if(e.toolName==='read'){reads++;if(['blocked','resume'].includes(phase))return {block:true,reason:'host denial'}}});entry.handlers.set('tool_call',hooks);
let turn=0,wakes=0,run;const step=(c,o)=>{const s=JSON.stringify(c.messages);if(!s.includes('Investigate the requested question')){if(s.includes('waitingForReply'))wakes++;return fauxAssistantMessage('parent done')}
 console.log('child',turn,'answer',s.includes('parent-marker'),'excerpt',s.includes('One-time excerpt'),'denied',s.includes('denied or unavailable'),'scope denied',s.includes('Scoped operation failed'));
 if(turn++===0)return call('notify_parent',{message:'found lead'});
 if(turn===2)return call('ask_parent',{message:'which area?'});
 if(turn===3)return call('request_access',{message:'need profile',file:'pi/agents/explorer.md'});
 if(turn===4)return call('read',{file:'pi/agents/explorer.md'});
 return fauxAssistantMessage('finished')};
const responses=()=>local.setResponses(Array(30).fill(step));responses();
if(phase==='resume'){
 const a=(await invoke('sessions'))[0];local.setResponses([call('csl_subagent_send_message',{agentId:a.agentId,message:'resume'}),...Array(8).fill(step)]);await session.prompt('continue');console.log('resume denied',reads,'child calls',turn);
}else{
run=await invoke('spawn',{role:'explorer',files:['package.json'],task:'inspect',timeoutMs:phase==='timeout'?700:10000});
if(phase==='auto')await new Promise(r=>setTimeout(r,550));
const q=await wait(run);console.log('wait',q.status,q.request?.kind,q.progress,'wakes',wakes);const reply={runId:run.runId,requestId:q.request.requestId,decision:'answer',message:'parent-marker'};
if(['timeout','cancel'].includes(phase)){
 if(phase==='cancel')await invoke('cancel',{runId:run.runId});else await new Promise(r=>setTimeout(r,850));console.log('stopped',(await wait(run)).status);try{await invoke('reply',reply)}catch{console.log('late rejected')}
}else{
 const queued=await send(run,'follow-up');const blocked=await wait(queued);console.log('queued wake',blocked.status,blocked.runId===run.runId);await invoke('cancel',{runId:queued.runId});
 console.log('reply',(await invoke('reply',reply)).decision);try{await invoke('reply',reply)}catch{console.log('duplicate rejected')}
 const p=await wait(run);console.log('pending',p.status,p.request.file,'host reads before approval',reads);
 local.setResponses([call('csl_subagent_reply',{runId:run.runId,requestId:p.request.requestId,decision:phase==='deny'?'deny':'approve'}),...Array(10).fill(step)]);await session.prompt('reply to file request');console.log('terminal',(await wait(run)).status,'host reads',reads);
}
}
}finally{await session.dispose()}
