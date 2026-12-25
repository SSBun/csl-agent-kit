// Bounded integration exercise: isolated Pi config, temporary project, loopback model only.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {once} = require('node:events');
const {setTimeout: wait} = require('node:timers/promises');
const {pathToFileURL} = require('node:url');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'isolated-formation-'));
const agentDir=path.join(root,'pi');
const cwd=path.join(root,'project');
const cli=path.resolve(__dirname,'../../bin/csl-agent-kit.js');
const sdkEntry=path.resolve(process.argv[2] || path.join(__dirname,'../../node_modules/@earendil-works/pi-coding-agent/dist/index.js'));
for (const key of Object.keys(process.env)) if (/^(PI_|GIT_|CSL_|OPENAI_|ANTHROPIC_)/.test(key)) delete process.env[key];
Object.assign(process.env,{HOME:root,PI_CODING_AGENT_DIR:agentDir,CSL_AGENT_KIT_HOME:path.join(root,'store'),NO_PROXY:'localhost,127.0.0.1'});
fs.mkdirSync(agentDir);
execFileSync('git',['init','-q',cwd],{cwd:root});
const q=require('../../bin/memory/formation/queue.js');
const worker=require('../../bin/memory/formation/worker.js');
const bridge=require('../../bin/memory/formation/bridge.js');
function command(...args) {
  return JSON.parse(execFileSync(process.execPath,[cli,'memory',...args,'--json'],{cwd,encoding:'utf8',timeout:10000})).data;
}
const assessment={reusable:true,durable:true,useful:true,verified:true};
const answer={reason:'Reusable findings',candidates:[
  {duration:'durable',scope:'project',entry:'a1',quote:'Bound candidates before aggregation.',reason:'Avoid repeated work',event:'completion',assessment,
    candidate:{content:'Bound candidates before aggregation.',metadata:{kind:'experience'}}},
  {duration:'durable',scope:'user',entry:'u1',quote:'I prefer short reports.',reason:'Explicit preference',event:'preference',assessment,
    candidate:{content:'Prefer short reports.',metadata:{kind:'preference'}}}
]};
const entry=(id,role,text)=>({type:'message',id,message:{role,stopReason:'stop',content:[{type:'thinking',thinking:'HIDDEN_CHAIN'},{type:'text',text}]}});
const history=[entry('old','user','OLD_HISTORY')];
const turn=[entry('u1','user','I prefer short reports.'),entry('t1','toolResult','TOOL_CONTENT'),entry('a1','assistant','Bound candidates before aggregation.')];
const wireAnswer={...answer,version:'formation_v3',candidates:answer.candidates.map(c=>({
  ...c,supporting:[],target:null,facts:[],
  assessment:{...c.assessment,costlyToRecover:true,transient:false,sensitive:false},
  candidate:{...c.candidate,applicability:null,metadata:{...c.candidate.metadata,summary:c.candidate.content,subject:null,key:null,value:null,appliesTo:null}}
}))};
// Direct preferences auto-save. Exercise approval with a user-scoped decision.
wireAnswer.candidates[1].event='decision';
wireAnswer.candidates[1].candidate.metadata.kind='decision';
const requests=[];
let release;
const blocked=new Promise(resolve=>{release=resolve;});
const server=http.createServer(async(req,res)=>{
  let body=''; for await(const chunk of req) body+=chunk;
  requests.push(JSON.parse(body));
  await blocked;
  res.writeHead(200,{'Content-Type':'text/event-stream'});
  const reply=requests.length===3 ? require('./fixture-review')({reviews:[{index:0},{index:1}]}) : wireAnswer;
  const chunks=requests.length===1 ? [[{role:'assistant',tool_calls:[{index:0,id:'call_fixture',type:'function',function:{name:'memory_list',arguments:JSON.stringify({query:'aggregation'})}}]},null],[{},'tool_calls']] : [[{role:'assistant',content:JSON.stringify(reply)},null],[{},'stop']];
  for(const [delta,finish_reason] of chunks) {
    res.write(`data: ${JSON.stringify({id:'sample',model:'fixture',object:'chat.completion.chunk',created:1,choices:[{index:0,delta,finish_reason}]})}\n\n`);
  }
  res.end('data: [DONE]\n\n');
});
async function until(check) {
  for(let i=0;i<250;i++) { const result=check(); if(result) return result; await wait(60); }
  throw Error('Timeout: '+JSON.stringify(command('agent','status')));
}
async function recovery(db,p,epoch,host,recorded) {
  const session='navigation';
  const branch=[entry('base','user','pre-activation')];
  const handlers={};
  bridge.bind({on:(name,fn)=>{ handlers[name]=fn; }},host,()=>{});
  const ctx={cwd,hasUI:false,sessionManager:{getSessionId:()=>session,getBranch:()=>branch}};
  handlers.session_start({},ctx);
  branch.push(entry('err','user','cancelled'));
  handlers.agent_settled({aborted:true},ctx);
  branch.push(entry('first','assistant','first branch'));
  handlers.agent_settled({},ctx);
  branch.splice(1); handlers.session_tree({},ctx);
  branch.push(entry('second','assistant','second branch'));
  handlers.agent_settled({},ctx); handlers.session_shutdown();
  const jobs=db.prepare('SELECT * FROM jobs WHERE session=? ORDER BY rowid').all(session);
  assert.deepEqual(jobs.map(j=>JSON.parse(j.payload).map(e=>e.id)),[['first'],['second']]);
  const missing=db.prepare('SELECT stream FROM cursors WHERE leaf=?').get('second');
  assert.throws(()=>q.capture(db,epoch,missing.stream,session,history),{code:'CURSOR_INVALID'});
  const longText='长回应🙂'.repeat(10000)+'最终结论';
  const extended=[...branch,entry('ask','user','Summarize this article'),entry('huge','assistant',longText),entry('later','assistant','Next turn')];
  assert.equal(q.capture(db,epoch,missing.stream,session,extended),1);
  assert.equal(q.capture(db,epoch,missing.stream,session,extended),0);
  const queued=db.prepare('SELECT id,payload FROM jobs ORDER BY rowid DESC').get();
  const messages=JSON.parse(queued.payload);
  assert.equal(messages[1].text,longText);
  const {windows,budget,digest}=require('../../bin/memory/formation/context');
  const fits=budget({id:'fixture',contextWindow:64000},'prompt');
  const parts=windows(messages,fits);
  assert.ok(parts.every(entries=>fits({entries})));
  assert.ok(parts.flat().every(e=>e.partial));
  assert.deepEqual(parts.at(-1).map(e=>e.id),['later']);
  const fragments=parts.flat().filter(e=>e.id==='huge');
  assert.equal(fragments.map(e=>e.text).join(''),longText);
  assert.ok(fragments.every(e=>e.partial && digest(e)===q.hash(q.visible(extended.at(-2))) && e.text.isWellFormed()));
  db.prepare('DELETE FROM jobs WHERE id=?').run(queued.id);
  // Simulate a crash between the Core commit and its queue receipt.
  db.exec("UPDATE changes SET state='ready',result=NULL WHERE state='applied' AND json_extract(proposal,'$.scope.kind')='project'; UPDATE jobs SET state='running' WHERE state='completed'; UPDATE service SET heartbeat=0");
  const owner='restart';
  assert.equal(worker.claim(db,epoch,owner),true);
  assert.equal(worker.claim(db,epoch,'rival'),false);
  const next=extractor=>worker.processOne({db,p,epoch,owner,host,signal:new AbortController().signal,extractor,reviewer:require('./fixture-review')});
  await next(()=>{throw Error('unexpected extraction');});
  assert.deepEqual(JSON.parse(db.prepare("SELECT result FROM changes WHERE state='applied' AND json_extract(proposal,'$.scope.kind')='project'").get().result),recorded);
  await next(()=>{throw Object.assign(Error(),{code:'MODEL_FAILED'});});
  assert.equal(db.prepare('SELECT error FROM jobs WHERE id=?').get(jobs[0].id).error,'MODEL_FAILED');
  db.exec('UPDATE jobs SET due=0');
  await next(()=>({reason:'Nothing durable',candidates:[]}));
  assert.equal(db.prepare('SELECT attempts FROM jobs WHERE id=?').get(jobs[0].id).attempts,2);
  await next(()=>({reason:'Correct fact',candidates:[{...answer.candidates[0],entry:'second',quote:'second branch',event:'correction',target:{id:recorded.id,expectedRevision:recorded.revision,action:'revise'},candidate:{content:'Updated aggregation rule.',metadata:{kind:'experience'}}}]}));
  const correction=command('agent','show',jobs[1].id).changes[0];
  assert.equal(correction.state,'waiting');
  assert.equal(correction.proposal.write.operation,'update');
  assert.equal(correction.proposal.before.content,answer.candidates[0].candidate.content);
  command('agent','approve',correction.id);
  assert.equal(command('get','--id',recorded.id).memory.revision,recorded.revision+1);
  const refuse=[entry('decline','user','I prefer concise format.')];
  q.baseline(db,epoch,'review',[]);
  q.capture(db,epoch,'review',session,refuse);
  await next(()=>({reason:'Potential preference',candidates:[{...answer.candidates[1],entry:'decline',quote:'concise format',event:'decision',candidate:{content:'Use concise format.',metadata:{kind:'decision'}}}]}));
  const change=command('agent','status').review.find(c=>c.state==='waiting');
  assert.equal(command('agent','reject',change.id).state,'rejected');
  assert.equal(command('retrieve','--query','concise','--scope','user').items.length,0);
  q.capture(db,epoch,'review',session,[...refuse,entry('sensitive','user','password=sample123')]);
  assert.equal(db.prepare('SELECT state FROM jobs ORDER BY rowid DESC').get().state,'skipped');
  console.log('Branch isolation, abort, rollback, stale lease, replay, retry, correction, rejection and sensitive filtering passed');
}
async function run() {
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  const sdk=await import(pathToFileURL(sdkEntry).href);
  const host={agentDir,sdkEntry,version:sdk.VERSION};
  fs.writeFileSync(path.join(agentDir,'settings.json'),JSON.stringify({defaultProvider:'localfixture',defaultModel:'fixture'}));
  fs.writeFileSync(path.join(agentDir,'models.json'),JSON.stringify({providers:{localfixture:{baseUrl:`http://127.0.0.1:${server.address().port}/v1`,api:'openai-completions',apiKey:'fixture',models:[{id:'fixture',name:'fixture',contextWindow:64000,maxTokens:4096}]}}}));
  fs.writeFileSync(path.join(cwd,'AGENTS.md'),'DO_NOT_INHERIT');
  const identity=command('init');
  assert.equal(command('agent','status').enabled,false);
  assert.equal(command('model','show').source,'pi');
  assert.equal(command('model','set','other/model').source,'memory');
  assert.equal(command('model','reset').id,'fixture');
  command('agent','enable',identity.projectId);
  const p=q.project(cwd),db=q.open(p),epoch=q.state(db).epoch;
  try {
    const {proposals}=require('../../bin/memory/formation/decisions');
    const evaluate=candidates=>proposals(p,{id:'mixed',session:'validation'},[q.visible(turn[0]),q.visible(turn[2])],{reason:'Check independent decisions',candidates});
    const [fact,preference]=answer.candidates;
    assert.equal(evaluate([preference])[0].state,'ready');
    const cited={...fact,supporting:[{entry:'u1',quote:'short reports'}]};
    const mixed=evaluate([{...fact,duration:'temporary'},cited,{...preference,duration:'unresolved'},{...fact,duration:undefined},{...fact,assessment:{...assessment,durable:false}}]);
    assert.deepEqual(mixed.map(x=>x.state),['skipped','ready','skipped','skipped','skipped']);
    assert.deepEqual(mixed[1].proposal.write.input.sources.map(s=>s.excerpt),[fact.quote,'short reports']);
    assert.throws(()=>evaluate([{...cited,supporting:[{entry:'u1',quote:'invented'}]}]),{code:'EVIDENCE_MISMATCH'});
    assert.throws(()=>evaluate([{...preference,supporting:[{entry:'a1',quote:fact.quote}]}]),{code:'EVIDENCE_MISMATCH'});
    const probe=appliesTo=>proposals(p,{id:'probe',session:'validation'},[q.visible(turn[2])],{
      reason:'Optional tag validation',candidates:[{...answer.candidates[0],candidate:{content:'Bound candidates before aggregation.',metadata:{kind:'experience',appliesTo}}}]
    })[0].proposal.write.input.metadata;
    assert.deepEqual(probe({technologies:[],modules:['cache']}).appliesTo,{modules:['cache']});
    assert.equal(probe({technologies:[]}).appliesTo,undefined);
    assert.throws(()=>probe({unknown:[]}),{code:'INVALID_INPUT'});
    assert.throws(()=>probe({technologies:'cache'}),{code:'INVALID_INPUT'});
    // Simulate the frontend in a short-lived process. Delay the response until it has exited.
    const fixture={cwd,host,history,turn,bridge:require.resolve('../../bin/memory/formation/bridge.js')};
    execFileSync(process.execPath,['-e',`
      const {cwd,host,history,turn,bridge}=JSON.parse(process.argv[1]);
      const handlers={};
      require(bridge).bind({on:(name,fn)=>handlers[name]=fn},host);
      const ctx={cwd,hasUI:false,sessionManager:{getSessionId:()=> 'fixture-session',getBranch:()=>history}};
      handlers.session_start({},ctx);
      history.push(...turn);
      handlers.agent_settled({aborted:false},ctx);
      handlers.agent_settled({aborted:false},ctx);
      handlers.session_shutdown();
    `,JSON.stringify(fixture)],{cwd,timeout:8000});
    assert.equal(db.prepare('SELECT count(*) n FROM jobs').get().n,1);
    await until(()=>requests.length);
    assert.deepEqual(requests[0].tools.map(t=>t.function.name).sort(),['memory_list','memory_read']);
    assert.doesNotMatch(JSON.stringify(requests),/HIDDEN_CHAIN|TOOL_CONTENT|OLD_HISTORY|DO_NOT_INHERIT/);
    assert.equal(db.prepare('SELECT state FROM jobs').get().state,'running');
    release();
    const job=await until(()=>db.prepare("SELECT * FROM jobs WHERE state='completed'").get());
    assert.equal(job.payload,null);
    assert.equal(command('retrieve','--query','aggregation').items.length,1);
    assert.equal(command('retrieve','--query','reports','--scope','user').items.length,0);
    const audit=command('agent','show',job.id);
    const waiting=audit.changes.find(c=>c.state==='waiting');
    assert.ok(waiting && audit.changes.find(c=>c.state==='applied'));
    command('agent','approve',waiting.id);
    assert.equal(command('retrieve','--query','reports','--scope','user').items.length,1);
    const recorded=audit.changes.find(c=>c.state==='applied').result;
    assert.equal(requests.length,3);
    assert.equal(requests[2].tools?.length ?? 0,0);
    assert.ok(requests[1].messages.some(message=>message.role==='tool' && JSON.stringify(message).includes('items')));
    db.exec("UPDATE service SET owner='fixture-fence',heartbeat=0");
    await wait(1250);
    await recovery(db,p,epoch,host,recorded);
    command('agent','disable');
    await wait(1300);
    console.log('SDK',sdk.VERSION,'isolated session, frontend exit, durable enqueue, approval and recall passed');
  } finally {
    release(); q.toggle(db,false); db.close(); await wait(1250);
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{
  server.closeAllConnections();server.close();fs.rmSync(root,{recursive:true,force:true});
});
