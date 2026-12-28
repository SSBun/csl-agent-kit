import fs from 'node:fs';
import path from 'node:path';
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
const root='/Users/caishilin/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/pi-coding-agent';
const sdk=await import(root+'/dist/index.js');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const observations={sdk:sdk.VERSION,checks:[],testsRun:false,productionGuardTouched:false};
const before=process.argv.includes('--before');
const observe=(value,label)=>{if(!value)throw Error(label);observations.checks.push(label)};
async function until(read,accept,label){const end=Date.now()+15000;while(Date.now()<end){const v=await read();if(accept(v))return v;await pause(40)}throw Error(label)}
let runtime,mode,input;
let intent, reply, postTool, releaseTool, releaseEvaluation;
let holdTool = false;
const server = http.createServer(async (req, res) => {
 let bytes = '';
 for await (const chunk of req) bytes += chunk;
 const {messages}=JSON.parse(bytes);
 const system = messages.find(message => message.role === 'system')?.content || '';
 const classifier = String(system).includes('You interpret direct user input');
 const evaluator = String(system).includes('You are the independent referee for a delegated Pi goal');
 const last = messages.at(-1);
 const emit = (delta, finish_reason = null) => res.write(`data: ${JSON.stringify({id:'sample',object:'chat.completion.chunk',created:1,model:'overlay',choices:[{index:0,delta,finish_reason}]})}\n\n`);
 const start = () => res.writeHead(200, { 'Content-Type': 'text/event-stream' });
 const end = (reason = 'stop') => { emit({},reason); res.end('data: [DONE]\n\n'); };
 const send = content => { start(); emit({role:'assistant',content}); end(); };
 if (evaluator) {
  const wait = () => send('{"kind":"wait"}');
  if (String(last.content).includes('hold-evaluation-for-queue')) releaseEvaluation = wait;
  else wait();
 } else if (classifier) {
  const {userInput}=JSON.parse(last.content);
  intent = {
   release: () => send(JSON.stringify(userInput === 'Set schedule to 900 seconds' ? {kind:'propose',actions:[{type:'schedule',value:{intervalSeconds:900}}],message:'Set the schedule to 900 seconds.'} : {kind:'reply'})),
   fail: () => { res.writeHead(503, {'Content-Type':'application/json'}); res.end(JSON.stringify({error:{message:'Sample service failure'}})); },
  };
 } else if (last.role === 'tool') {
  postTool = {
   start: () => { start(); emit({role:'assistant',content:'Guard reply is streaming.'}); },
   finish: () => end(),
  };
 } else {
  reply = {
   lookUp: () => {
    start();
    emit({role:'assistant',reasoning_content:'PRIVATE_REASONING_SENTINEL'});
    emit({content:'Public intermediate text.'});
    emit({tool_calls:[{index:0,id:'call_guard_status',type:'function',function:{name:'guard_target_status',arguments:'{}'}}]});
    end('tool_calls');
   },
   fail: () => { res.writeHead(503, {'Content-Type':'application/json'}); res.end(JSON.stringify({error:{message:'Sample daemon failure'}})); },
  };
 }
});
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const agentDir=r.privateDir(process.env.PI_CODING_AGENT_DIR);
 r.write(path.join(agentDir,'models.json'),{providers:{'overlay-local':{baseUrl:`http://127.0.0.1:${server.address().port}/v1`,api:'openai-completions',apiKey:'local-only',models:[{id:'overlay',name:'Overlay observation',reasoning:false,input:['text'],cost:{input:0,output:0,cacheRead:0,cacheWrite:0},contextWindow:32000,maxTokens:500}]}}});
 const modelRuntime=await sdk.ModelRuntime.create({authPath:path.join(agentDir,'auth.json'),modelsPath:path.join(agentDir,'models.json'),allowModelNetwork:false});
 const settingsManager=sdk.SettingsManager.inMemory({quietStartup:true,compaction:{enabled:false},retry:{enabled:false},tuiMode:'fullscreen'});
 const factory=async({sessionManager})=>{const services=await sdk.createAgentSessionServices({cwd:temp,agentDir,modelRuntime,settingsManager,resourceLoaderOptions:{noExtensions:true,noContextFiles:true,noSkills:true,noPromptTemplates:true,noThemes:true,additionalExtensionPaths:[path.join(kit,'pi/extensions/csl-guard.ts'),path.join(kit,'pi/extensions/csl-guard-preview.ts')]}});const created=await sdk.createAgentSessionFromServices({services,sessionManager,model:modelRuntime.getModel('overlay-local','overlay'),thinkingLevel:'off',tools:['guard_manage']});return{...created,services,diagnostics:services.diagnostics}};
 runtime=await sdk.createAgentSessionRuntime(factory,{cwd:temp,agentDir,sessionManager:sdk.SessionManager.create(temp,path.join(temp,'sessions'))});
 const terminal={start(onInput){input=onInput},stop(){},write(){},columns:132,rows:46,kittyProtocolActive:true,moveBy(){},hideCursor(){},showCursor(){},clearLine(){},clearFromCursor(){},clearScreen(){},setTitle(){},setProgress(){},setProgramStatus(){}};
 mode=new sdk.InteractiveMode(runtime,{tuiMode:'fullscreen',terminal});await mode.init();
 const {TargetBridge} = require(path.join(kit, 'bin/guards/bridge.js'));
 const handle = TargetBridge.prototype.handle;
 TargetBridge.prototype.handle = function(method, params, ...args) {
  const result = handle.call(this, method, params, ...args);
  if (holdTool && method === 'status' && Object.keys(params).length === 0) {
   holdTool = false;
   return new Promise(resolve => { releaseTool = () => resolve(result); });
  }
  return result;
 };
 const screen=()=>{mode.ui.renderNow(true);return(mode.renderer.previousScreen||mode.renderer.previousLines).map(stripVTControlCharacters).join('\n')};
 const component=()=>mode.ui.getFocusedComponent();
 const command=text=>runtime.session.prompt(text);
 const send=async text=>{input('\x1b[200~'+text+'\x1b[201~');input('\r');await pause(70)};
 const create = async name => command('/guard create '+JSON.stringify({name,role:'Observer',goal:'Inspect the isolated reply',responsibilities:['Read target evidence'],completionCriteria:['Reply recorded'],hooks:[],schedule:{intervalSeconds:600}}));
 await create('Progress observation');
 const target = fs.readdirSync(path.join(temp, 'guards', 'targets'))[0];
 const config = await until(()=>r.list(target)[0],Boolean,'Guard created');
 const inspect = () => r.request(r.credentials(config), 'inspect', {}, 3000).catch(() => null);
 await until(inspect,s=>s?.status==='monitoring','Guard initialized');
 let pending;
 const open = async () => {
  pending = command(`/guard chat ${config.guardId}`);
  return until(component,c=>c?.viewer && c.state.controller,'Overlay connected');
 };
 const close = async () => { input('\x1b'); await pending; };
 const layout = (view, width = 118) => {
  view.render(width);
  return view.overlay.content.render(width - 4).map(stripVTControlCharacters).join('\n');
 };
 let view = await open();
 input('\x1b[200~Show progress during local lookup\x1b[201~');
 input('\r');
 if (!before) observe(screen().includes('Guard is processing your message'), 'The first frame after Enter shows the processing indicator');
 await until(()=>intent,Boolean,'Interpretation started');
 if (before) {
  observe(screen().includes('[PENDING]') && !screen().includes('Guard is processing your message'), 'Only the user-title pending tag appears during interpretation');
 } else {
  observe(screen().includes('Guard is processing your message'), 'The input area shows progress throughout interpretation');
  await close();
  view=await open();
  observe(screen().includes('Guard is processing your message'), 'Reopening keeps the in-flight interpretation indicator');
 }
 intent.release();
 await until(()=>reply,Boolean,'The daemon starts processing the same input');
 await until(inspect,s=>s?.inputReceipts.some(i=>i.state==='claimed'),'Daemon claimed input');
 await close();
 view=await open();
 if (before) {
  observe(!screen().includes('Guard is thinking')&&!screen().includes('[PENDING]'),'Reopening during the accepted model turn shows no response progress');
 } else {
  observe(screen().includes('Guard is thinking'), 'Reopening during daemon reasoning restores the thinking indicator');
 }
 if (!before) holdTool = true;
 reply.lookUp();
 if (!before) {
  await until(()=>releaseTool,Boolean,'Target status lookup is waiting on the isolated bridge');
  await until(screen,s=>s.includes('Guard is running guard_target_status'),'The live footer identifies the tool while it is running');
  observations.checks.push('Tool execution stage appears while the tool waits for its result');
  terminal.columns=60;
  terminal.rows=28;
  mode.ui.requestRender();
  await until(screen,s=>s.includes('Guard is running guard_target_status'),'Tool progress remains visible at 60×28');
  observations.checks.push('Processing status stays above the bottom border at 60 columns and 28 rows');
  terminal.columns=132;
  terminal.rows=46;
  mode.ui.requestRender();
  releaseTool();
 }
 await until(()=>postTool,Boolean,'Guard called its status tool');
 await until(()=>view.session.conversation,items=>items.some(item=>item.kind==='tool-result'),'Live tool result reaches conversation');
 const collapsed=layout(view);
 if (before) {
  observe(!collapsed.includes('TOOL CALL')&&!collapsed.includes('guard_target_status'),'Folding removes tool headers with their details');
 } else {
  observe(collapsed.includes('TOOL CALL')&&collapsed.includes('TOOL RESULT')&&collapsed.includes('guard_target_status')&&!collapsed.includes('Public intermediate text.'),'Collapsed process cards retain tool and assistant headers without expanded content');
  input('\x04');
  observe(layout(view).includes('Public intermediate text.')&&layout(view).includes('Details'),'Ctrl+D reveals the public intermediate text and tool details');
  input('\x04');
 }
 postTool.start();
 await until(screen,s=>s.includes('Guard reply is streaming.'),'Visible streaming reply');
 if (!before) observe(screen().includes('Guard is replying'),'Reply streaming updates the progress indicator');
 postTool.finish();
 await until(inspect,s=>s?.inputReceipts.some(i=>i.state==='settled'),'Reply settled');
 if (!before) {
  await until(screen,s=>!s.includes('Guard is replying'),'Progress clears after result');
  observations.checks.push('The reply indicator clears after settlement');
  observe(!layout(view).includes('PRIVATE_REASONING_SENTINEL'),'Progress never exposes model reasoning text');
  await close();
  view=await open();
  const history=layout(view);
  observe(history.includes('TOOL CALL')&&history.includes('TOOL RESULT')&&!history.includes('Public intermediate text.')&&history.includes('Guard reply is streaming.'),'Persisted history keeps compact headers and final reply');
  intent=undefined;
  await send('Set schedule to 900 seconds');
  await until(()=>intent,Boolean,'Configuration proposal request started');
  intent.release();
  await until(screen,s=>s.includes('Would you like me')&&!s.includes('Guard is processing your message'),'Visible proposal replaces the processing indicator');
  observations.checks.push('The configuration proposal replaces the processing indicator');
  observe((await inspect()).schedule.intervalSeconds===600,'Configuration still requires confirmation');
  const evaluation = r.request(r.credentials(config), 'evaluate_goal', {
   ownerToken: config.owner.token, status:{goalEvidence:[]}, context:{observation:'hold-evaluation-for-queue'},
  }, 10000);
  await until(()=>releaseEvaluation,Boolean,'Guard evaluation is holding the worker');
  intent=undefined; reply=undefined;
  await send('Fail a daemon reply');
  await until(()=>intent,Boolean,'Failure scenario reaches interpreter');
  intent.release();
  await until(inspect,s=>s?.inputReceipts.some(i=>i.state==='queued'),'The worker queues user input');
  observe(screen().includes('Message queued…'), 'The overlay displays the daemon queue independently of the local submission');
  await close();
  view=await open();
  observe(screen().includes('Message queued…'), 'The queue indicator survives closing and reopening the overlay');
  releaseEvaluation();
  await evaluation;
  await until(()=>reply,Boolean,'Failure scenario reaches daemon');
  observe(screen().includes('Guard is thinking'), 'The queued input changes to a model turn without another submission');
  reply.fail();
  await until(screen,s=>!s.includes('Guard is thinking')&&s.includes('Sample daemon failure'),'Daemon error clears progress and is visible');
  observations.checks.push('A failed model turn clears progress and leaves a visible error');
  await close();
  pending = command('/guard-preview');
  const preview = await until(component,c=>c?.constructor.name==='GuardPreview','Preview opened');
  await send('/samples');
  const gallery = layout(preview, 53);
  observe(gallery.includes('▸ ↗ TOOL CALL')&&gallery.includes('[RUNNING]')&&!gallery.includes('Capturing the sample preview page…'),'The isolated preview shares compact headers and keeps status visible with truncated tool names');
  input('\x04');
  observe(layout(preview).includes('Capturing the sample preview page…'),'The preview also expands the public sample details');
 }
 await close();
 observations.status=before?'reproduced':'passed';
}catch(error){if(mode?.renderer)fs.writeFileSync(path.join(evidence,'failure-screen.txt'),(mode.renderer.previousScreen||mode.renderer.previousLines||[]).map(stripVTControlCharacters).join('\n'));throw error}
finally{await runtime?.dispose();mode?.ui.stop({preserveScreen:true});mode?.footerDataProvider.dispose();for(const cleanup of mode?.signalCleanupHandlers||[])cleanup();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));fs.rmSync(temp,{recursive:true,force:true})}
fs.writeFileSync(path.join(evidence,before?'before.json':'observations.json'),JSON.stringify(observations,null,2)+'\n');console.log(JSON.stringify(observations,null,2));
