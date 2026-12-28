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
const { visibleWidth }=await import(root+'/node_modules/@earendil-works/pi-tui/dist/index.js');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const observations={sdk:sdk.VERSION,checks:[],testsRun:false,productionGuardTouched:false};
const observe=(value,label)=>{if(!value)throw Error(label);observations.checks.push(label)};
async function until(read,accept,label){const end=Date.now()+15000;while(Date.now()<end){const v=await read();if(accept(v))return v;await pause(40)}throw Error(label)}
let runtime, mode, input, resize;
const observed = { referee: [], user: [], prompt: '', flaky: 0 };
const goal = 'Create goal-proof.txt containing GOAL_OK and verify its contents.';
const firstStep = 'Start by checking whether goal-proof.txt has been created.';
const nextStep = 'Write GOAL_OK to goal-proof.txt and read back the exact contents.';
const repeated = 'Try the same stalled local step.';
const server = http.createServer(async (req, res) => {
 let bytes = '';
 for await (const chunk of req) bytes += chunk;
 const { messages } = JSON.parse(bytes);
 const system = messages.filter(message => message.role === 'system').map(message=>message.content).join('\n');
 const user = messages.findLast(message => message.role === 'user');
 const text = typeof user.content === 'string' ? user.content : user.content.map(item => item.text).join('\n');
 const last = messages.at(-1);
 let reply, tool;
 if (system.includes('You interpret direct user input')) {
  const data = JSON.parse(text);
  const action = actions => ({kind:'propose',actions,language:'en'});
  const decisions = {
   'Can you read the latest response of the main agent?': action([{type:'check'}]),
   'Make it better': {kind:'reply',message:'What visible result should I verify?'},
   [goal]: action([{type:'configure',values:{goal,completionCriteria:['goal-proof.txt contains GOAL_OK.']}},{type:'resume'}]),
   'Please tell the main agent to report the local receipt': action([{type:'dispatch',prompt:'Report the local receipt.',waitForIdle:false}]),
   'Pause the Guard now': action([{type:'pause'}]),
   'Stop the Guard now': action([{type:'stop'}]),
   'yes': {kind:'confirm',proposalId:data.pending?.id || 'absent'},
  };
  reply=JSON.stringify(decisions[data.userInput] ?? {kind:'reply',message:'Hello. I can check your goal.'});
 } else if (system.includes('independent referee')) {
  const data=JSON.parse(text);
  observed.referee.push(data);
  observed.prompt = system;
  const proof=data.evidence.findLast(item=>item.role==='toolResult'&&item.text.includes('GOAL_OK'));
  if (data.goal===goal && proof) reply=JSON.stringify({kind:'complete',message:'Verified the goal file contents.',citations:[{id:proof.id,excerpt:'GOAL_OK'}]});
  else if (data.goal===goal) reply=JSON.stringify({kind:'continue',instruction:data.lastInstruction ? nextStep : firstStep});
  else if (data.goal==='Recover after a temporary model error.') {
   if (++observed.flaky===1) { res.writeHead(503, {'Content-Type':'application/json'}); res.end(JSON.stringify({error:{message:'Temporary local model outage'}})); return; }
   const recovered=data.evidence.findLast(item=>item.text.includes('Local model recovery step completed.'));
   reply=JSON.stringify(recovered ? {kind:'complete',message:'Verified recovery.',citations:[{id:recovered.id,excerpt:'Local model recovery step completed.'}]} : {kind:'continue',instruction:'Run the local recovery step.'});
  }
  else if (data.goal==='Detect repeated next instructions.') {
   const recovered=data.evidence.findLast(item=>item.text.includes('The alternative succeeded.'));
   reply=JSON.stringify(recovered ? {kind:'complete',message:'Verified the alternative.',citations:[{id:recovered.id,excerpt:'The alternative succeeded.'}]} : {kind:'continue',instruction:data.recovery?.detail.includes('no verified progress') ? 'Try a distinct local approach.' : repeated});
  }
  else if (data.goal==='Recover after consecutive stalled attempts.') {
   const proof=data.evidence.findLast(item=>item.text.includes('The last approach succeeded.'));
   reply=JSON.stringify(proof ? {kind:'complete',message:'Verified completion after backoff.',citations:[{id:proof.id,excerpt:'The last approach succeeded.'}]}
    : {kind:'continue',instruction:!data.lastInstruction ? 'Try the first scoped approach.' : data.lastInstruction==='Try the first scoped approach.' ? 'Try the second scoped approach.' : 'Try the last scoped approach.'});
  }
  else if (data.goal==='Verify forged evidence is rejected.') reply=JSON.stringify({kind:'complete',message:'Done',citations:[{id:'missing',excerpt:'fabricated'}]});
  else if (data.goal==='Resolve an external prerequisite.') {
   const proof=data.evidence.findLast(item=>item.text.includes('The required receipt has not been supplied.'));
   reply=JSON.stringify(proof ? {kind:'blocked',message:'Supply the required local receipt.',citations:[{id:proof.id,excerpt:'The required receipt has not been supplied.'}]} : {kind:'wait'});
  }
  else reply=JSON.stringify({kind:'continue',instruction:repeated});
 } else {
  if (last.role==='user') observed.user.push(text);
  if (text===firstStep) reply='No work was performed. Should I continue?';
  else if (text===nextStep && last.role==='user') tool=['write',{path:path.join(temp,'goal-proof.txt'),content:'GOAL_OK'}];
  else if (text===nextStep && last.tool_call_id==='call_write') tool=['read',{path:path.join(temp,'goal-proof.txt')}];
  else if (text===nextStep) reply='The file was written and read back.';
  else if (text==='Stop this local target turn') { observed.stopping=true; return; }
  else if (text==='Run the local recovery step.') reply='Local model recovery step completed.';
  else if (text==='Try a distinct local approach.') reply='The alternative succeeded.';
  else if (text==='Try the last scoped approach.') reply='The last approach succeeded.';
  else if (text===repeated || text.startsWith('Try the first scoped') || text.startsWith('Try the second scoped')) reply='Still no progress on the local step.';
  else if (text==='Report the missing prerequisite') reply='The required receipt has not been supplied.';
  else reply='The main agent replied to the ordinary message.';
 }
 res.writeHead(200, {'Content-Type':'text/event-stream'});
 const emit=(delta,finish_reason=null)=>res.write(`data: ${JSON.stringify({id:'sample',object:'chat.completion.chunk',created:1,model:'overlay',choices:[{index:0,delta,finish_reason}]})}\n\n`);
 if (tool) {emit({role:'assistant',tool_calls:[{index:0,id:`call_${tool[0]}`,type:'function',function:{name:tool[0],arguments:JSON.stringify(tool[1])}}]});emit({},'tool_calls');}
 else {emit({role:'assistant',content:reply});emit({},'stop');}
 res.end('data: [DONE]\n\n');
});
try {
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const agentDir=r.privateDir(process.env.PI_CODING_AGENT_DIR);
 const allowPrompt=path.join(temp,'prompt.ts');
 fs.writeFileSync(allowPrompt, `export default function(pi){pi.registerCommand('observe-confirm',{handler:async(_args,ctx)=>{await ctx.ui.confirm('Real confirmation','Wait for the user');}});}`);
 r.write(path.join(agentDir,'models.json'),{providers:{'overlay-local':{baseUrl:`http://127.0.0.1:${server.address().port}/v1`,api:'openai-completions',apiKey:'local-only',models:[{id:'overlay',name:'Overlay observation',reasoning:false,input:['text'],cost:{input:0,output:0,cacheRead:0,cacheWrite:0},contextWindow:32000,maxTokens:500}]}}});
 const modelRuntime=await sdk.ModelRuntime.create({authPath:path.join(agentDir,'auth.json'),modelsPath:path.join(agentDir,'models.json'),allowModelNetwork:false});
 const settingsManager=sdk.SettingsManager.inMemory({quietStartup:true,compaction:{enabled:false},retry:{enabled:false},tuiMode:'fullscreen'});
 const factory=async({sessionManager})=>{
  const services=await sdk.createAgentSessionServices({cwd:temp,agentDir,modelRuntime,settingsManager,resourceLoaderOptions:{noExtensions:true,noContextFiles:true,noSkills:true,noPromptTemplates:true,noThemes:true,additionalExtensionPaths:[path.join(kit,'pi/extensions/csl-guard.ts'),allowPrompt]}});
  const created=await sdk.createAgentSessionFromServices({services,sessionManager,model:modelRuntime.getModel('overlay-local','overlay'),thinkingLevel:'off'});
  return {...created,services,diagnostics:services.diagnostics};
 };
 runtime=await sdk.createAgentSessionRuntime(factory,{cwd:temp,agentDir,sessionManager:sdk.SessionManager.create(temp,path.join(temp,'sessions'))});
 const terminal={start(onInput,onResize){input=onInput;resize=onResize},stop(){},write(){},columns:140,rows:46,kittyProtocolActive:true,moveBy(){},hideCursor(){},showCursor(){},clearLine(){},clearFromCursor(){},clearScreen(){},setTitle(){},setProgress(){},setProgramStatus(){}};
 mode=new sdk.InteractiveMode(runtime,{tuiMode:'fullscreen',terminal}); await mode.init();
 const screen=()=>{mode.ui.renderNow(true);return(mode.renderer.previousScreen||mode.renderer.previousLines).map(stripVTControlCharacters).join('\n')};
 const command=text=>runtime.session.prompt(text);
 const viewText=(view,width=118)=>view.render(width).map(stripVTControlCharacters).join('\n');
 const switchTab=(view,label)=>{
  const lines=viewText(view).split('\n');
  const y=lines.findIndex(line=>line.includes(label));
  view.handleMouse({type:'click',button:'left',x:lines[y].indexOf(label),y});
 };
 const target = r.hash(`${runtime.session.sessionFile}\n${runtime.session.sessionId}`);
 const location=r.location(target);
 const ledger=()=>r.read(path.join(location,'inbox.json')).entries;
 const inspect=config=>r.request(r.credentials(config),'inspect',{},1000).catch(()=>null);
 const wake=(config,reason)=>r.request(r.credentials(config),'wake',{reason},2000);
 const targetCall=(config,method,params)=>{
  const auth=r.credentials(config,'target'); auth.identity.guardId=config.guardId;auth.identity.generation=config.generation;
  return r.request(auth,method,params,2000);
 };
 const setup=async(name,goal,extra={})=>{
  await runtime.session.waitForIdle();
  await command('/guard create '+JSON.stringify({name,role:'Observer',goal,responsibilities:['Verify the result.'],completionCriteria:['Evidence recorded.'],schedule:{intervalSeconds:600},...extra}));
  return until(()=>r.list(target).find(item=>item.name===name),Boolean,`Guard ${name} was not created`);
 };
 await command('Prepare a public result to read');
 let pending=command('/guard create');
 const submit=async text=>{input(`\x1b[200~${text}\x1b[201~`);input('\r');await pause(75);};
 await until(screen,s=>s.includes('Guard name'),'Creation UI');
 await submit('Goal referee');
 let chat=await until(()=>mode.ui.getFocusedComponent(),v=>v?.viewer&&v.state.controller,'Goal chat ready');
 const config=r.list(target).find(item=>item.name==='Goal referee');
 const notices=()=>chat.session.conversation.map(item=>item.text).join('\n');
 observe(viewText(chat).includes('Set a goal')&&viewText(chat).includes('Describe your Goal in chat'),'A newly created real Guard shows Goal setup');
 await chat.viewer.submit('Can you read the latest response of the main agent?');
 observe(notices().includes('The main agent replied to the ordinary message.')&&!notices().includes('Would you like me'),'Reading target reply needs no confirmation');
 await chat.viewer.submit('Make it better');
 observe(notices().includes('What visible result should I verify?')&&!(await inspect(config)).goal,'Ambiguous goal asks one focused question');
 await chat.viewer.submit(goal);
 observe(notices().includes('goal-proof.txt contains GOAL_OK.')&&notices().includes('Would you like me')&&!(await inspect(config)).enabled,'One goal turn proposes criteria and startup before changing settings');
 await chat.viewer.submit('yes');
 await until(()=>inspect(config),s=>s?.status==='completed','Goal completed after witnessed next steps');
 observe(fs.readFileSync(path.join(temp,'goal-proof.txt'),'utf8')==='GOAL_OK','The main agent executed the concrete next instruction');
 const deliveries=ledger().filter(item=>item.guardId===config.guardId);
 observe(deliveries.length===2 && deliveries[0].prompt===firstStep && deliveries[1].prompt===nextStep && deliveries[0].evidence.includes('Should I continue?'),'Guard continues after a textual question with a different specific instruction');
 observe(observed.referee.some(item=>item.evidence.some(e=>e.text.includes('Should I continue?'))),'The referee evaluates the public target result');
 observe(observed.prompt.includes('You own delivery of the confirmed Goal')&&observed.prompt.includes('until you verify its completion or the user stops it'),'The model request carries the supervisor authority as system instructions');
 observe((await inspect(config)).lastAction.includes('Verified the goal file contents.')&&!deliveries.some(item=>item.supervision.report),'The referee separately confirms completion with public tool evidence');
 await until(()=>viewText(chat),s=>s.includes('Goal complete'),'Completed state reaches the live overlay');
 const completed=viewText(chat);
 observe(completed.includes('GOAL Create goal-proof.txt')&&completed.includes('Goal complete')&&!completed.includes('Next check'),'Real completion shows the saved Goal and no scheduled check');
 switchTab(chat,'○ Configuration');
 screen();
 observe(viewText(chat).includes('Completion criteria')&&viewText(chat).includes('Model:'),'Goal criteria and model settings are accessible in the real Configuration tab');
 switchTab(chat,'○ Conversation');
 observe(viewText(chat).includes('● Conversation'),'Real Goal overlay retains conversation navigation');
 await chat.viewer.submit('Please tell the main agent to report the local receipt');
 await until(()=>ledger(),entries=>entries.some(item=>item.source==='manual'&&item.state==='settled'),'Direct natural-language instruction received');
 observe(observed.user.includes('Report the local receipt.'),'Direct manual dispatch needs no second confirmation');
 input('\x1b');await pending;
 const timer=await setup('Timer only','Stay on the explicit timer.',{dispatchHooks:['timer']});
 await until(()=>inspect(timer),s=>s?.phase==='sleeping','Timer Guard ready');
 await command('Independent user turn for timer-only observation');
 await until(()=>observed.referee,x=>x.some(item=>item.goal===timer.goal),'Timer-only Guard evaluates the settled turn');
 observe(!ledger().some(item=>item.guardId===timer.guardId),'Timer-only setting holds event dispatch even if the referee has a next step');
 const timerViewCommand=command(`/guard chat ${timer.guardId}`);
 const timerView=await until(()=>mode.ui.getFocusedComponent(),v=>v?.viewer&&v.state.controller,'Timer overlay attached');
 observe(viewText(timerView).includes('Advancing goal')&&viewText(timerView).includes('Next check'),'Real timer schedules display the actual next check');
 const hold=command('/observe-confirm');
 await until(()=>targetCall(timer,'status',{}),s=>s?.phase==='waiting_user','Real approval UI open');
 await wake(timer,'timer');
 await pause(160);
 observe(!ledger().some(item=>item.guardId===timer.guardId),'Real user confirmation blocks timer dispatch');
 await until(()=>viewText(timerView),s=>s.includes('Waiting for approval'),'Target hold reaches real overlay');
 observe(viewText(timerView).includes('Waiting for approval'),'Real target approval is distinguished from recovery');
 input('\x1b');await hold;
 await timerView.viewer.submit('/pause');
 await until(()=>viewText(timerView),s=>s.includes('Paused'),'Pause reaches real overlay');
 observe(viewText(timerView).includes('Paused')&&!viewText(timerView).includes('Next check'),'Pausing clears the scheduled time from the header');
 input('\x1b');await timerViewCommand;
 const repeat=await setup('Duplicate example','Detect repeated next instructions.',{hooks:['target_settled']});
 await until(()=>inspect(repeat),s=>s?.phase==='watching','Duplicate example ready');
 const retryViewCommand=command(`/guard chat ${repeat.guardId}`);
 const retryView=await until(()=>mode.ui.getFocusedComponent(),v=>v?.viewer&&v.state.controller,'Recovery overlay attached');
 await command('Independent user turn for duplicate case');
 await until(()=>inspect(repeat),s=>s?.enabled&&s.goalRetry?.nextAt,'Repeated instruction deferred while Goal stays active');
 observe(ledger().filter(item=>item.guardId===repeat.guardId).length===1,'Repeating an unchanged instruction after zero progress never retriggers the target');
 const retry=await until(()=>inspect(repeat),s=>s?.nextRecheckAt,'Runtime reports eligible recheck timestamp');
 const at=new Date(retry.nextRecheckAt).toLocaleTimeString('en-GB');
 await until(()=>viewText(retryView),s=>s.includes(`Recheck after ${at}`),'Recovery reaches live overlay');
 observe(viewText(retryView).includes('Rechecking goal'),'Recovery uses the runtime recheck timestamp');
 switchTab(retryView,'[More]');
 for (const rows of [12,22,27,35,46]) {
  terminal.rows=rows; resize();
  for (const width of [20,34,44,80,118]) {
   const lines=retryView.render(width);
   if (lines.length>rows-2||lines.some(line=>visibleWidth(line)>width)) throw Error(`Real overlay overflows ${width}x${rows}`);
  }
 }
 terminal.rows=46; resize();screen();
 observe(true,'Real overlay with lifecycle controls fits narrow and wide sizes');
 input('\x1b');await retryViewCommand;
 await until(()=>inspect(repeat),s=>s?.status==='completed','Retry reevaluated without user input');
 observe(ledger().filter(item=>item.guardId===repeat.guardId).map(item=>item.prompt).join('|')===`${repeated}|Try a distinct local approach.`, 'After deferral Guard changes its instruction and reaches verified completion');
 const flaky=await setup('Intermittent failure','Recover after a temporary model error.',{hooks:['target_settled']});
 await until(()=>inspect(flaky),s=>s?.phase==='watching','Intermittent model example ready');
 await command('Give the recovery Guard a target result');
 await until(()=>inspect(flaky),s=>s?.enabled&&s.goalRetry?.nextAt,'Model failure retains active Goal');
 await until(()=>inspect(flaky),s=>s?.status==='completed','Temporary model error recovered autonomously');
 observe(observed.flaky>=3&&ledger().filter(item=>item.guardId===flaky.guardId).length===1,'A transient model error is retried and recovered without another user prompt');
 const limit=await setup('No-progress threshold','Recover after consecutive stalled attempts.',{hooks:['target_settled']});
 await until(()=>inspect(limit),s=>s?.phase==='watching','No-progress threshold example ready');
 await command('Trigger the threshold example');
 await until(()=>inspect(limit),s=>s?.enabled&&s.goalRetry?.afterWake,'Threshold schedules a recovery interval');
 await until(()=>inspect(limit),s=>s?.status==='completed','Recovery from threshold finishes autonomously');
 observe(ledger().filter(item=>item.guardId===limit.guardId&&item.state==='settled').length===3,'The no-progress threshold delays a different attempt instead of ending supervision');
 const unsafe=await setup('Unsupported proof','Verify forged evidence is rejected.',{hooks:['target_settled']});
 await until(()=>inspect(unsafe),s=>s?.phase==='watching','Unsupported proof example ready');
 await command('Trigger fake completion output');
 await until(()=>inspect(unsafe),s=>s?.error?.includes('missing from the current target history'),'Unverified result rejected');
 observe((await inspect(unsafe)).status==='monitoring','A nonexistent evidence citation cannot complete the goal');
 const blocked=await setup('Missing prerequisite','Resolve an external prerequisite.',{hooks:['target_settled']});
 await until(()=>inspect(blocked),s=>s?.phase==='watching','Real blocker example ready');
 await command('Report the missing prerequisite');
 await until(()=>inspect(blocked),s=>s?.enabled && s.goalRetry?.detail.includes('Supply the required local receipt.'),'Cited blocker remains active');
 const previousChecks=observed.referee.filter(item=>item.goal===blocked.goal).length;
 await until(()=>observed.referee.filter(item=>item.goal===blocked.goal).length,n=>n>previousChecks,'A genuine blocker stays scheduled for reassessment');
 observe(!ledger().some(item=>item.guardId===blocked.guardId),'A verified blocker holds dispatch and keeps reassessing the active Goal');
 await command(`/guard stop ${blocked.guardId}`);
 const checksBeforeStop=observed.referee.filter(item=>item.goal===blocked.goal).length;
 await pause(5200);
 observe(observed.referee.filter(item=>item.goal===blocked.goal).length===checksBeforeStop,'Explicit Guard stop ends automatic reassessment');
 const stop=command('Stop this local target turn');
 await until(()=>observed.stopping,Boolean,'Main agent turn is in progress');
 await runtime.session.abort();await stop;
 await until(()=>inspect(unsafe),s=>s?.phase==='paused','Explicit target interruption pauses Guard');
 observe((await targetCall(unsafe,'status',{})).phase==='stopped','Explicit interruption remains a hold');
 observations.status='passed';
} catch(error) {
 if(mode?.renderer) console.error((mode.renderer.previousScreen||mode.renderer.previousLines||[]).map(stripVTControlCharacters).slice(-24).join('\n'));
 throw error;
} finally {
 await runtime?.dispose();
 mode?.ui.stop({preserveScreen:true});mode?.footerDataProvider.dispose();
 for(const cleanup of mode?.signalCleanupHandlers||[])cleanup();
 server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
 fs.rmSync(temp,{recursive:true,force:true});
}
fs.writeFileSync(path.join(evidence,'live-observations.json'),JSON.stringify(observations,null,2)+'\n');
console.log(JSON.stringify(observations,null,2));
