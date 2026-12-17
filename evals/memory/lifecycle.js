// Legacy fixtures are built only from the pinned v1 implementation and a private root.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const assert = require('node:assert/strict');
const temp = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'memory-lifecycle-'));
const root = path.resolve(__dirname,'../..');
process.env.CSL_AGENT_KIT_HOME = path.join(temp,'storage');
const scope = {kind:'user'};
function api(core) {
  return (operation, fields={}) => core.runMemory(operation,{scope,...fields},{workspace:temp});
}
try {
  for(const file of ['store.js','schema.sql','projects.js','core.js']) {
    const original = execFileSync('git',['show',`fa0e15d:bin/memory/${file}`],{cwd:root});
    fs.writeFileSync(path.join(temp,file),original);
  }
  const old = api(require(path.join(temp,'core.js')));
  const run = api(require('../../bin/memory/core.js'));
  const seed = {content:'runtime version 18',sources:[{type:'file',uri:'manifest',digest:'a'}],basis:'observed',idempotencyKey:'first'};
  const first = old('remember',seed);
  const id = first.data.memory.id;
  assert.equal(run('inspect').data.schema,1);
  assert.equal(run('get',{id}).data.memory.content,seed.content);
  assert.equal(run('retrieve',{query:'runtime'}).data.items[0].id,id);
  assert.deepEqual(run('remember',seed),first);
  assert.equal(run('inspect').data.schema,2);
  const merge = {...seed,sources:[{type:'task',uri:'second'}],idempotencyKey:'second'};
  const merged = run('remember',merge);
  assert.equal(merged.data.outcome,'merged');
  assert.equal(merged.data.memory.sources.length,2);
  assert.deepEqual(run('remember',merge),merged);
  assert.equal(run('inspect',{id,sourceDigests:[{uri:'manifest',digest:'b'}]}).data.sourceChecks[0].state,'changed');
  const metadata={kind:'fact',subject:'engine',key:'version',value:'20',supersedes:{id,expectedRevision:2}};
  const next={...seed,metadata,content:'runtime version 20',idempotencyKey:'next'};
  const replacement=run('remember',next);
  const current=replacement.data.memory.id;
  assert.equal(run('get',{id}).data.memory.status,'superseded');
  assert.equal(run('get',{id,history:true}).data.history.length,3);
  assert.deepEqual(run('remember',merge),merged);
  const alt=run('remember',{...seed,content:'runtime version 22',metadata:{...metadata,value:'22',supersedes:undefined},idempotencyKey:'other'});
  assert.ok(alt.ok);
  const search=(options={})=>run('retrieve',{query:'runtime',...options}).data.items;
  assert.equal(search().length,2);
  assert.ok(search().every(i=>i.warnings.includes('conflict')));
  assert.equal(run('inspect',{maintenance:true}).data.items.length,2);
  run('feedback',{kind:'incorrect',id:current,expectedRevision:1,idempotencyKey:'bad'});
  assert.equal(search().length,1);
  assert.ok(search({includeFlagged:true}).at(-1).warnings.includes('incorrect'));
  assert.equal(run('inspect',{id:current}).data.history[0].kind,'incorrect');
  run('revise',{...seed,id:current,expectedRevision:1,metadata:{validUntil:'2001-01-01T00:00:00Z'},idempotencyKey:'expired'});
  assert.equal(search({includeFlagged:true}).length,1);
  assert.equal(run('inspect',{id:current}).data.items[0].feedback.incorrect,0);
  run('forget',{id:current,mode:'purge',reason:'fixture',expectedRevision:2,idempotencyKey:'purge'});
  assert.equal(run('remember',next).error.code,'MEMORY_PURGED');
  assert.throws(()=>run('get',{id:current}),{code:'NOT_FOUND'});
  run('remember',{...seed,content:'unicode 😃'.repeat(1000),idempotencyKey:'unicode',sources:[{type:'file',uri:'x',excerpt:'z'.repeat(2000)}]});
  for(const maxOutputBytes of [128,512,513,1024,8192]) {
    const reply=run('retrieve',{query:'unicode',budget:{maxOutputBytes,maxChars:16000}});
    assert.ok(Buffer.byteLength(JSON.stringify({apiVersion:1,...reply})+'\n')<=maxOutputBytes);
    for(const item of reply.data.items) assert.ok(!/[\uD800-\uDBFF]$/.test(item.content));
  }
  assert.throws(()=>search({budget:{maxOutputBytes:1}}),{code:'BUDGET_TOO_SMALL'});
  const maintenance = fields=>require('../../bin/memory/core.js').runMemory('maintenance',fields);
  assert.throws(()=>maintenance({action:'compact'}),{code:'INVALID_INPUT'});
  const prior=search();
  for (const action of ['rebuild','compact']) for(const dryRun of [true,false]) {
    assert.equal(maintenance({action,dryRun,allScopes:true}).data.dryRun,dryRun);
    assert.deepEqual(search(),prior);
  }
  const core=require('../../bin/memory/core.js');
  const workspace=path.join(temp,'repo');
  fs.mkdirSync(workspace);
  const firstProject=core.runMemory('init',{}, {workspace}).data;
  const config=JSON.parse(fs.readFileSync(firstProject.file,'utf8'));
  config.projectId=`prj_${require('node:crypto').randomUUID()}`;
  fs.writeFileSync(firstProject.file,JSON.stringify(config));
  assert.throws(()=>core.runMemory('inspect',{}, {workspace}),{code:'PROJECT_MISMATCH'});
  console.log('Migration, replay, lifecycle, feedback, purge, UTF-8 budget, index rebuild, compaction and project mismatch verified');
} finally { fs.rmSync(temp,{recursive:true,force:true}); }
