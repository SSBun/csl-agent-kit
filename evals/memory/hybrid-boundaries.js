'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'hybrid-boundary-'));
process.env.CSL_AGENT_KIT_HOME=path.join(root,'home');
for(const k of Object.keys(process.env))if(k.startsWith('GIT_'))delete process.env[k];
const cli=path.resolve(__dirname,'../../bin/csl-agent-kit.js');
const run=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,'memory',...args,'--json'],{cwd:root,env:{...process.env,NODE_NO_WARNINGS:'1'},encoding:'utf8'})).data;
const {runMemory}=require('../../bin/memory/core');
const op=(operation,input)=>runMemory(operation,input,{workspace:root}).data;
const record=(content,key,extra={})=>op('remember',{basis:'observed',content,idempotencyKey:key,sources:[{type:'task',uri:key}],...extra}).memory;
const search=(opts={})=>op('retrieve',{query:'request timeout',search:'hybrid',includeUser:false,...opts});
try{
  run('init');
  const a=record('Request timeout is 30 seconds','normal');
  record('Request timeout private','private',{scope:{kind:'user'}});
  record('Request timeout stale','expired',{metadata:{validUntil:'2020-01-01T00:00:00.000Z'}});
  record('Request timeout hidden','other',{metadata:{appliesTo:{harnesses:['other']}}});
  const flagged=record('Request timeout wrong','flagged');
  op('feedback',{id:flagged.id,expectedRevision:1,kind:'incorrect',idempotencyKey:'flagged-vote'});
  assert.equal(search().fallback,'INDEX_MISSING');
  const source=path.join(process.env.CSL_AGENT_KIT_HOME,'memory','memory.sqlite');
  const original=fs.readFileSync(source);
  const build=run('reindex');assert.equal(build.count,4);
  assert.equal(search({includeUser:true}).fallback,'INDEX_MISSING');
  run('reindex','--scope','user');
  assert.equal(run('retrieve','--query','request timeout','--search','rerank').search,'rerank');
  assert.equal(run('retrieve','--query','request timeout').search,'hybrid');
  for(const mode of ['vector','hybrid','rerank']){
    const r=search({search:mode,context:{harnesses:['pi']}});assert.equal(r.search,mode);assert.deepEqual(r.items.map(x=>x.id),[a.id]);
    assert.equal(search({search:mode,query:'request timeout 999'}).items.length,0);
  }
  const bounded=search({search:'rerank',budget:{maxChars:10,maxOutputBytes:640}});
  assert.equal(bounded.search,'rerank');
  assert(bounded.items.length&&bounded.items.reduce((n,it)=>n+it.content.length,0)<=10);
  assert(Buffer.byteLength(JSON.stringify({apiVersion:1,ok:true,data:bounded})+'\n')<=640);
  if(process.env.CSL_EVAL_EMBED_ONLY){
    const saved=process.env.CSL_MEMORY_SOCKET;
    process.env.CSL_MEMORY_SOCKET=process.env.CSL_EVAL_EMBED_ONLY;
    assert.equal(search().search,'hybrid');
    const degraded=search({search:'rerank'});
    assert.equal(degraded.search,'fts5');assert.equal(degraded.fallback,'MODEL_UNAVAILABLE');
    process.env.CSL_MEMORY_SOCKET=saved;
  }
  assert.deepEqual(fs.readFileSync(source),original);
  const socket=process.env.CSL_MEMORY_SOCKET;
  process.env.CSL_MEMORY_SOCKET=path.join(root,'missing.sock');
  assert.equal(search().fallback,'SOCKET_UNAVAILABLE');
  assert.throws(()=>op('reindex',{}),{code:'SOCKET_UNAVAILABLE'});
  process.env.CSL_MEMORY_SOCKET=socket;
  assert.equal(search().search,'hybrid');
  const input={id:a.id,expectedRevision:1,content:'Request timeout is 40 seconds',basis:'observed',sources:a.sources,idempotencyKey:'new-revision'};
  process.env.CSL_MEMORY_SOCKET=path.join(root,'missing.sock');
  op('revise',input);
  process.env.CSL_MEMORY_SOCKET=socket;
  const stale=search();assert.equal(stale.fallback,'INDEX_STALE');assert(!stale.items.some(x=>x.revision===1&&x.id===a.id));
  assert.equal(run('sync').updated,1);assert.equal(search().search,'hybrid');
  assert.equal(run('sync').updated,0);
  op('forget',{id:a.id,expectedRevision:2,reason:'fixture',mode:'retract',idempotencyKey:'withdraw'});
  assert(!search().items.some(x=>x.id===a.id));
  const file=fs.readdirSync(path.join(process.env.CSL_AGENT_KIT_HOME,'memory','vectors'));
  assert.equal(file.length,2);
  for(const name of file)fs.writeFileSync(path.join(process.env.CSL_AGENT_KIT_HOME,'memory','vectors',name),'invalid');
  assert.equal(search().search,'fts5');
  console.log('CLI, source bytes, scoped rebuild, stale revisions, feedback, expiry, harness, budgets, socket failure, rollback, withdrawal and corruption checked.');
}finally{fs.rmSync(root,{recursive:true,force:true});}
