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
const rows=await invoke('sessions');const runs=await invoke('list');console.log(phase,rows.map(s=>s.persistence),runs.map(r=>r.status));
if(phase==='create'){
 local.setResponses([fauxAssistantMessage('initial')]);const a=await invoke('spawn',{task:'one'});console.log((await wait(a)).output);fs.writeFileSync(dir+'/ready','1');
 for(let i=0;!fs.existsSync(dir+'/stop');i++){if(i>500)throw Error('timeout');await new Promise(r=>setTimeout(r,30))}
 local.setResponses([fauxAssistantMessage('latest')]);console.log((await wait(await send(a,'second'))).output);
 for(const handler of loaded.extensions[0].handlers.get('session_shutdown'))await handler({reason:'reload'},{sessionManager:session.sessionManager,mode:'tui',ui:{setWidget(){}}});
 const {sessionStore}=await import(cwd+'/pi/lib/subagent-store.ts');const next=sessionStore({cwd,sessionManager:session.sessionManager});console.log('reload released before exit',!next.readOnly);next.close();
}else if(phase==='reader'){
 for(const [tool,args] of [['spawn',{task:'no'}],['send_message',{agentId:rows[0].agentId,message:'no'}],['cancel',{runId:runs[0].runId}],['wait',{runId:runs[0].runId}],['close',{agentId:rows[0].agentId}]]){try{await invoke(tool,args);throw Error('unexpected success')}catch(e){if(!e.message.includes('Read-only'))throw e;console.log('blocked',tool)}}
}else if(phase==='crash'){
 local.setResponses([fauxAssistantMessage('running '.repeat(300))]);await send(rows[0],'third');await new Promise(r=>setTimeout(r,150));fs.writeFileSync(dir+'/crash','1');await new Promise(r=>setTimeout(r,30000));
}else if(phase==='recover'){
 local.setResponses([ctx=>{console.log('latest visible',JSON.stringify(ctx.messages).includes('latest'));return fauxAssistantMessage('recovered')}]);console.log((await wait(await send(rows[0],'resume'))).output);
}
}finally{await session.dispose()}
