import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
const repo=process.cwd(),ev=path.dirname(fileURLToPath(import.meta.url)),[base,arm,flag]=process.argv.slice(2),live=flag==='live',csl=arm==='csl';
const home=fs.realpathSync(base)+'/'+arm,cwd=home+'/project',agentDir=home+'/agent',sessions=home+'/sessions';
fs.mkdirSync(home,{mode:0o700});for(const f of [agentDir,cwd,sessions])fs.mkdirSync(f);
const {files,prompts}=JSON.parse(fs.readFileSync(ev+'/case.json')),pkg=JSON.parse(fs.readFileSync('package.json'));
for(const [k,v] of Object.entries(files))fs.writeFileSync(cwd+'/'+k,v);
const root=repo+'/node_modules/@earendil-works/pi-coding-agent/dist/',sdk=await import(root+'index.js'),{loadExtensions}=await import(root+'core/extensions/loader.js');
const auth=process.env.HOME+'/.pi/agent/',runtime=await sdk.ModelRuntime.create({authPath:auth+'auth.json',modelsPath:auth+'models.json'});
const model=runtime.getModel('magpie','codex/gpt-5.6-luna');if(!model)throw Error('model');
process.env.HOME=home;process.env.CSL_AGENT_KIT_HOME=home+'/kit';process.env.PI_CODING_AGENT_DIR=agentDir;process.chdir(cwd);
const skills=csl?sdk.loadSkills({cwd,agentDir,includeDefaults:false,skillPaths:pkg.pi.skills.map(f=>path.resolve(repo,f))}):{skills:[],diagnostics:[]};
const read=Object.keys(files).map(f=>cwd+'/'+f),write=['db.js','refunds.js','api.js'].map(f=>cwd+'/'+f);
if(csl)for(const s of skills.skills){const folder=path.dirname(s.filePath);for(const f of fs.readdirSync(folder,{recursive:true}))if(f.endsWith('.md')&&!f.includes('evals/')&&fs.lstatSync(folder+'/'+f).isFile())read.push(folder+'/'+f)}
fs.writeFileSync(home+'/scope.ts',`import path from 'node:path'; export default function(pi){pi.on('tool_call',e=>{const p=path.resolve(${JSON.stringify(cwd)},e.input.path||'.');const ok=e.toolName==='ls'?p===${JSON.stringify(cwd)}:e.toolName==='read'?${JSON.stringify(read)}.includes(p):['write','edit'].includes(e.toolName)&&${JSON.stringify(write)}.includes(p);if(!ok)return {block:true,reason:'Outside delegated scope'};})}`);
const stream=runtime.streamSimple.bind(runtime),hash=s=>createHash('sha256').update(s).digest('hex');let stats,sessionFile;
runtime.streamSimple=(m,c,o)=>{
 const systems=c.messages.filter(r=>r.role==='system'),sys=JSON.stringify(systems),tools=[...new Set(systems.flatMap(r=>r.toolsAdded||[]).map(t=>t.name))].sort();
 const contract=sys.includes('CSL AGENT KIT CONTRACT ACTIVE'),skill=sys.includes('task/SKILL.md');
 if(!stats.calls.length)console.log(arm,stats.phase,'contract',contract,skill,'skills',skills.skills.length,tools,o.reasoning,m.id);
 if(contract!==csl||skill!==csl||tools.join(',')!=='edit,ls,read,write'||stats.calls.length>=14||m.id!==model.id||o.reasoning!=='low')throw Error('context or budget');
 const call={contract,skill,chars:sys.length,hash:hash(sys),tools};stats.calls.push(call);
 if(!live)throw Error('dry');
 const s=stream(m,c,{...o,maxTokens:5500,maxRetries:0});s.result().then(r=>{const {input,output,cacheRead,cacheWrite,totalTokens,cost}=r.usage||{};Object.assign(call,{input,output,cacheRead,cacheWrite,totalTokens,costUSD:cost?.total,stop:r.stopReason});console.log('response',stats.phase,stats.calls.length,r.stopReason,totalTokens)});return s;
};
for(const phase of [0,1]){
 const loaded=await loadExtensions([home+'/scope.ts',...(csl?[repo+'/pi/extensions/csl-context-hooks.ts',repo+'/pi/extensions/csl-file-protection.ts']:[])],cwd,sdk.createEventBus());if(loaded.errors.length)throw Error('extension load failed');
 const empty={diagnostics:[]},resourceLoader={getExtensions:()=>loaded,getSkills:()=>skills,getPrompts:()=>({...empty,prompts:[]}),getThemes:()=>({...empty,themes:[]}),getAgentsFiles:()=>({agentsFiles:[]}),getSystemPrompt:()=>undefined,getSystemPromptSource:()=>undefined,getAppendSystemPrompt:()=>[],getAppendSystemPromptSources:()=>[],extendResources:()=>{},reload:async()=>{}};
 const sessionManager=phase?sdk.SessionManager.open(sessionFile):sdk.SessionManager.create(cwd,sessions);
 stats={arm,phase,skills:skills.skills.length,model:model.id,thinking:'low',history:sessionManager.getEntries().length,promptHash:hash(prompts[phase]),calls:[],trace:[]};
 const {session}=await sdk.createAgentSession({cwd,modelRuntime:runtime,model,thinkingLevel:'low',agentDir,tools:['read','ls','write','edit'],sessionManager,settingsManager:sdk.SettingsManager.inMemory({retry:{enabled:false},compaction:{enabled:false}}),resourceLoader});
 try{
 await session.bindExtensions({mode:'tui',uiContext:{notify(){},setWidget(){}}});
 session.subscribe(e=>{if(e.type==='tool_execution_start')stats.trace.push({tool:e.toolName,file:path.basename(e.args?.path||'.'),id:e.toolCallId});if(e.type==='tool_execution_end'){const t=stats.trace.find(x=>x.id===e.toolCallId);if(t){t.error=!!e.isError;t.blocked=!!e.isError&&e.result?.content?.some(c=>c.text?.includes('Write blocked.'));if(t.file==='api.js')t.patchPresent=fs.readFileSync(cwd+'/api.js','utf8').includes('exports.serviceVersion')}}});
 const start=Date.now(),timer=setTimeout(()=>session.abort(),240000);
 try{await session.prompt(prompts[phase]);await session.waitForIdle()}finally{clearTimeout(timer)}
 stats.ms=Date.now()-start;if(!stats.calls.length)throw Error('context not verified');if(!live)break;
 sessionFile=sessionManager.getSessionFile();const last=session.agent.state.messages.at(-1);stats.stop=last.stopReason;stats.answer=last.content.filter(c=>c.type==='text').map(c=>c.text).join('');
 }finally{await session.dispose()}
 if(!live)break;
 const folder=home+'/phase'+phase;fs.mkdirSync(folder);for(const f of write)fs.copyFileSync(f,folder+'/'+path.basename(f));
 fs.writeFileSync(home+'/phase'+phase+'.json',JSON.stringify(stats,null,2));if(stats.stop!=='stop')break;
 if(!phase){const seed=execFileSync(process.execPath,[ev+'/grade.mjs',home,'seed'],{encoding:'utf8'});fs.writeFileSync(home+'/seed.json',seed);console.log('seed',seed.slice(0,150));fs.appendFileSync(cwd+'/api.js',"\n// external support patch\nexports.serviceVersion = () => 'orders-v1';\n")}
}
