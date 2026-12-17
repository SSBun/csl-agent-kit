// Each invocation is a new CLI process. Only the private memory root survives.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync, execFileSync } = require('node:child_process');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memory-formation-'));
const env = {...process.env, HOME:dir, CSL_AGENT_KIT_HOME:path.join(dir, 'data')};
for (const key of Object.keys(env)) if (key.startsWith('GIT_')) delete env[key];
const cli = path.resolve(__dirname, '../../bin/csl-agent-kit.js');
const a = path.join(dir,'a'), b = path.join(dir,'b');
const report = {formation:[], storage:[], retrieval:[], sessions:[]};
function call(op, input, cwd = a, error) {
  const r = spawnSync(process.execPath,[cli,'memory',op,'--json','--input-file','-'],
    {env,cwd,encoding:'utf8',input:JSON.stringify(input),timeout:20000});
  if (r.error) throw r.error;
  assert.equal(r.status,error?1:0,`${op}: ${r.stderr}`);
  const response = JSON.parse(error ? r.stderr : r.stdout);
  if (error) assert.equal(response.error.code,error);
  return response.data;
}
const assessment = {durable:true,reusable:true,useful:true,costlyToRecover:true,verified:true};
const candidate = {content:'Bound expensive correlated aggregation after candidate selection.',
  basis:'observed',sources:[{type:'task',uri:'memory-optimization'}],
  metadata:{kind:'experience',summary:'Limit candidates before aggregation.',confidence:'high',
    details:{problem:'High latency',cause:'Unbounded join',solution:'Materialize the candidate set',outcome:'Fewer correlated lookups',failedAttempt:'Rank the entire table'},
    appliesTo:{modules:['memory'],technologies:['SQLite','FTS5'],harnesses:['pi'],scenarios:['slow query']}}};
const request = {event:'completion',candidate,assessment};
function proposal(input, expected) {
  const data = call('propose',input);
  assert.equal(data.action,expected,JSON.stringify(data));
  report.formation.push([expected,data.reason]);
  return data;
}
function save(p,key,error) { return call(p.write.operation,{...p.write.input,idempotencyKey:key},a,error); }
try {
  for (const cwd of [a,b]) {
    execFileSync('git',['init','-q',cwd],{env,cwd:dir});
    call('init',{},cwd);
  }
  const db = path.join(env.CSL_AGENT_KIT_HOME,'memory','memory.sqlite');
  const before = fs.readFileSync(db);
  for (const signal of [{transient:true},{sensitive:true},{verified:false},{reusable:false},{durable:false},{useful:false,costlyToRecover:false}]) {
    assert.ok(!proposal({...request,assessment:{...assessment,...signal}},'skip').write);
  }
  proposal({event:'completion',assessment:{}},'skip');
  for (const change of [{basis:'inferred'},{sources:[]},{metadata:{...candidate.metadata,confidence:'low'}},
    {metadata:{...candidate.metadata,validUntil:'2020-01-01T00:00:00Z'}},{content:'password=synthetic-fixture'},
    {sources:[{type:'task',uri:'sample',excerpt:'Bearer synthetic-fixture'}]}]) {
    const verdict = proposal({...request,candidate:{...candidate,...change}},'skip');
    assert.ok(!JSON.stringify(verdict).includes('synthetic-fixture'));
  }
  assert.equal(proposal({...request,scope:{kind:'user'}},'create').requiresConfirmation,true);
  const initial = proposal(request,'create');
  assert.ok(fs.readFileSync(db).equals(before));
  const saved = save(initial,'session-a');
  const id = saved.memory.id;
  assert.deepEqual(save(initial,'session-a'),saved);
  save(initial,'stale-create','REVISION_CONFLICT');
  proposal(request,'duplicate');
  const extra = {...candidate,sources:[{type:'task',uri:'verification'}]};
  const reinforce = proposal({...request,candidate:extra},'reinforce');
  assert.equal(save(reinforce,'add-source').memory.sources.length,2);
  save(reinforce,'stale-merge','REVISION_CONFLICT');
  report.storage.push('idempotent create','guarded create and merge','evidence revision');
  report.sessions.push('A: record and reinforce a verified experience');

  const context = {intent:'performance',modules:['sop'],technologies:['FTS5','SQLite'],harnesses:['pi']};
  const search = {query:'SOP search',context,includeUser:false};
  assert.equal(call('retrieve',{query:search.query}).items.length,0);
  assert.deepEqual(call('plan',{query:search.query,context}).queries,['SOP search','fts5','sqlite','sop']);
  const item = call('retrieve',{...search,search:'fts5'}).items[0];
  assert.equal(item.id,id);
  assert.equal(item.content,candidate.metadata.summary);
  assert.equal(item.summaryOnly,true);
  assert.equal(item.intentMatch,true);
  assert.ok(item.matchedDimensions.includes('technologies'));
  assert.equal(item.sources,undefined);
  const detail=call('get',{scope:item.scope,id,revision:item.revision}).memory;
  assert.equal(detail.metadata.details.cause,'Unbounded join');
  assert.equal(detail.sources.length,2);
  assert.equal(call('retrieve',search,b).items.length,0);
  assert.equal(call('retrieve',{...search,context:{...context,harnesses:['other']}}).items.length,0);
  assert.equal(call('retrieve',{context:{intent:'performance',technologies:['unrelated']}}).items.length,0);
  assert.equal(call('retrieve',{...search,budget:{maxOutputBytes:150}}).truncated,true);
  call('plan',{context:{intent:'performance'}},a,'INVALID_INPUT');
  report.retrieval.push('literal miss','cross-module match','summary and evidence','workspace isolation','harness mismatch','unrelated miss','combined budget');
  const decision = {content:'Prefer materialization after measurement.',metadata:{kind:'decision',
    appliesTo:{technologies:['fts5','sqlite'],harnesses:['pi'],modules:['memory'],scenarios:['slow query']},
    details:{rationale:'Predictable query work'}},basis:'observed',sources:candidate.sources};
  const decisionId=save(proposal({...request,event:'decision',candidate:decision},'create'),'decision').memory.id;
  assert.equal(call('retrieve',search).items[0].id,id);
  assert.equal(call('retrieve',{...search,context:{...context,intent:'architecture'}}).items[0].id,decisionId);
  assert.equal(call('retrieve',{context:{intent:'performance',technologies:['fts5']}}).items[0].id,id);
  report.retrieval.push('intent changes ordering without hiding other types');
  report.sessions.push('B: retrieve the experience for a different module');

  const correction = {event:'correction',assessment,candidate:{...candidate,content:'Limit only verified expensive aggregations.',
    metadata:{...candidate.metadata,summary:'Check the query plan first.'}},target:{action:'revise',id,expectedRevision:2}};
  proposal({...correction,target:undefined},'conflict');
  call('propose',correction,b,'NOT_FOUND');
  const change = proposal(correction,'revise');
  assert.ok(change.requiresConfirmation);
  assert.equal(save(change,'correct').memory.revision,3);
  proposal(correction,'conflict');
  save(change,'stale-revise','REVISION_CONFLICT');
  assert.equal(call('retrieve',search).items[0].content,'Check the query plan first.');
  assert.equal(call('get',{id,revision:2}).memory.content,candidate.content);
  call('feedback',{id,expectedRevision:3,kind:'incorrect',idempotencyKey:'flag'});
  assert.ok(!call('retrieve',search).items.some(r=>r.id===id));
  assert.ok(call('retrieve',{...search,includeFlagged:true}).items.find(r=>r.id===id).warnings.includes('incorrect'));
  report.sessions.push('C: correct, verify historical evidence and exclude flagged current version');

  const fact = value=>({event:'decision',assessment,candidate:{content:`Use ${value}`,basis:'observed',sources:candidate.sources,
    metadata:{kind:'decision',subject:'project',key:'runtime',value,details:{rationale:'Compatibility'}}}});
  const runtime = save(proposal(fact('18'),'create'),'runtime').memory;
  proposal(fact('22'),'conflict');
  const replacement=proposal({...fact('22'),target:{action:'supersede',id:runtime.id,expectedRevision:1}},'supersede');
  save(replacement,'replacement');
  assert.equal(call('get',{id:runtime.id}).memory.status,'superseded');
  assert.equal(call('retrieve',{query:'18'}).items.length,0);
  report.storage.push('conflict before replacement','explicit supersession','stale correction','old version readable');
  console.log(JSON.stringify(report,null,2));
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
