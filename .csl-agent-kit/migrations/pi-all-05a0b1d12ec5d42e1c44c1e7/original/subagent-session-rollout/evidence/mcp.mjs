import {SessionRuns} from './pi/lib/subagent-runtime.ts';
import {ModelRuntime,SessionManager,SettingsManager,DefaultResourceLoader,createAgentSession,createMcpExtension} from '@earendil-works/pi-coding-agent';
import {fauxProvider,fauxAssistantMessage as answer,fauxToolCall} from '@earendil-works/pi-ai';
import {Type} from 'typebox';import fs from 'node:fs';import os from 'node:os';import assert from 'node:assert/strict';
const cwd=fs.realpathSync(fs.mkdtempSync(os.tmpdir()+'/bridge-'));process.env.CSL_AGENT_KIT_HOME=cwd;
const p=fauxProvider(),m=await ModelRuntime.create({authPath:cwd+'/auth.json',modelsPath:null,allowModelNetwork:false,refreshOnCreate:false});m.registerNativeProvider(p.provider);await m.setRuntimeApiKey('faux','local-only');
const server=`const fs=require('node:fs');fs.appendFileSync('events','start\\n');require('node:readline').createInterface({input:process.stdin}).on('line',line=>{const {id,method,params}=JSON.parse(line);if(id===undefined)return;fs.appendFileSync('events',method+'\\n');const result=method==='initialize'?{protocolVersion:params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:'demo',version:'1'}}:method==='tools/list'?{tools:[{name:'echo',description:'echo',inputSchema:{type:'object',properties:{}}}]}:{content:[{type:'text',text:'mcp-marker'}]};console.log(JSON.stringify({jsonrpc:'2.0',id,result}))}).on('close',()=>fs.appendFileSync('events','stop\\n'))`;
const name='mcp__demo__echo';const settingsManager=SettingsManager.inMemory({retry:{enabled:false}});
const hooks=[];const extension=pi=>{pi.on('tool_call',event=>{hooks.push(event.toolName)});pi.on('session_shutdown',()=>{hooks.push('shutdown')})};
const loader=new DefaultResourceLoader({cwd,agentDir:cwd,settingsManager,noExtensions:true,noSkills:true,noThemes:true,noPromptTemplates:true,noContextFiles:true,extensionFactories:[extension,createMcpExtension({loadConfig:()=>({servers:[{name:'demo',source:'fixture',config:{command:process.execPath,args:['-e',server],cwd,exposure:'direct'}}],errors:[]})})]});
await loader.reload();let result,seen,approve=0;const runs=new SessionRuns();
const probe={name:'probe',label:'Probe',parameters:Type.Object({}),description:'Fixture',async execute(_id,_args,_signal,_update,ctx){
 console.log('host tools',ctx.tools.map(t=>t.name));
 const proxy=new Proxy(ctx,{get(target,key){if(key==='hasUI')return true;if(key==='ui')return {confirm:async()=>{approve++;return true}};return target[key]}});
 const job=await runs.spawn(proxy,'off',{task:'echo',role:'agent',input:{tools:[name]},timeoutMs:5000});result=await runs.wait(job.runId);return {content:[{type:'text',text:'ok'}],details:{}};
}};
const {session}=await createAgentSession({cwd,agentDir:cwd,model:p.getModel(),modelRuntime:m,sessionManager:SessionManager.inMemory(cwd),settingsManager,resourceLoader:loader,tools:['probe',name],customTools:[probe]});
const tool=(name,args)=>answer([fauxToolCall(name,args)],{stopReason:'toolUse'});
try{await session.bindExtensions({});p.setResponses([tool('probe',{}),tool('host_call',{name,args:{}}),c=>{seen=JSON.stringify(c.messages);return answer('child')},answer('parent')]);await session.prompt('start');console.log(result?.status,hooks,approve);assert.equal(result?.output,'child');assert.ok(seen.includes('mcp-marker'));assert.equal(approve,1);assert.ok(hooks.includes(name));}
finally{runs.shutdown();await session.extensionRunner.emit({type:'session_shutdown',reason:'quit'});session.dispose();await new Promise(r=>setTimeout(r,150));const events=fs.existsSync(cwd+'/events')?fs.readFileSync(cwd+'/events','utf8'):'';console.log(events,hooks);fs.rmSync(cwd,{recursive:true,force:true});}
