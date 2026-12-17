'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const {runMemory}=require('../../bin/memory/core');
const {isolate}=require('./multi-store');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'multi-constraints-'));
isolate(root);
const main=path.join(root,'main'),other=path.join(root,'other');
const run=(op,input={},workspace=main)=>runMemory(op,input,{workspace}).data;
const socket=process.env.CSL_MEMORY_SOCKET;
delete process.env.CSL_MEMORY_EMBEDDING_DIR;
const cli=path.resolve(__dirname,'../../bin/csl-agent-kit.js');
const search=(extra={})=>run('retrieve',{query:'quartz expiry 30',queries:['quartz capacity 80','quartz report'],context:{harnesses:['pi']},includeUser:false,...extra});
try{
  for(const dir of [main,other]){fs.mkdirSync(dir);run('init',{},dir);}
  const record=(content,key,extra={},dir=main)=>run('remember',{content,basis:'observed',idempotencyKey:key,sources:[{type:'task',uri:key}],...extra},dir).memory;
  const a=record('Quartz expiry 30 minutes','normal');
  const b=record('Quartz capacity 80 workers','limit');
  const c=record('Quartz report uses JSON.','report');
  record('Quartz report user','user',{scope:{kind:'user'}});
  record('Quartz report foreign','foreign',{},other);
  record('Quartz report obsolete','expired',{metadata:{validUntil:'2001-01-01T00:00:00Z'}});
  record('Quartz report pending','pending',{basis:'inferred'});
  record('Quartz report incompatible','other',{metadata:{appliesTo:{harnesses:['different']}}});
  const bad=record('Quartz report incorrect','bad');
  run('feedback',{id:bad.id,expectedRevision:1,kind:'incorrect',idempotencyKey:'bad-vote'});
  assert.equal(search().fallback,'INDEX_MISSING');
  run('reindex');
  const checks=[];
  for(const mode of ['hybrid','vector','fts5']){
    const res=search({search:mode});assert.equal(res.search,mode);
    assert.equal(new Set(res.items.map(x=>x.id)).size,res.items.length);
    assert(res.items.every(x=>[a.id,b.id,c.id].includes(x.id)));
    for(const item of res.items){
      if(item.questionIndexes.includes(0))assert.equal(item.id,a.id);
      if(item.questionIndexes.includes(1))assert.equal(item.id,b.id);
    }
    if(mode!=='vector')assert.equal(res.items.length,3);
    checks.push([mode,res.items.length]);
  }
  const input={query:'quartz expiry 30',queries:['quartz capacity 80','quartz report'],context:{harnesses:['pi']},includeUser:false,budget:{maxItems:2,maxChars:20,maxOutputBytes:850}};
  const raw=execFileSync(process.execPath,[cli,'memory','retrieve','--input-file','-','--json'],{cwd:main,input:JSON.stringify(input),env:{...process.env,NODE_NO_WARNINGS:'1'}});
  const limited=JSON.parse(raw).data;
  assert(limited.truncated&&limited.items.length>0&&limited.items.length<=2&&raw.length<=850&&limited.items.reduce((n,x)=>n+x.content.length,0)<=20);
  assert.deepEqual(run('plan',{query:'Quartz',queries:['QUARTZ','quartz report','Quartz  Report']}).questions,['Quartz','quartz report']);
  for(const queries of [null,'x',[''],['x','y','z','w'],['a',3],['!!!']])assert.throws(()=>search({queries}),{code:'INVALID_INPUT'});
  assert.throws(()=>search({search:'rerank'}),{code:'INVALID_INPUT'});
  assert.deepEqual(search({queries:['Quartz expiry 30']}),search({queries:[]}));
  delete process.env.CSL_MEMORY_SOCKET;
  assert.equal(search().fallback,'MODEL_DISABLED');
  run('revise',{id:c.id,expectedRevision:1,content:'Quartz report uses CSV.',sources:c.sources,basis:'observed',idempotencyKey:'rev'});
  process.env.CSL_MEMORY_SOCKET=socket;
  const stale=search();assert.equal(stale.fallback,'INDEX_STALE');assert(stale.items.every(i=>i.id!==c.id||i.revision===2));
  run('sync');assert.equal(search().search,'hybrid');
  run('forget',{id:a.id,expectedRevision:1,reason:'fixture',mode:'retract',idempotencyKey:'remove'});
  assert(!search().items.some(item=>item.id===a.id));
  console.log({checks,bytes:raw.length,stale:stale.fallback});
}finally{fs.rmSync(root,{recursive:true,force:true});}
