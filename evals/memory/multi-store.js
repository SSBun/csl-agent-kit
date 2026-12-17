'use strict';
const {runMemory}=require('../../bin/memory/core');
const fs=require('node:fs'),path=require('node:path');
const {hash}=require('../../bin/memory/formation/queue');
const budget={maxItems:15,maxChars:10000,maxOutputBytes:40960};
function setup(root,g){
  const workspace=path.join(root,g.name);
  const run=(op,input={})=>runMemory(op,input,{workspace}).data;
  const mapFile=path.join(workspace,'labels.json');
  let labels;
  if(fs.existsSync(mapFile))labels=JSON.parse(fs.readFileSync(mapFile,'utf8'));
  else{
    fs.mkdirSync(workspace);run('init');labels={};
    g.docs.forEach(([kind,summary,detail],i)=>{
      const content=[summary,detail].filter(Boolean).join(' ');
      const m=run('remember',{content,basis:'observed',sources:[{type:'task',uri:`synthetic-${i}`}],metadata:{kind,summary},idempotencyKey:`case-${i}`}).memory;
      labels[m.id]=i;
    });
    if(g.docs.length===54){
      for(const kind of ['user','inactive'])run('remember',{content:g.docs[0][1]+' '+kind,basis:kind==='user'?'observed':'inferred',scope:{kind:kind==='user'?'user':'project'},sources:[{type:'task',uri:kind}],idempotencyKey:'foreign-'+kind});
    }
    const build=run('reindex');
    if(build.count!==g.docs.length||build.model!==require('./hybrid-final.json').builds[0].model)throw Error('Unexpected corpus or embedding');
    fs.writeFileSync(mapFile,JSON.stringify(labels));
  }
  return (input,limits=budget)=>{
    const t=performance.now();
    const res=run('retrieve',{includeUser:false,budget:limits,...input});
    if(res.search!==(input.search||'hybrid')||res.fallback)throw Error(res.fallback||'Unexpected mode');
    const ms=performance.now()-t;
    const items=res.items.map(x=>{
      if(!Object.hasOwn(labels,x.id)||x.contentTruncated||x.summaryOnly||x.revision!==1)throw Error('Invalid candidate');
      return {index:labels[x.id],content:x.content,kind:x.kind};
    });
    if(items.length>limits.maxItems||items.reduce((n,i)=>n+i.content.length,0)>limits.maxChars||Buffer.byteLength(JSON.stringify({apiVersion:1,ok:true,data:res})+'\n')>limits.maxOutputBytes)throw Error('Budget');
    return {items,ms,ids:items.map(i=>i.index)};
  };
}
function isolate(root){
  process.env.CSL_AGENT_KIT_HOME=path.join(root,'home');
  for(const k of Object.keys(process.env))if(k.startsWith('GIT_'))delete process.env[k];
}
module.exports={setup,isolate,budget,hash};
