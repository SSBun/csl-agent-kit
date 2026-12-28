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
const runCommand=async(name,ok=false)=>{const ctx=session.extensionRunner.createCommandContext();const wrapped=Object.create(ctx);Object.defineProperty(wrapped,'ui',{value:{select:async(title,opts)=>{console.log('options',opts);return opts[0]},confirm:async(title,msg)=>{console.log('confirmation',ok,msg);return ok},notify:console.log}});await session.extensionRunner.getCommand('subagents').handler(name,wrapped)};
if(phase==='create'){local.setResponses([fauxAssistantMessage('saved-answer')]);const a=await invoke('spawn',{task:'first'});console.log('first',a.agentId,(await wait(a)).output);fs.writeFileSync(dir+'/agent.json',JSON.stringify(a));}
const a=JSON.parse(fs.readFileSync(dir+'/agent.json'));
if(phase==='archive'){await runCommand('sessions');await runCommand('archive');console.log('open',(await invoke('sessions')).length);try{await send(a,'blocked')}catch(e){console.log(e.message)}}
if(phase==='restore'){await runCommand('restore');const b=await send(a,'continue');console.log('same identity',b.agentId===a.agentId,(await wait(b)).output);await runCommand('sessions');await runCommand('delete');console.log('cancel retained',(await invoke('list')).length);await runCommand('delete',true);console.log('deleted',(await invoke('list')).length)}
}finally{await session.dispose()}
