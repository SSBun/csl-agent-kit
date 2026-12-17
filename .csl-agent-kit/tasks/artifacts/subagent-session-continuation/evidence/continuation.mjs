const root=process.env.PI_MODULES+'/@earendil-works/';
const sdk=await import(root+'pi-coding-agent/dist/index.js');
const {fauxProvider,fauxAssistantMessage,fauxToolCall}=await import(root+'pi-ai/dist/providers/faux.js');
const {loadExtensions}=await import(root+'pi-coding-agent/dist/core/extensions/loader.js');
const cwd=process.cwd(),dir=import.meta.dirname;
const m=await sdk.ModelRuntime.create({authPath:dir+'/auth.json',modelsPath:dir+'/models.json'});
const local=fauxProvider({tokensPerSecond:80});m.registerNativeProvider(local.provider);
const loaded=await loadExtensions([cwd+'/pi/extensions/csl-subagent.ts'],cwd,sdk.createEventBus());
const empty={diagnostics:[]};
const {session}=await sdk.createAgentSession({modelRuntime:m,model:local.getModel(),agentDir:dir,sessionManager:sdk.SessionManager.inMemory(cwd),settingsManager:sdk.SettingsManager.inMemory({retry:{enabled:false}}),resourceLoader:{getExtensions:()=>loaded,getSkills:()=>({...empty,skills:[]}),getPrompts:()=>({...empty,prompts:[]}),getThemes:()=>({...empty,themes:[]}),getAgentsFiles:()=>({agentsFiles:[]}),getSystemPrompt:()=> 'Parent only',getSystemPromptSource:()=>undefined,getAppendSystemPrompt:()=>[],getAppendSystemPromptSources:()=>[],extendResources:()=>{},reload:async()=>{}}});
try {
session.subscribe(e=>{if(e.type==='tool_execution_end')console.log('nested',e.isError,e.result?.content?.[0]?.text?.slice(0,120),e.result?.details?.truncation)});const notifications=[],widgets=[];await session.bindExtensions({mode:'tui',uiContext:{notify:s=>notifications.push(s),setWidget:(k,w)=>widgets.push(w)}});await m.setRuntimeApiKey('faux','local-demo');
const invoke=async(name,args={})=>{const tool=session.agent.state.tools.find(t=>t.name==='csl_subagent_'+name); const res=await tool.execute(crypto.randomUUID(),args,new AbortController().signal);return res.details};
const wait=r=>invoke('wait',{runId:r.runId}),send=(r,message,mode)=>invoke('send_message',{agentId:r.agentId,message,mode});
const response=s=>c=>{console.log('request', c.messages.map(m=>m.role),JSON.stringify(c.messages).match(/alpha|bravo|charlie|delta|echo42|foxtrot|golf|hotel|india/g));return fauxAssistantMessage(s)};
local.setResponses([response('bravo '.repeat(20)),response('delta'),response('echo42'),response('busy '.repeat(200)),response('hotel')]);
const a=await invoke('spawn',{task:'alpha'}); await new Promise(r=>setTimeout(r,40));const steer=await send(a,'charlie','steer'); const b=await send(a,'foxtrot');console.log('ids',a.runId===steer.runId,b.agentId===a.agentId,b.runId!==a.runId,b.status);console.log('outputs',(await wait(a)).output,(await wait(b)).output,await invoke('sessions'));
const c=await send(a,'golf');await new Promise(r=>setTimeout(r,40));await invoke('cancel',{runId:c.runId});console.log('cancel',(await wait(c)).status);console.log('resume',(await wait(await send(a,'india'))).output);console.log('close',await invoke('close',{agentId:a.agentId}),await invoke('sessions'));try{await send(a,'closed')}catch(e){console.log('rejected',e.message)}
const parent=session.sessionManager.getSessionId();
for (const phase of [1,2]) {
const existing=(await invoke('sessions'))[0];let calls=0;
const step=(context,opts)=>{if(opts.sessionId===parent)return fauxAssistantMessage('Parent done'); const text=JSON.stringify(context.messages);console.log('explorer',phase,calls,text.includes('Investigate the requested question'),text.includes('first-answer'),text.includes('alpha'), context.messages.at(-1).role, JSON.stringify(context.messages.at(-1).content).slice(0,100));return calls++===0?fauxAssistantMessage([fauxToolCall('read',{file:'pi/agents/explorer.md'})],{stopReason:'toolUse'}):fauxAssistantMessage(phase===1?'first-answer':'second-answer')};
local.setResponses([fauxAssistantMessage([phase===1?fauxToolCall('csl_subagent_spawn',{role:'explorer',task:'Inspect file',files:['pi/agents/explorer.md']}):fauxToolCall('csl_subagent_send_message',{agentId:existing.agentId,message:'Inspect again'})],{stopReason:'toolUse'}),...Array(6).fill(step)]);await session.prompt('Parent only');const item=(await invoke('list')).at(-1);console.log('explorer result',item.agentId,(await wait(item)).output);
}
local.setResponses(Array.from({length:4},()=>fauxAssistantMessage('busy '.repeat(90))));const active=await Promise.all(Array.from({length:5},()=>invoke('spawn',{task:'busy'})));const q=active.at(-1);const queued=await send(q,'additional','steer');const after=await send(q,'after');await invoke('close',{agentId:q.agentId});console.log('queued close',queued.runId===q.runId,(await wait(q)).status,(await wait(after)).status,(await invoke('list')).filter(r=>r.status==='running').length);for(const item of active.slice(0,4))await invoke('close',{agentId:item.agentId});
}finally{await session.dispose()}
