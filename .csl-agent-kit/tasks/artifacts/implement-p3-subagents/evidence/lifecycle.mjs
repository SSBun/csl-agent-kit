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
local.setResponses([...Array.from({length:4},()=>fauxAssistantMessage('busy '.repeat(80))),fauxAssistantMessage('admitted'),fauxAssistantMessage('next'),fauxAssistantMessage('prefix',{stopReason:'length'})]);
const spawn=()=>invoke('spawn',{task:'Local demonstration'}), by=r=>({runId:r.runId}), wait=r=>invoke('wait',by(r)), cancel=r=>invoke('cancel',by(r));
const [a,b,c,d,e,f,g]=await Promise.all(Array.from({length:7},spawn));console.log('initial', (await invoke('list')).map(r=>r.status), widgets.at(-1)?.[0]);
await cancel(e);await cancel(e);await cancel(a);await wait(a);console.log('promotion',(await invoke('list')).map(r=>r.status));await cancel(b);await wait(b);console.log('promoted outputs',(await wait(f)).output,(await wait(g)).output);await cancel(c);await cancel(d);await wait(c);await wait(d);console.log('partial',await wait(await spawn()));console.log('notifications',notifications.length,new Set(notifications.map(n=>n.slice(0,8))).size,widgets.length,widgets.at(-1));
const {emitSessionShutdownEvent}=await import(root+'pi-coding-agent/dist/core/extensions/runner.js');
for(const reason of ['resume','reload','quit']){
local.setResponses(Array.from({length:4},()=>fauxAssistantMessage('busy '.repeat(80))));
const pending=await Promise.all(Array.from({length:5},spawn));
const settled=pending.map(wait);const n=notifications.length;
await emitSessionShutdownEvent(session.extensionRunner,{type:'session_shutdown',reason});
console.log(reason,(await Promise.all(settled)).map(r=>r.status).join(','),'notifications',notifications.length-n,'widget',widgets.at(-1),'retained',(await invoke('list')).length);
}
} finally {await session.dispose();}
