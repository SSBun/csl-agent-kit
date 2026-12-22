'use strict';
const {test,after} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {join} = require('node:path');
const {spawn,spawnSync} = require('node:child_process');
const {DatabaseSync} = require('node:sqlite');
const home = fs.mkdtempSync(join(require('node:os').tmpdir(),'mem-update-'));
process.env.CSL_AGENT_KIT_HOME = home;
process.env.CSL_MEMORY_EMBEDDING = '0';
process.env.CSL_MEMORY_GRAPH = '1';
delete process.env.CSL_TEMPORAL_FORMATION;
delete process.env.CSL_MEMORY_SQLITE_CLI;
delete process.env.CSL_MEMORY_SOCKET;
const {runMemory} = require('../bin/memory/core');
const call = (op,input={},options={})=>runMemory(op,input,{workspace:home,...options});
const project = call('init',{name:'isolated'}).data.projectId;
const db = new DatabaseSync(join(home,'memory','memory.sqlite'),{readOnly:true});
after(()=>{db.close();fs.rmSync(home,{force:true,recursive:true});});
const fact = 'Orion uses Maple.';
const source = {type:'user',uri:'entry-1',excerpt:fact};
const base = {content:fact,basis:'user-stated',sources:[source],metadata:{kind:'fact',subject:'Orion',key:'db',value:'Maple'}};
const relation = {sourceIndex:0,relationship:{source:'Orion',target:'Maple',predicate:'USES',customPredicate:null,qualifiers:{},time:'unknown',fact}};
const create = (key,fields={})=>call('remember',{...base,...fields,idempotencyKey:key}).data.memory;
const pending = id=>db.prepare('SELECT * FROM memory_index_outbox WHERE memory_id=?').get(id);
const search = query=>call('retrieve',{query,search:'fts5',includeUser:false}).data.items;

test('stable identity, revision replay, FTS and feedback history',()=>{
  const {id}=create('create');
  call('feedback',{id,expectedRevision:1,kind:'useful',idempotencyKey:'vote'});
  const request={...base,id,expectedRevision:1,idempotencyKey:'change',content:'Orion uses Cedar.',metadata:{...base.metadata,value:'Cedar'},sources:[{...source,uri:'new',excerpt:'Orion uses Cedar.'}]};
  const changed=call('update',request);
  assert.equal(changed.data.memory.revision,2);
  assert.equal(changed.data.memory.id,id);
  assert.equal(call('get',{id,revision:1}).data.memory.content,fact);
  assert.equal(search('Maple').length,0);
  assert.equal(search('Cedar')[0].id,id);
  assert.equal(search('Cedar')[0].feedback.useful,0);
  assert.equal(call('inspect',{id}).data.history[0].revision,1);
  const event=pending(id);
  const noop={...request,idempotencyKey:'noop',expectedRevision:2};
  assert.equal(call('update',noop).data.outcome,'unchanged');
  assert.deepEqual(pending(id),event);
  assert.equal(call('update',{...request,idempotencyKey:'stale'}).error.code,'REVISION_CONFLICT');
  assert.equal(call('update',{...request,content:'other'}).error.code,'IDEMPOTENCY_CONFLICT');
  assert.equal(call('update',{...noop,scope:{kind:'user'}}).error.code,'NOT_FOUND');
  assert.throws(()=>call('update',{...noop,idempotencyKey:'identity',metadata:{...base.metadata,key:'editor'}}),/identity/);
  call('update',{...noop,idempotencyKey:'third',content:'Orion now uses Cedar.'});
  assert.deepEqual(call('update',request),changed);
  assert.equal(call('update',noop).data.memory.revision,2);
  assert.equal(call('get',{id}).data.memory.revision,3);
});

test('explicit support diff keeps evidence and shared edges, rollback leaves no partial state',()=>{
  const {id}=create('linked');
  const update={...base,id,expectedRevision:1,relationships:[relation],idempotencyKey:'add-edge'};
  const links=()=>db.prepare('SELECT edge,revision FROM memory_links WHERE knowledge=? ORDER BY revision').all(id);
  assert.equal(call('update',update).data.memory.revision,2);
  const edgeId=links()[0].edge;
  assert.equal(call('update',{...update,expectedRevision:2,idempotencyKey:'same-edge'}).data.outcome,'unchanged');
  const other=create('other',{content:fact+' Shared.'});
  call('update',{...update,id:other.id,content:other.content,idempotencyKey:'shared'});
  const retain={...update,expectedRevision:2,idempotencyKey:'retain',content:'Maple is used by Orion.',relationships:[{edgeId,sourceIndex:0}]};
  assert.equal(call('update',retain).data.memory.revision,3);
  assert.deepEqual(links().map(x=>x.revision),[2,3]);
  const removal={...retain,expectedRevision:3,relationships:[],content:'Updated knowledge.',idempotencyKey:'remove-edge'};
  const before=pending(id);
  assert.throws(()=>call('update',removal,{beforeCommit(){throw Error('abort');}}),/abort/);
  assert.deepEqual(pending(id),before);
  assert.equal(call('get',{id}).data.memory.revision,3);
  assert.equal(search('Updated').length,0);
  assert.throws(()=>call('update',{...removal,relationships:[{edgeId,sourceIndex:0}],sources:[{...source,excerpt:'other'}]}),/Unsupported/);
  assert.equal(call('update',removal).data.memory.revision,4);
  assert.deepEqual(links().map(x=>x.revision),[2,3]);
  const edge=call('get',{id:`edge:${edgeId}`}).data.memory;
  assert.deepEqual(edge.knowledgeRefs.map(x=>x.id),[other.id]);
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
});

test('replace the support set without mutating another project or the previous revision',()=>{
  const old='Polaris uses Ash.';
  const next='Polaris uses Birch.';
  const snapshot=(target,content)=>({content,basis:'observed',sources:[{...source,excerpt:content}],
    metadata:{kind:'fact',subject:'Polaris',key:'engine',value:target},
    relationships:[{sourceIndex:0,relationship:{...relation.relationship,source:'Polaris',target,fact:content}}]});
  const original=snapshot('Ash',old);
  const {id}=create('polaris',{content:old,metadata:original.metadata,sources:original.sources,basis:'observed'});
  call('update',{...original,id,expectedRevision:1,idempotencyKey:'polaris-edge'});
  const oldEdge=db.prepare('SELECT edge FROM memory_links WHERE knowledge=?').get(id).edge;
  const request={...snapshot('Birch',next),id,expectedRevision:2,idempotencyKey:'polaris-replace'};
  assert.throws(()=>call('update',{...request,relationships:undefined}),/Specify relationships/);
  const second=fs.mkdtempSync(join(require('node:os').tmpdir(),'other-project-'));
  try {
    const scope={kind:'project',projectId:runMemory('init',{name:'other'},{workspace:second}).data.projectId};
    const foreign=create('foreign',{scope,content:old,sources:original.sources});
    assert.throws(()=>call('update',{...base,id:foreign.id,content:old,scope,expectedRevision:1,sources:original.sources,
      relationships:[{edgeId:oldEdge,sourceIndex:0}],idempotencyKey:'foreign-edge'}),/Unsupported/);
  } finally {fs.rmSync(second,{recursive:true,force:true});}
  assert.equal(call('update',request).data.memory.revision,3);
  assert.equal(call('get',{id,revision:2}).data.memory.metadata.value,'Ash');
  assert.equal(search('Ash').length,0);
  assert.ok(search('Birch').some(r=>r.edgeId && r.knowledgeRefs.some(k=>k.id===id && k.revision===3)));
  assert.equal(db.prepare('SELECT count(*) AS n FROM memory_links WHERE knowledge=? AND revision=2').get(id).n,1);
});

test('CLI update and concurrent stale writer protection',async()=>{
  const {id}=create('cli',{content:'CLI initial'});
  const cli=join(__dirname,'../bin/csl-agent-kit.js');
  const run=i=>new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[cli,'memory','update','--input-file','-','--json'],{cwd:home,env:{...process.env,NODE_NO_WARNINGS:'1'}});
    let output='';for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>output+=chunk);
    child.on('error',reject);child.on('close',()=>{try{resolve(JSON.parse(output));}catch{reject(Error(output));}});
    child.stdin.end(JSON.stringify({...base,id,expectedRevision:1,idempotencyKey:`cli-${i}`,content:`CLI ${i}`}));
  });
  const results=await Promise.all([run(1),run(2)]);
  assert.equal(results.filter(r=>r.ok).length,1);
  assert.equal(results.find(r=>!r.ok).error.code,'REVISION_CONFLICT');
  assert.equal(call('get',{id}).data.memory.revision,2);
});

test('vector digest reuse, outage, restart recovery and purge',async t=>{
  const socket=join('/tmp',`mem-${process.pid}-${Date.now()}.sock`);
  const server=spawn(process.execPath,['-e',`const fs=require('fs');const socket=process.argv[1];require('http').createServer((req,res)=>{let body='';req.on('data',s=>body+=s);req.on('end',()=>{const {texts}=JSON.parse(body);res.end(JSON.stringify({model:'a'.repeat(64),values:(texts||['']).map(()=>Array(1024).fill(1))}));});}).listen(socket,()=>{fs.chmodSync(socket,0o600);console.log('ready')})`,socket]);
  t.after(()=>{server.kill();fs.rmSync(socket,{force:true});});
  await require('node:events').once(server.stdout,'data');
  process.env.CSL_MEMORY_EMBEDDING='1';process.env.CSL_MEMORY_ENABLED='1';process.env.CSL_MEMORY_SOCKET=socket;
  const scope={kind:'user'};
  const {id}=create('global',{scope});
  call('reindex',{scope});
  assert.equal(pending(id),undefined);
  const file=require('../bin/memory/providers/local').fileFor(scope);
  const vector=()=>{const v=new DatabaseSync(file,{readOnly:true});try{return v.prepare('SELECT * FROM vectors WHERE id=?').get(id);}finally{v.close();}};
  const first=vector();assert.ok(first.input_digest);
  process.env.CSL_MEMORY_SOCKET=socket+'.offline';
  const request={...base,id,scope,expectedRevision:1,sources:[source,{...source,uri:'another'}],idempotencyKey:'evidence'};
  call('update',request);
  assert.equal(vector().revision,2);
  assert.deepEqual(vector().embedding,first.embedding);
  assert.equal(pending(id),undefined);
  call('update',{...request,expectedRevision:2,content:'Vector changed',idempotencyKey:'new-text'});
  assert.equal(vector(),undefined);
  assert.equal(pending(id).revision,3);
  process.env.CSL_MEMORY_SOCKET=socket;
  const retry=spawnSync(process.execPath,[join(__dirname,'../bin/csl-agent-kit.js'),'memory','sync','--scope','user','--json'],{cwd:home,encoding:'utf8'});
  assert.equal(retry.status,0,retry.stderr);
  assert.equal(vector().revision,3);assert.notEqual(vector().input_digest,first.input_digest);
  assert.equal(pending(id),undefined);
  const legacy=new DatabaseSync(file);
  legacy.exec('ALTER TABLE vectors DROP COLUMN input_digest');legacy.close();
  assert.equal(call('sync',{scope}).data.updated,0);
  assert.equal(vector().revision,3);
  call('update',{...request,expectedRevision:3,content:'Vector changed',sources:[source],idempotencyKey:'legacy-vector'});
  assert.equal(vector().revision,4);assert.ok(vector().input_digest);
  call('forget',{scope,id,expectedRevision:4,mode:'purge',reason:'cleanup',idempotencyKey:'purge'});
  assert.equal(vector(),undefined);assert.equal(pending(id),undefined);
  assert.equal(db.prepare('SELECT count(*) AS n FROM memory_index_outbox WHERE scope_key=?').get(project).n>0,true);
});
