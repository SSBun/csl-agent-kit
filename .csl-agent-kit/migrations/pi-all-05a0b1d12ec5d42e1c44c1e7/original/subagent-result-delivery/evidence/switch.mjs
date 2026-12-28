const root=process.env.PI_MODULES+'/@earendil-works/';
const sdk=await import(root+'pi-coding-agent/dist/index.js');
const {fauxProvider,fauxAssistantMessage,fauxToolCall}=await import(root+'pi-ai/dist/providers/faux.js');
const {loadExtensions}=await import(root+'pi-coding-agent/dist/core/extensions/loader.js');
const cwd=process.cwd(),dir=import.meta.dirname;
const m=await sdk.ModelRuntime.create({authPath:dir+'/auth.json',modelsPath:dir+'/models.json'});
const local=fauxProvider({tokensPerSecond:80});m.registerNativeProvider(local.provider);
const loaded=await loadExtensions([cwd+'/pi/extensions/csl-subagent.ts'],cwd,sdk.createEventBus());
const empty={diagnostics:[]};
const make=async(sessionManager,loaded)=>sdk.createAgentSession({modelRuntime:m,model:local.getModel(),agentDir:dir,sessionManager,settingsManager:sdk.SettingsManager.inMemory({retry:{enabled:false}}),resourceLoader:{getExtensions:()=>loaded,getSkills:()=>({...empty,skills:[]}),getPrompts:()=>({...empty,prompts:[]}),getThemes:()=>({...empty,themes:[]}),getAgentsFiles:()=>({agentsFiles:[]}),getSystemPrompt:()=> 'Parent only',getSystemPromptSource:()=>undefined,getAppendSystemPrompt:()=>[],getAppendSystemPromptSources:()=>[],extendResources:()=>{},reload:async()=>{}}});
const {session}=await make(sdk.SessionManager.inMemory(cwd),loaded);
try {
session.subscribe(e=>{if(e.type==='tool_execution_end')console.log('nested',e.isError,e.result?.content?.[0]?.text?.slice(0,120),e.result?.details?.truncation)});const notifications=[],widgets=[];await session.bindExtensions({mode:'tui',uiContext:{notify:s=>notifications.push(s),setWidget:(k,w)=>widgets.push(w)}});await m.setRuntimeApiKey('faux','local-demo');
const invoke=async(name,args={})=>{const tool=session.agent.state.tools.find(t=>t.name==='csl_subagent_'+name); const res=await tool.execute(crypto.randomUUID(),args,new AbortController().signal);return res.details};
const {AgentSessionRuntime}=await import(root+'pi-coding-agent/dist/core/agent-session-runtime.js');const fs=await import('node:fs');
const services={agentDir:dir,cwd,modelRuntime:m};const runtime=new AgentSessionRuntime(session,services,async({sessionManager,sessionStartEvent})=>{
const extensions=await loadExtensions([cwd+'/pi/extensions/csl-subagent.ts'],cwd,sdk.createEventBus());const replacement=await make(sessionManager,extensions);await replacement.session.bindExtensions({});console.log('replacement',sessionStartEvent.reason);return {...replacement,services,diagnostics:[]};});
const target=dir+'/target.jsonl',newId=crypto.randomUUID();fs.writeFileSync(target,JSON.stringify({type:'session',version:3,id:newId,timestamp:new Date().toISOString(),cwd})+'\n');
let sends=0;const send=loaded.runtime.sendMessage;loaded.runtime.sendMessage=(...args)=>{sends++;return send(...args)};
local.setResponses([fauxAssistantMessage('private '.repeat(100)),fauxAssistantMessage('late '.repeat(100))]);const a=await invoke('spawn',{task:'first'}),b=await invoke('spawn',{task:'second'});const activeWait=invoke('wait',{runId:b.runId});await invoke('cancel',{runId:a.runId});for(let n=0;n<300;n++){if((await invoke('list'))[0].finishedAt)break;await new Promise(r=>setTimeout(r,2))}console.log('before', (await invoke('list')).map(r=>[r.status,r.delivery]));console.log('switch',await runtime.switchSession(target));await new Promise(r=>setTimeout(r,200));console.log('new id matches',runtime.session.sessionManager.getSessionId()===newId,'old wait',(await activeWait).status,'old send calls',sends,'replacement custom messages',runtime.session.state.messages.filter(m=>m.role==='custom').length);await runtime.dispose();
}finally{session.dispose()}
