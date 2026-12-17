'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {runMemory}=require('../../bin/memory/core');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'hybrid-size-'));
process.env.CSL_AGENT_KIT_HOME=path.join(root,'data');
for(const k of Object.keys(process.env))if(k.startsWith('GIT_'))delete process.env[k];
const run=(op,input)=>runMemory(op,input,{workspace:root}).data;
try{
  run('init',{});
  for(let i=0;i<1000;i++)run('remember',{content:`Service ${i} uses port ${10000+i} for local diagnostics.`,basis:'observed',sources:[{type:'task',uri:`fixture-${i}`}],idempotencyKey:`fixture-${i}`});
  const start=performance.now(),build=run('reindex',{});
  const result={count:build.count,model:build.model,indexBytes:build.bytes,buildMs:performance.now()-start,sourceBytes:fs.statSync(path.join(process.env.CSL_AGENT_KIT_HOME,'memory/memory.sqlite')).size,latency:{}};
  for(const search of ['fts5','vector','hybrid','rerank']){
    const times=[];
    for(let i=0;i<12;i++){
      const t=performance.now(),response=run('retrieve',{query:'local diagnostics',search});
      assert.equal(response.search,search);assert(!response.fallback);
      times.push(performance.now()-t);
    }
    times.sort((a,b)=>a-b);result.latency[search]={p50:times[5],p95:times[11]};
  }
  console.log(JSON.stringify(result,null,2));
}finally{fs.rmSync(root,{recursive:true,force:true});}
