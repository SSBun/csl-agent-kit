'use strict';
// Simulate extraction only. The actual queue, write, model load and query run locally.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const q=require('../../bin/memory/formation/queue');
const worker=require('../../bin/memory/formation/worker');
const {modelConfig}=require('../../bin/memory/formation/agent');
const {runMemory}=require('../../bin/memory/core');
async function main(){
  if(!process.env.CSL_MEMORY_EMBEDDING_DIR||!process.env.CSL_MEMORY_PYTHON)throw Error('Configure managed embedding first');
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'memory-life-agent-'));
  process.env.CSL_AGENT_KIT_HOME=path.join(root,'home');
  process.env.CSL_MEMORY_IDLE_SECONDS='3';
  for(const k of Object.keys(process.env))if(k.startsWith('GIT_')||k==='CSL_MEMORY_SOCKET')delete process.env[k];
  const op=(name,input={})=>runMemory(name,input,{workspace:root}).data;
  let db,observer,timer;
  try{
    op('init');op('reindex');modelConfig('set','fixture/model',root);
    const p=q.project(root);db=q.open(p,true);q.toggle(db,true);observer=q.open(p);
    const epoch=q.state(db).epoch,owner='synthetic';worker.claim(db,epoch,owner);
    const quote='Bound candidates before aggregation.';
    q.baseline(db,epoch,'stream',[]);
    q.capture(db,epoch,'stream','sample',[{id:'a1',type:'message',message:{role:'assistant',content:quote}}]);
    let ticks=0,blocked=0;
    timer=setInterval(()=>{
      try{q.atomic(observer,()=>observer.prepare('UPDATE service SET heartbeat=? WHERE owner=?').run(Date.now(),owner));ticks++;}catch{blocked++;}
    },100);
    const started=performance.now();
    await worker.processOne({db,p,epoch,owner,host:{agentDir:root},signal:new AbortController().signal,
      reviewer:require('./fixture-review'),
      extractor:async()=>({reason:'Sample',candidates:[{duration:'durable',scope:'project',entry:'a1',quote,reason:'Avoid repeated work',event:'completion',assessment:{reusable:true,durable:true,useful:true,verified:true},candidate:{content:quote,metadata:{kind:'experience'}}}]})});
    const elapsedMs=Math.round(performance.now()-started);
    const answer=op('retrieve',{query:'aggregation',includeUser:false});
    console.log(JSON.stringify({elapsedMs,ticks,blocked,job:db.prepare('SELECT state,error FROM jobs').get(),change:db.prepare('SELECT state FROM changes').get(),mode:answer.search,found:answer.items.some(i=>i.content===quote)},null,2));
  }finally{clearInterval(timer);observer?.close();db?.close();fs.rmSync(root,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
