'use strict';
// Observe a foreground CLI request with a local embedding service and synthetic data.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const {runMemory}=require('../../bin/memory/core');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'memory-full-'));
process.env.CSL_AGENT_KIT_HOME=path.join(root,'home');
for(const key of Object.keys(process.env))if(key.startsWith('GIT_'))delete process.env[key];
const cli=path.resolve(__dirname,'../../bin/csl-agent-kit.js');
const request={query:'Walnut',context:{intent:'performance',technologies:['SQLite']},includeUser:false};
const workspace=path.join(root,'main');
const run=(operation,input,workspaceDir=workspace)=>runMemory(operation,input,{workspace:workspaceDir}).data;
const bodies=new Set();
function observe(name,params={},socket=process.env.CSL_MEMORY_SOCKET){
  const raw=execFileSync(process.execPath,[cli,'memory','retrieve','--input-file','-','--json'],{cwd:workspace,input:JSON.stringify({...request,...params}),env:{...process.env,CSL_MEMORY_EMBEDDING_DIR:'',CSL_MEMORY_SOCKET:socket,NODE_NO_WARNINGS:'1'}});
  const {data}=JSON.parse(raw);
  return {name,mode:data.search,fallback:data.fallback,count:data.items.length,full:data.items.filter(i=>bodies.has(i.content)).length,summary:data.items.filter(i=>i.summaryOnly).length,foreign:data.items.filter(i=>i.content.includes('FOREIGN')).length,chars:data.items.reduce((n,i)=>n+i.content.length,0),bytes:raw.length,truncated:data.truncated};
}
try{
  const other=path.join(root,'other');
  for(const dir of [workspace,other]){fs.mkdirSync(dir);run('init',{},dir);}
  const {readProject,locate}=require('../../bin/memory/projects');
  if(readProject(locate(workspace)).projectId===readProject(locate(other)).projectId)throw Error('Shared project identity');
  for(let i=0;i<19;i++){
    const content=`Walnut SQLite checkpoint ${i}. `+'Monitor writer latency and check transaction duration. '.repeat(7)+`End marker ${i}.`;
    const input={content,basis:'observed',metadata:{kind:'fact',summary:`Walnut note ${i}`,appliesTo:{technologies:['SQLite']}},idempotencyKey:`walnut-${i}`,sources:[{type:'task',uri:`sample-${i}`}]};
    if(i<17){bodies.add(content);run('remember',input);}
    else run('remember',{...input,content:'Walnut FOREIGN '+i,...(i===18?{scope:{kind:'user'}}:{})},i===17?other:workspace);
  }
  run('reindex',{});
  console.table([observe('default'),observe('bare',{context:undefined}),observe('override',{budget:{maxItems:5}}),observe('small',{budget:{maxChars:80,maxOutputBytes:850}}),observe('explicit',{search:'fts5'}),observe('offline',{},'')]);
}finally{fs.rmSync(root,{recursive:true,force:true});}
