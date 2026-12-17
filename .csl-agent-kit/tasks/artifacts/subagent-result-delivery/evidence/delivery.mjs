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
const parent=session.sessionManager.getSessionId(), sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));let wakes=0;
const reply=(c,o)=>{if(o.sessionId===parent){wakes++;console.log('parent',JSON.parse(c.messages.at(-1).content[0].text.split('\n').at(-1)).map(r=>[r.status,r.output,r.error]));return fauxAssistantMessage('ack')}return fauxAssistantMessage('child-result')};local.setResponses(Array(35).fill(reply));
const spawn=()=>invoke('spawn',{task:'demo'}),wait=r=>invoke('wait',{runId:r.runId}),list=async()=>console.log('states',wakes,(await invoke('list')).map(r=>r.delivery).join(','));
await Promise.all([spawn(),spawn(),spawn().then(wait)]);await sleep(480);await list();
const run=await spawn();const ac=new AbortController();const waiting=session.agent.state.tools.find(t=>t.name==='csl_subagent_wait').execute('wait',{runId:run.runId},ac.signal);ac.abort();await waiting.catch(e=>console.log('interrupt',e.message));await sleep(350);await list();
local.setResponses([fauxAssistantMessage([fauxToolCall('csl_subagent_spawn',{task:'busy'})],{stopReason:'toolUse'}),...Array(8).fill((c,o)=>o.sessionId===parent&&c.messages.at(-1).role==='toolResult'?fauxAssistantMessage('busy '.repeat(35)):reply(c,o))]);await session.prompt('busy parent');await sleep(450);await list();
local.setResponses(Array(10).fill(reply));const cancelled=await spawn();await invoke('cancel',{runId:cancelled.runId});await invoke('spawn',{task:'demo',timeoutMs:1});await invoke('spawn',{task:'demo',maxTokens:1});await sleep(400);await list();
const original=loaded.runtime.sendMessage;loaded.runtime.sendMessage=()=>{throw new Error('offline')};const recovery=await spawn();await sleep(200);console.log('failed send',(await invoke('list')).at(-1).delivery,(await wait(recovery)).output);loaded.runtime.sendMessage=original;
const {emitSessionShutdownEvent}=await import(root+'pi-coding-agent/dist/core/extensions/runner.js');const last=await spawn();await invoke('cancel',{runId:last.runId});await emitSessionShutdownEvent(session.extensionRunner,{type:'session_shutdown',reason:'reload'});await sleep(150);await list();
}finally{await session.dispose()}
