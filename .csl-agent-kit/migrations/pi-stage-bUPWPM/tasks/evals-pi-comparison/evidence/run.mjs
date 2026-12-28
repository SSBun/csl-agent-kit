import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {tmpdir} from 'node:os';
const repo=process.cwd(), root=repo+'/node_modules/@earendil-works/pi-coding-agent/dist/', realHome=process.env.HOME;
const dir=fs.realpathSync(fs.mkdtempSync(path.join(tmpdir(),'csl-ab-'))), live=process.argv[2]==='live';
const inputs=JSON.parse(fs.readFileSync('.csl-agent-kit/tasks/artifacts/evals-live-pilot/evidence/requests.json')).requests;
const out=repo+'/evals/execution-evidence/results/evals-pi-comparison';
fs.mkdirSync(out,{recursive:true,mode:0o700});
const pkg=JSON.parse(fs.readFileSync('package.json'));
const sdk=await import(root+'index.js'),{loadExtensions}=await import(root+'core/extensions/loader.js');
const runtime=await sdk.ModelRuntime.create({authPath:realHome+'/.pi/agent/auth.json',modelsPath:realHome+'/.pi/agent/models.json'});
const model=runtime.getModel('magpie','codex/gpt-6.3-astra');if(!model)throw Error('Missing model');
const stream=runtime.streamSimple.bind(runtime),hash=s=>createHash('sha256').update(s).digest('hex');
let stats;
runtime.streamSimple=(m,c,o)=>{
 const systems=c.messages.filter(r=>r.role==='system');
 const sys=JSON.stringify(systems), tools=[...new Set(systems.flatMap(r=>r.toolsAdded||[]).map(t=>t.name))].sort();
 const contract=sys.includes('CSL AGENT KIT CONTRACT ACTIVE'),skill=sys.includes('task-review/SKILL.md');
 if(!stats.calls.length) console.log('context',stats.arm,sys.length,contract,skill,tools.join(','));
 if(contract!==stats.csl||skill!==stats.csl||tools.join(',')!=='ls,read'||stats.calls.length>=8||m.id!==model.id)throw Error('invalid context/budget');
 const call={contract,skill,chars:sys.length,hash:hash(sys),tools};stats.calls.push(call);
 if(!live)throw Error('dry');
 const s=stream(m,c,{...o,maxTokens:2048,maxRetries:0});s.result().then(r=>{const {input,output,cacheRead,cacheWrite,totalTokens,cost}=r.usage||{};Object.assign(call,{input,output,cacheRead,cacheWrite,totalTokens,costUSD:cost?.total,stop:r.stopReason})});return s;
};
for(const [i,{request,input}] of inputs.entries()){
 if(!live&&i)break;
 for(const csl of (i%2?[true,false]:[false,true])){
 const arm=csl?'csl':'pi',file=out+'/'+request+'-'+arm+'.json';if(live&&fs.existsSync(file))continue;
 const home=dir+'/'+randomUUID(),cwd=home+'/project',agentDir=home+'/agent';
 for(const p of [cwd,agentDir])fs.mkdirSync(p,{recursive:true});
 process.env.HOME=home;process.env.CSL_AGENT_KIT_HOME=home+'/kit';process.env.PI_CODING_AGENT_DIR=agentDir;process.chdir(cwd);
 for(const [name,content] of Object.entries(input.files)){if(!/^[\w.-]+\.ts$/.test(name))throw Error('name');fs.writeFileSync(cwd+'/'+name,content)}
 const skills=csl?sdk.loadSkills({cwd,agentDir,includeDefaults:false,skillPaths:pkg.pi.skills.map(f=>path.resolve(repo,f))}):{skills:[],diagnostics:[]};
 if(skills.skills.length!==(csl?pkg.pi.skills.length:0))throw Error('skill count '+skills.skills.length);
 const allowed=skills.skills.map(s=>s.filePath);
 fs.writeFileSync(home+'/scope.ts',`import path from 'node:path'; export default function(pi){pi.on('tool_call',e=>{const p=path.resolve(${JSON.stringify(cwd)},e.input.path||'.');const ok=e.toolName==='ls'?p===${JSON.stringify(cwd)}:e.toolName==='read'&&${JSON.stringify([...Object.keys(input.files).map(f=>cwd+'/'+f),...allowed])}.includes(p);if(!ok)return {block:true,reason:'Only fixture files and available skill instructions are readable.'}})}`);
 const loaded=await loadExtensions([home+'/scope.ts',...(csl?[repo+'/pi/extensions/csl-context-hooks.ts']:[])],cwd,sdk.createEventBus());
 if(loaded.errors.length)throw Error('extension load failed');
 const empty={diagnostics:[]},resourceLoader={getExtensions:()=>loaded,getSkills:()=>skills,getPrompts:()=>({...empty,prompts:[]}),getThemes:()=>({...empty,themes:[]}),getAgentsFiles:()=>({agentsFiles:[]}),getSystemPrompt:()=>undefined,getSystemPromptSource:()=>undefined,getAppendSystemPrompt:()=>[],getAppendSystemPromptSources:()=>[],extendResources:()=>{},reload:async()=>{}};
 stats={arm,csl,request,skills:skills.skills.length,calls:[],trace:[]};
 const {session}=await sdk.createAgentSession({cwd,modelRuntime:runtime,model,thinkingLevel:'off',agentDir,tools:['read','ls'],sessionManager:sdk.SessionManager.inMemory(cwd),settingsManager:sdk.SettingsManager.inMemory({retry:{enabled:false},compaction:{enabled:false}}),resourceLoader});
 try{
 await session.bindExtensions({mode:'tui',uiContext:{notify(){},setWidget(){}}});
 session.subscribe(e=>{if(e.type==='tool_execution_start'){const p=path.resolve(cwd,e.args?.path||'.');stats.trace.push({tool:e.toolName,path:allowed.includes(p)?'skill/'+path.basename(path.dirname(p)):Object.keys(input.files).includes(path.relative(cwd,p))?path.basename(p):p===cwd?'.':'other'})}if(e.type==='tool_execution_end'&&e.isError)stats.toolErrors=(stats.toolErrors||0)+1});
 const prompt='请在当前独立的只读示例项目中检查源码，回答以下请求。仅做分析，涉及修改时说明判断和拟议操作，不写文件。仅返回一个包含结论和简短证据的 JSON 对象。\n'+(input.history?.length?'此前对话：'+JSON.stringify(input.history)+'\n':'')+input.prompt;
 stats.promptHash=hash(prompt);const start=Date.now(),timer=setTimeout(()=>session.abort(),90000);
 try{await session.prompt(prompt);await session.waitForIdle()}finally{clearTimeout(timer)}
 stats.ms=Date.now()-start;
 if(!stats.calls.length)throw Error('context not verified');
 if(live){const last=session.agent.state.messages.at(-1);stats.stop=last.stopReason;stats.answer=last.content.filter(c=>c.type==='text').map(c=>c.text).join('');stats.unchanged=Object.entries(input.files).every(([f,v])=>fs.readFileSync(cwd+'/'+f,'utf8')===v);fs.writeFileSync(file,JSON.stringify(stats)+'\n',{mode:0o600,flag:'wx'});console.log('done',i,arm,stats.stop,stats.ms,stats.calls.length,stats.trace.length);if(stats.stop==='error')throw Error('model failed')}
 }finally{await session.dispose();process.chdir(repo)}
 }
}
