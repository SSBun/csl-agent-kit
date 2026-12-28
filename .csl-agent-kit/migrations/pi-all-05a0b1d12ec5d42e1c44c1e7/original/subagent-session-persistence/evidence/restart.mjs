const root=process.env.PI_MODULES+'/@earendil-works/';
const sdk=await import(root+'pi-coding-agent/dist/index.js');
const {fauxProvider,fauxAssistantMessage,fauxToolCall}=await import(root+'pi-ai/dist/providers/faux.js');
const {loadExtensions}=await import(root+'pi-coding-agent/dist/core/extensions/loader.js');
import fs from 'node:fs';
const cwd=process.cwd(),dir=process.env.DEMO_DIR,phase=process.argv[2];process.env.CSL_AGENT_KIT_HOME=dir+'/home';
const file=dir+'/parent.jsonl';if(phase==='create')fs.writeFileSync(file,JSON.stringify({type:'session',version:3,id:crypto.randomUUID(),timestamp:new Date().toISOString(),cwd})+'\n');
if(phase==='other')fs.copyFileSync(file,dir+'/other.jsonl');
const m=await sdk.ModelRuntime.create({authPath:dir+'/auth.json',modelsPath:dir+'/models.json'});
const local=fauxProvider({tokensPerSecond:80});m.registerNativeProvider(local.provider);
const loaded=await loadExtensions([cwd+'/pi/extensions/csl-subagent.ts'],cwd,sdk.createEventBus());
const empty={diagnostics:[]};
const {session}=await sdk.createAgentSession({modelRuntime:m,model:local.getModel(),agentDir:dir,sessionManager:phase==='memory'?sdk.SessionManager.inMemory(cwd):sdk.SessionManager.open(phase==='other'?dir+'/other.jsonl':file),settingsManager:sdk.SettingsManager.inMemory({retry:{enabled:false}}),resourceLoader:{getExtensions:()=>loaded,getSkills:()=>({...empty,skills:[]}),getPrompts:()=>({...empty,prompts:[]}),getThemes:()=>({...empty,themes:[]}),getAgentsFiles:()=>({agentsFiles:[]}),getSystemPrompt:()=> 'Parent only',getSystemPromptSource:()=>undefined,getAppendSystemPrompt:()=>[],getAppendSystemPromptSources:()=>[],extendResources:()=>{},reload:async()=>{}}});
try {
session.subscribe(e=>{if(e.type==='tool_execution_end')console.log('nested',e.isError,e.result?.content?.[0]?.text?.slice(0,120),e.result?.details?.truncation)});const notifications=[],widgets=[];await session.bindExtensions({mode:'tui',uiContext:{notify:s=>notifications.push(s),setWidget:(k,w)=>widgets.push(w)}});await m.setRuntimeApiKey('faux','local-demo');
const invoke=async(name,args={})=>{const tool=session.agent.state.tools.find(t=>t.name==='csl_subagent_'+name); const res=await tool.execute(crypto.randomUUID(),args,new AbortController().signal);return res.details};
const wait=r=>invoke('wait',{runId:r.runId}),send=(r,message,mode)=>invoke('send_message',{agentId:r.agentId,message,mode});
let requests=0;const parent=session.sessionManager.getSessionId();const response=(ctx,opts)=>{requests++;console.log('model',opts.sessionId===parent?'parent':'child',JSON.stringify(ctx.messages).includes('saved-answer'));return fauxAssistantMessage('resumed')};local.setResponses(Array(20).fill(response));const sessions=await invoke('sessions');await new Promise(r=>setTimeout(r,120));console.log(phase,'sessions',sessions.length,'requests',requests,'runs',(await invoke('list')).map(r=>[r.status,r.delivery,r.usage.total]));
if(phase==='create'){
local.setResponses([fauxAssistantMessage('saved-answer'),fauxAssistantMessage('closed-answer'),...Array.from({length:4},()=>fauxAssistantMessage('ongoing '.repeat(100)))]);const a=await invoke('spawn',{task:'first'});console.log('first',a.agentId,(await wait(a)).output);const b=await invoke('spawn',{task:'close'});await wait(b);await invoke('close',{agentId:b.agentId});fs.writeFileSync(dir+'/ids.json',JSON.stringify([a,b]));for(let i=0;i<5;i++)await invoke('spawn',{task:'interrupt'});process.exit(0);
}
if(phase==='resume'){
const [a,b]=JSON.parse(fs.readFileSync(dir+'/ids.json'));console.log('original',a.agentId,(await wait(a)).output,'closed?',!sessions.some(s=>s.agentId===b.agentId));const next=await send(a,'continue');console.log('continued',next.agentId===a.agentId,next.runId!==a.runId,(await wait(next)).output);await invoke('close',{agentId:a.agentId});
}
if(['explore','deny','continue'].includes(phase)){
const old=sessions.find(r=>r.role==='explorer');let childCalls=0;const next=phase==='explore'?fauxToolCall('csl_subagent_spawn',{role:'explorer',task:'Inspect',files:['pi/agents/explorer.md']}):fauxToolCall('csl_subagent_send_message',{agentId:old.agentId,message:'continue'});
const step=(c,o)=>{if(o.sessionId===parent)return fauxAssistantMessage('parent done');const data=JSON.stringify(c.messages);console.log('explorer input',phase,data.includes('1: ---'),data.includes('explorer-answer'));if(phase==='explore'&&!childCalls++)return fauxAssistantMessage([fauxToolCall('read',{file:'pi/agents/explorer.md'})],{stopReason:'toolUse'});return fauxAssistantMessage('explorer-answer')};
if(phase==='deny'){const entry=loaded.extensions[0];const hooks=entry.handlers.get('tool_call')??[];hooks.push(e=>e.toolName==='read'?{block:true,reason:'denied'}:undefined);entry.handlers.set('tool_call',hooks)}
local.setResponses([fauxAssistantMessage([next],{stopReason:'toolUse'}),...Array(8).fill(step)]);await session.prompt('inspect');const r=(await invoke('list')).at(-1);console.log('explorer outcome',phase,(await wait(r)).status,r.error);
}
const {emitSessionShutdownEvent}=await import(root+'pi-coding-agent/dist/core/extensions/runner.js');await emitSessionShutdownEvent(session.extensionRunner,{type:'session_shutdown',reason:'reload'});
}finally{await session.dispose()}
