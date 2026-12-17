'use strict';
// Compare the two engines against identical rows and stable IDs. Historical
// reports alone are not a baseline for changes to the round 11 code.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const {isolate}=require('./multi-store');
const {runMemory}=require('../../bin/memory/core');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'multi-replay-'));
const memory=path.join(root,'old');
isolate(root);
const sets={...require('./retrieval-cases'),unseen:require('./hybrid-unseen')};
try{
  fs.cpSync(path.resolve(__dirname,'../../bin/memory'),memory,{recursive:true});
  execFileSync('patch',['-s','-p0','-i',path.join(__dirname,'round11-source.patch')],{cwd:memory});
  const old=require(path.join(memory,'core')).runMemory;
  const results=[];
  for(const [suite,groups] of Object.entries(sets))for(const [name,docs,queries] of groups){
    const workspace=path.join(root,suite+'-'+name);fs.mkdirSync(workspace);
    const run=(op,input={})=>runMemory(op,input,{workspace}).data;
    run('init');const ids=new Map();
    for(const [i,[label,content,metadata]] of docs.entries()){
      const m=run('remember',{content,metadata,basis:'observed',sources:[{type:'task',uri:label}],idempotencyKey:`${label}-${i}`}).memory;
      ids.set(m.id,label);
    }
    if(suite==='unseen')run('reindex');
    for(const [query,expected,context,maxChars=2000] of queries){
      const input={query,includeUser:false,budget:{maxItems:3,maxChars,maxOutputBytes:4096},...(context?{context}:{})};
      const before=old('retrieve',input,{workspace}).data,after=run('retrieve',input);
      const labels=x=>x.items.map(item=>ids.get(item.id)+(item.contentTruncated?'…':''));
      const projected=x=>x.items.map(({score,...item})=>item);
      results.push({suite,name,query,expected,before:labels(before),after:labels(after),mode:after.search,equal:JSON.stringify(projected(before))===JSON.stringify(projected(after))&&before.search===after.search&&before.fallback===after.fallback&&before.truncated===after.truncated});
    }
  }
  console.log(JSON.stringify(results,null,2));
}finally{fs.rmSync(root,{recursive:true,force:true});}
