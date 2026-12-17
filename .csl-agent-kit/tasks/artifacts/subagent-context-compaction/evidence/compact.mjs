const root=process.env.PI_MODULES+'/@earendil-works/';
const sdk=await import(root+'pi-coding-agent/dist/index.js');
const {fauxProvider,fauxAssistantMessage,fauxToolCall}=await import(root+'pi-ai/dist/providers/faux.js');
const {loadExtensions}=await import(root+'pi-coding-agent/dist/core/extensions/loader.js');
import fs from 'node:fs';
const cwd=process.cwd(),dir=process.env.DEMO_DIR,phase=process.argv[2];process.env.CSL_AGENT_KIT_HOME=dir+'/home';
const file=dir+'/parent.jsonl';if(phase==='create')fs.writeFileSync(file,JSON.stringify({type:'session',version:3,id:crypto.randomUUID(),timestamp:new Date().toISOString(),cwd})+'\n');
if(phase==='other')fs.copyFileSync(file,dir+'/other.jsonl');
const m=await sdk.ModelRuntime.create({authPath:dir+'/auth.json',modelsPath:dir+'/models.json'});
const local=fauxProvider({tokensPerSecond:30000});m.registerNativeProvider(local.provider);
const loaded=await loadExtensions([cwd+'/pi/extensions/csl-subagent.ts'],cwd,sdk.createEventBus());
const empty={diagnostics:[]};
const {session}=await sdk.createAgentSession({modelRuntime:m,model:local.getModel(),agentDir:dir,sessionManager:phase==='memory'?sdk.SessionManager.inMemory(cwd):sdk.SessionManager.open(phase==='other'?dir+'/other.jsonl':file),settingsManager:sdk.SettingsManager.inMemory({retry:{enabled:false},compaction:{enabled:phase!=='disabled',reserveTokens:127800,keepRecentTokens:30}}),resourceLoader:{getExtensions:()=>loaded,getSkills:()=>({...empty,skills:[]}),getPrompts:()=>({...empty,prompts:[]}),getThemes:()=>({...empty,themes:[]}),getAgentsFiles:()=>({agentsFiles:[]}),getSystemPrompt:()=> 'Parent only',getSystemPromptSource:()=>undefined,getAppendSystemPrompt:()=>[],getAppendSystemPromptSources:()=>[],extendResources:()=>{},reload:async()=>{}}});
try {
session.subscribe(e=>{if(e.type==='tool_execution_end')console.log('nested',e.isError,e.result?.content?.[0]?.text?.slice(0,120),e.result?.details?.truncation)});const notifications=[],widgets=[];await session.bindExtensions({mode:'tui',uiContext:{notify:s=>notifications.push(s),setWidget:(k,w)=>widgets.push(w)}});await m.setRuntimeApiKey('faux','local-demo');
const invoke=async(name,args={})=>{const tool=session.agent.state.tools.find(t=>t.name==='csl_subagent_'+name); const res=await tool.execute(crypto.randomUUID(),args,new AbortController().signal);return res.details};
const wait=r=>invoke('wait',{runId:r.runId}),send=(r,message,mode)=>invoke('send_message',{agentId:r.agentId,message,mode});
let calls=0;const step=(context,options)=>{const s=JSON.stringify(context.messages),summary=options.sessionId?.endsWith(':summary');console.log('input',++calls,summary?'summary':'normal',s.length, ['original-marker','prior-note','next-marker','recent-marker','second-note'].filter(k=>s.includes(k)),context.messages.map(m=>m.role));return fauxAssistantMessage(summary?(s.includes('prior-note')?'second-note':'prior-note'):'answer')};local.setResponses(Array(12).fill(step));
const open=await invoke('sessions');console.log('restore',open.length,open[0]?.compaction,calls);
if(phase==='tools'){
const parent=session.sessionManager.getSessionId();let turn=0;
const tools=(c,o)=>{if(o.sessionId===parent||(!o.sessionId?.endsWith(':summary')&&!JSON.stringify(c.messages).includes('Investigate the requested question')))return fauxAssistantMessage('done');const role=c.messages.map(m=>m.role);const summary=o.sessionId?.endsWith(':summary');console.log('tool request',summary?'summary':'normal',role,JSON.stringify(c.messages).includes('tool-note'));if(summary)return fauxAssistantMessage('tool-note');return turn++<2?fauxAssistantMessage([fauxToolCall('read',{file:'pi/agents/explorer.md'})],{stopReason:'toolUse'}):fauxAssistantMessage('finished')};
local.setResponses([fauxAssistantMessage([fauxToolCall('csl_subagent_spawn',{task:'read '+ 't'.repeat(3000),role:'explorer',files:['pi/agents/explorer.md']})],{stopReason:'toolUse'}),...Array(14).fill(tools)]);await session.prompt('explore');const r=await wait((await invoke('list')).at(-1));console.log('tool result',r.status,r.toolCalls,r.compactionTokens);
}else if(['budget','failure','cancel'].includes(phase)){
let n=0;local.setResponses(Array(7).fill((c,o)=>{n++;const summary=o.sessionId?.endsWith(':summary');console.log('special',phase,summary,JSON.stringify(c.messages).includes('original-marker'));return fauxAssistantMessage(summary?'summary '.repeat(phase==='cancel'?5000:phase==='budget'?1500:1):'done',summary&&phase==='failure'?{stopReason:'length'}:{})}));const a=await invoke('spawn',{task:'original-marker '+'x'.repeat(5000),maxTokens:phase==='budget'?3500:100000});console.log('base',(await wait(a)).status);const b=await send(a,'follow '+'y'.repeat(400));if(phase==='cancel'){await new Promise(r=>setTimeout(r,30));await invoke('cancel',{runId:b.runId})}const res=await wait(b);console.log('observed',phase,res.status,res.compactionFailed,res.compactionTokens,n);
}else {
const a=phase==='create'?await invoke('spawn',{task:'original-marker '+ 'a'.repeat(5000)}):open[0];
if(phase==='create')console.log('first',await wait(a));
const result=await wait(await send(a,phase==='create'?'next-marker '+ 'b'.repeat(1800):'recent-marker '+ 'c'.repeat(300)));console.log('end',result.status,result.output,result.compactionTokens,result.compactionFailed,result.usage.total, (await invoke('sessions'))[0].compaction);
}
const folder=dir+'/home/sessions/pi-subagents';const saved=JSON.parse(JSON.parse(fs.readFileSync(folder+'/'+fs.readdirSync(folder)[0])).payload);console.log('raw preserved',JSON.stringify(saved.conversations[0].history).includes('original-marker'),'raw includes injected note',JSON.stringify(saved.conversations[0].history).includes('prior-note'));
}finally{await session.dispose()}
