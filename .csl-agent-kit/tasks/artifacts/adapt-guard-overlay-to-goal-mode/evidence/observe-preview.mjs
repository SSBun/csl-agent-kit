import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {createRequire} from 'node:module';
import {stripVTControlCharacters} from 'node:util';
const kit='/Users/caishilin/Desktop/personal/csl-agent-kit';
const evidence=path.dirname(new URL(import.meta.url).pathname);
const temp=fs.mkdtempSync('/tmp/gui-');
process.env.CSL_AGENT_KIT_HOME=temp;
process.env.PI_CODING_AGENT_DIR=path.join(temp,'agent');
process.env.PI_OFFLINE='1';
delete process.env.REX_BLOCK;
const require=createRequire(import.meta.url),r=require(path.join(kit,'bin/guards/runtime.js'));
const root='/Users/caishilin/.local/share/mise/installs/node/22.22.3/lib/node_modules/@earendil-works/pi-coding-agent';
const sdk=await import(root+'/dist/index.js');
const {visibleWidth}=await import(root+'/node_modules/@earendil-works/pi-tui/dist/index.js');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const observations={sdk:sdk.VERSION,checks:[],testsRun:false,productionGuardTouched:false};
const observe=(value,label)=>{if(!value)throw Error(label);observations.checks.push(label)};
async function until(read,accept,label){const end=Date.now()+15000;while(Date.now()<end){const v=await read();if(accept(v))return v;await pause(40)}throw Error(label)}
let runtime,mode,input,resize,calls=0;
const server=http.createServer(async(req,res)=>{
 let bytes = '';
 for await (const chunk of req) bytes += chunk;
 const body = JSON.parse(bytes);
 const intent = body.messages.some(message => message.role === 'system' && String(message.content).includes('You interpret direct user input'));
 if (!intent) calls++;
 res.writeHead(200,{'Content-Type':'text/event-stream'});
 const emit=(delta,finish_reason=null)=>res.write('data: '+JSON.stringify({id:'sample',object:'chat.completion.chunk',created:1,model:'overlay',choices:[{index:0,delta,finish_reason}]})+'\n\n');
 if(intent){emit({role:'assistant',content:JSON.stringify({kind:'reply'})});emit({},'stop')}
 else if(calls===1){emit({role:'assistant',content:'Sample interim note.'});emit({tool_calls:[{index:0,id:'call_status_01',type:'function',function:{name:'guard_target_status',arguments:'{}'}}]});emit({},'tool_calls')}
 else {for(const content of ['Live overlay reply. ','Sample tool evidence retained.'])emit({role:'assistant',content});emit({},'stop')}
 res.end('data: [DONE]\n\n');
});
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const agentDir=r.privateDir(process.env.PI_CODING_AGENT_DIR);
 r.write(path.join(agentDir,'models.json'),{providers:{'overlay-local':{baseUrl:`http://127.0.0.1:${server.address().port}/v1`,api:'openai-completions',apiKey:'local-only',models:[{id:'overlay',name:'Overlay observation',reasoning:false,input:['text'],cost:{input:0,output:0,cacheRead:0,cacheWrite:0},contextWindow:32000,maxTokens:500}]}}});
 const modelRuntime=await sdk.ModelRuntime.create({authPath:path.join(agentDir,'auth.json'),modelsPath:path.join(agentDir,'models.json'),allowModelNetwork:false});
 const settingsManager=sdk.SettingsManager.inMemory({quietStartup:true,compaction:{enabled:false},retry:{enabled:false},tuiMode:'fullscreen'});
 const factory=async({sessionManager})=>{const services=await sdk.createAgentSessionServices({cwd:temp,agentDir,modelRuntime,settingsManager,resourceLoaderOptions:{noExtensions:true,noContextFiles:true,noSkills:true,noPromptTemplates:true,noThemes:true,additionalExtensionPaths:[path.join(kit,'pi/extensions/csl-guard.ts'),path.join(kit,'pi/extensions/csl-guard-preview.ts')]}});const created=await sdk.createAgentSessionFromServices({services,sessionManager,model:modelRuntime.getModel('overlay-local','overlay'),thinkingLevel:'off',tools:['guard_manage']});return{...created,services,diagnostics:services.diagnostics}};
 runtime=await sdk.createAgentSessionRuntime(factory,{cwd:temp,agentDir,sessionManager:sdk.SessionManager.create(temp,path.join(temp,'sessions'))});
 const terminal={start(onInput,onResize){input=onInput;resize=onResize},stop(){},write(){},columns:132,rows:46,kittyProtocolActive:true,moveBy(){},hideCursor(){},showCursor(){},clearLine(){},clearFromCursor(){},clearScreen(){},setTitle(){},setProgress(){},setProgramStatus(){}};
 mode=new sdk.InteractiveMode(runtime,{tuiMode:'fullscreen',terminal});await mode.init();
 const screen=()=>{mode.ui.renderNow(true);return(mode.renderer.previousScreen||mode.renderer.previousLines).map(stripVTControlCharacters).join('\n')};
 const component=()=>mode.ui.getFocusedComponent();
 const command=text=>runtime.session.prompt(text);
 const send=async text=>{input('\x1b[200~'+text+'\x1b[201~');input('\r');await pause(70)};
 const open = command('/guard-preview');
 await until(screen,s=>s.includes('DESIGN PREVIEW'),'Preview opens');
 const preview=component();
 const rendered=()=>preview.render(118).map(stripVTControlCharacters).join('\n');
 const initial=rendered();
 observe(initial.includes('GOAL Verify the workspace changes')&&initial.includes('Advancing goal')&&initial.includes('Next check in 120s'),'Preview opens on the Goal and its current activity');
 const header=initial.split('Conversation')[0];
 observe(!header.includes('MODEL')&&!header.includes('ROLE')&&!header.includes('openai / gpt-6'),'Preview header prioritizes the Goal');
 for (const [phase, label, time] of [
  ['setup','Set a goal','Describe your Goal'],
  ['retry','Rechecking goal','Next recheck in 20s'],
  ['waiting','Waiting for approval','main session is waiting'],
  ['paused','Paused','Resume when you are ready'],
  ['complete','Goal complete','3 of 3 criteria verified'],
  ['stopped','Stopped','saved goal is available'],
 ]) {
  await send(`/sample ${phase}`);
  const lines=rendered();
  observe(lines.includes(label)&&lines.includes(time),`Preview renders ${phase} accurately`);
  for (const rows of [12,22,26,33,46]) {
   terminal.rows=rows;resize();
   for (const width of [20,34,44,80,118]) {
    const output=preview.render(width);
    if (output.some(line=>visibleWidth(line)>width)||output.length>rows-2) throw Error(`${phase}: overflow at ${width}x${rows}`);
   }
  }
 }
 observe(true,'Preview sample states fit narrow and wide viewports');
 terminal.rows=46;resize();screen();
 input('\t');
 observe(screen().includes('● Activity'),'Activity tab remains available');
 input('\t');
 observe(screen().includes('● Configuration')&&screen().includes('Completion criteria')&&screen().includes('openai / gpt-6'),'Criteria and technical details stay available in Configuration');
 input('\x1b'); await open;
 const targets=path.join(temp,'guards','targets');
 observe(!fs.existsSync(targets)||!fs.readdirSync(targets).some(id=>r.list(id).length),'Preview actions create no live Guard');
 observations.status='passed';
}catch(error){if(mode?.renderer)fs.writeFileSync(path.join(evidence,'failure-screen.txt'),(mode.renderer.previousScreen||mode.renderer.previousLines||[]).map(stripVTControlCharacters).join('\n'));throw error}
finally{await runtime?.dispose();mode?.ui.stop({preserveScreen:true});mode?.footerDataProvider.dispose();for(const cleanup of mode?.signalCleanupHandlers||[])cleanup();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));fs.rmSync(temp,{recursive:true,force:true})}
fs.writeFileSync(path.join(evidence,'preview-observations.json'),JSON.stringify(observations,null,2)+'\n');console.log(JSON.stringify(observations,null,2));
