// Isolated Pi host exercise. Only the disposable child may be killed.
import { execFileSync, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import tasks from '../../bin/tasks/store.js';
import { TASK_FOCUS_ENTRY_TYPE } from '../../pi/lib/task-focus.ts';
import assert from 'node:assert/strict';
const [host, mode = 'multi'] = process.argv.slice(2);
const sdk = await import(host);
const child = mode === 'crash-child';
const root = child ? process.env.GUARD_FIXTURE_ROOT : mkdtempSync(join(tmpdir(), 'guard-cutover-'));
process.env.CSL_AGENT_KIT_HOME = root;
const target = join(root, 'guards', 'targets');
const rows = () => JSON.parse(readFileSync(join(target, readdirSync(target)[0], 'embedded-v2.json'))).rows;
const effectMode = child || mode === 'failed-write';
const effect = join(root, 'effect');
const wait = async condition => {
  for (let n = 0; n < 1200; n++) { if (condition()) return; await sleep(100); }
  throw new Error('Timeout: ' + JSON.stringify(rows()));
};
let calls = 0, session, uiRuns = 0, compaction = false;
const count = mode === 'multi' ? 2 : 1;
const liveRounds = mode === 'live-repeat' ? 3 : 1;
const plans = Array.from({length:count}, (_, i) => ({name:`file ${i}`, goal:`Read sample${i}.txt`, instruction:`Use the read tool exactly once with path sample${i}.txt. Then answer Done.`, tool:effectMode ? 'effect' : 'read', ...(effectMode ? {} : {match:{path:`sample${i}.txt`}}), rounds:mode === 'compact' ? 2 : liveRounds, schedule:{intervalSeconds:10}, startNow: !['panel','tree'].includes(mode)}));
const mutation = ['pause','cancel','revise'].includes(mode) ? mode : undefined;
const taskMode = mode === 'task' || !!mutation;
let advances = 0;
const taskId = 'cutover-fixture';
const task = (op, data) => tasks.store(root,op,'task',taskId,data);
const steps = ['collect','check','report'].map(id=>({id,description:id}));
if (taskMode) {
  plans[0] = {name:'Task',goal:'Follow three steps and wait for review',taskId,rounds:3,schedule:{intervalSeconds:10}};
  tasks.store(root,'init');
  task('create',{title:'Guard fixture',scope:'Temporary workspace',required:true,targets:[{id:'t1',description:'Three steps'}],steps});
  task('start',{expected:1});
}
const server = createServer(async (req, res) => {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  const {messages} = JSON.parse(raw);
  const id = `c${++calls}`;
  if (mode.startsWith('live') && calls > 2) {
    const payload = JSON.parse(raw);
    if (payload.tools?.some(t => t.function?.name === 'guard_manage')) throw new Error('Unexpected management schema');
    const reply = await fetch('http://127.0.0.1:11434/v1/chat/completions', {method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,model:'qwen3.5:2b',temperature:0})});
    res.writeHead(reply.status, {'Content-Type':'text/event-stream'});
    for await (const part of reply.body) res.write(part);
    return res.end();
  }
  if (mutation && calls === 3) {
    const change = (action, input) => execFileSync(process.execPath,[fileURLToPath(new URL('../../bin/csl-agent-kit.js',import.meta.url)), 'tasks','--workspace',root,action,'task',taskId,'-'],{input:JSON.stringify({expected:task('context').version,...input})});
    change(mutation === 'cancel' ? 'cancel' : 'pause',{reason:'External change while waiting for inference'});
    if (mutation === 'revise') {
      change('revise',{steps:[{id:'replacement',description:'Different scope'}]});
      change('start',{});
    }
  }
  const configuring = calls <= count;
  const name = configuring ? 'guard_manage' : mode === 'failed-write' && calls >= 3 && calls <= 4 ? 'effect' : compaction || messages.at(-1).role === 'tool' ? undefined : taskMode ? 'advance' : child ? 'effect' : mode === 'tamper' ? 'guard_manage' : 'read';
  const args = configuring ? {action:'create',config:JSON.stringify(plans[calls-1])} : mode === 'tamper' ? {action:'stop',guardId:rows()[0].guardId} : effectMode || taskMode ? {} : {path:`sample${rows().findIndex(g=>g.pending)}.txt`};
  if (mode === 'stop' && calls === 3) await sleep(700);
  res.writeHead(200,{'Content-Type':'text/event-stream'});
  const emit = (delta, finish_reason=null) => res.write(`data: ${JSON.stringify({id,object:'chat.completion.chunk',model:'fixture',created:1,choices:[{index:0,delta,finish_reason}]})}\n\n`);
  emit(name ? {role:'assistant',tool_calls:[{index:0,id,type:'function',function:{name,arguments:JSON.stringify(args)}}]} : {role:'assistant',content:'Done'});
  emit({},name?'tool_calls':'stop'); res.end('data: [DONE]\n\n');
});
try {
  if (mode === 'crash') {
    const exit = spawnSync(process.execPath,[fileURLToPath(import.meta.url),host,'crash-child'],{env:{...process.env,GUARD_FIXTURE_ROOT:root},timeout:25000,stdio:'inherit'});
    assert.equal(exit.signal,'SIGKILL'); assert.equal(rows()[0].pending.seen,true);
  }
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const modelRuntime = await sdk.ModelRuntime.create({authPath:join(root,'auth.json'),modelsPath:null,modelsStorePath:join(root,'models'),refreshOnCreate:false});
  modelRuntime.registerProvider('fixture',{api:'openai-completions',baseUrl:`http://127.0.0.1:${server.address().port}/v1`,apiKey:'local',models:[{id:'fixture',name:'Fixture',input:['text'],reasoning:false,contextWindow:32768,maxTokens:4096,cost:{input:0,output:0,cacheRead:0,cacheWrite:0}}]});
  const options = {cwd:root,agentDir:root,settingsManager:sdk.SettingsManager.inMemory({retry:{enabled:false},compaction:{enabled:false,keepRecentTokens:1}})};
  const resourceLoader = new sdk.DefaultResourceLoader({...options,noContextFiles:true,noSkills:true,noPromptTemplates:true,additionalExtensionPaths:[fileURLToPath(new URL('../../pi/extensions/csl-guard.ts',import.meta.url))]});
  await resourceLoader.reload(); assert.deepEqual(resourceLoader.getExtensions().errors,[]);
  const sessions = join(root,'sessions');
  const manager = mode === 'crash' ? sdk.SessionManager.open(join(sessions,readdirSync(sessions).find(f=>f.endsWith('.jsonl'))),sessions) : sdk.SessionManager.create(root,sessions);
  const customTools = effectMode ? [{name:'effect',label:'Effect',description:'Write once',parameters:{type:'object',properties:{}},execute(){
    appendFileSync(effect,'x');
    if (child) process.kill(process.pid,'SIGKILL');
    throw new Error('Connection lost after write');
  }}] : [];
  if (taskMode) {
    manager.appendCustomEntry(TASK_FOCUS_ENTRY_TYPE,{taskId});
    customTools.push({name:'advance',label:'Advance',description:'Finish one step',parameters:{type:'object',properties:{}},execute(){
      advances++;
      const t=task('context');
      const nodeId=steps[t.progress.completed].id;
      const active=task('node',{expected:t.version,nodeId,status:'in_progress'});
      task('node',{expected:active.version,nodeId,status:'completed',result:'Fixture step recorded'});
      return {content:[{type:'text',text:'Step recorded'}],details:{}};
    }});
  }
  ({session}=await sdk.createAgentSession({...options,sessionManager:manager,resourceLoader,modelRuntime,model:modelRuntime.getModel('fixture','fixture'),tools:['read','guard_manage','guard_record_progress',...customTools.map(t=>t.name)],customTools}));
  const {initTheme,getThemeByName}=await import(join(dirname(host),'modes/interactive/theme/theme.js'));
  initTheme('dark',false);
  const errors=[];
  await session.bindExtensions({mode:'tui',abortHandler:()=>void session.abort(),onError:e=>errors.push(e.error),uiContext:{notify:(s,t)=>{if(t==='error')errors.push(s);},setStatus(){},setWidget(){},async custom(factory){
    const view=factory({terminal:{rows:40},requestRender(){}},getThemeByName('dark'),{},()=>{});
    try {
      assert.match(view.render(100).join(' '),/Activity/); view.handleInput('i'); assert.match(view.render(100).join(' '),/Final goal/);
      view.handleInput('\t'); view.handleInput('p'); assert.equal(rows()[0].status,'paused'); view.handleInput('p'); assert.equal(rows()[0].status,'waiting'); view.handleInput('s'); uiRuns++;
    } finally {view.dispose();}
  }}});
  session.subscribe(e=>{ if(e.type==='tool_execution_end') console.log(e.toolName,e.isError?'rejected':'ok'); });
  if (mode === 'crash') {
    await sleep(1200); assert.equal(rows()[0].status,'unknown'); assert.equal(readFileSync(effect,'utf8'),'x'); assert.equal(calls,0);
  } else {
    plans.forEach((_,i)=>writeFileSync(join(root,`sample${i}.txt`),'fixture'));
    await session.prompt('Create the requested Guard plans.');
    if (mode === 'live-read-only') session.setActiveToolsByName(['read']);
    assert.deepEqual(errors,[]); assert.equal(rows().length,count);
    if (mode==='panel') {await session.prompt('/guard'); assert.deepEqual(errors,[]); assert.equal(uiRuns,1); assert.equal(rows()[0].status,'stopped');}
    else if (mode==='tree') {await session.navigateTree(manager.getBranch()[0].id,{summarize:false}); assert.equal(rows()[0].status,'paused');}
    else if (mode==='stop') {await wait(()=>calls>=3); await session.prompt('/guard stop'); await sleep(1000); assert.equal(rows()[0].status,'stopped'); assert.equal(rows()[0].verified,0);}
    else if (mode==='tamper') {await wait(()=>rows()[0].history.length);assert.equal(rows()[0].status,'unknown');}
    else {
      if (mode==='compact') {await wait(()=>rows()[0].verified===1); compaction=true; await session.compact(); compaction=false; assert.ok(manager.getBranch().some(e=>e.type==='compaction'));}
      await wait(()=>rows().every(g=>!['running','waiting'].includes(g.status)));
      if (mode === 'failed-write') {
        await sleep(500);
        assert.equal(rows()[0].status,'unknown');
        assert.equal(readFileSync(effect,'utf8'),'x');
        assert.equal(calls,3);
        console.log('One write, no second inference after error');
      } else if (mutation) {
        assert.equal(advances,0);
        assert.equal(rows()[0].status,'unknown');
        assert.match(rows()[0].reason, mutation === 'revise' ? /plan changed/ : /inactive/);
        console.log('External',mutation,'blocked before execution');
      } else if (taskMode) {
        assert.equal(task('context').progress.completed,3);
        assert.equal(rows()[0].status,'limit_reached');
        assert.equal(rows()[0].verified,0);
      } else for (const g of rows()) {assert.equal(g.status,'completed'); assert.equal(g.verified,g.plan.rounds);}
      if(mode==='multi')assert.ok(rows()[1].history[0].startedAt>=rows()[0].history[0].observedAt);
    }
  }
  assert.deepEqual(errors,[]); console.log('Pi',sdk.VERSION,mode,'OK',rows().map(g=>g.status),calls,'model calls');
} finally {session?.dispose();server.close(); if(!child)rmSync(root,{recursive:true,force:true});}
