'use strict';
// Use only a unique transient home and the managed process created for it.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync,execFile}=require('node:child_process');
const asyncExec=require('node:util').promisify(execFile);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const cli=path.resolve(__dirname,'../../bin/csl-agent-kit.js');
async function main(){
  if(!process.env.CSL_MEMORY_PYTHON||!process.env.CSL_MEMORY_EMBEDDING_DIR)throw Error('Configure local model first');
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'embedding-observe-'));
  const env={...process.env,CSL_AGENT_KIT_HOME:path.join(root,'home'),CSL_MEMORY_IDLE_SECONDS:'5',NODE_NO_WARNINGS:'1'};
  delete env.CSL_MEMORY_SOCKET;
  for(const k of Object.keys(env))if(k.startsWith('GIT_'))delete env[k];
  const invoke=(cwd,args,extra={},json)=>JSON.parse(execFileSync(process.execPath,[cli,'memory',...args,'--json'],{cwd,env:{...env,...extra},input:json&&JSON.stringify(json),encoding:'utf8',timeout:65000})).data;
  const status=()=>invoke(root,['embedding','status']);
  const query=['retrieve','--query','quartz'];
  const results={};
  try{
    const dirs=Array.from({length:4},(_,i)=>path.join(root,String(i)));
    for(const dir of dirs){
      fs.mkdirSync(dir);invoke(dir,['init']);
      invoke(dir,['remember','--input-file','-'],{},{content:'Quartz checkpoints use a durable queue.',basis:'observed',idempotencyKey:'entry',sources:[{type:'task',uri:'synthetic'}]});
    }
    results.preflight=invoke(dirs[0],query).fallback;
    results.before=status();
    const start=performance.now();
    results.cold=await Promise.all(dirs.map(async cwd=>{
      const {stdout}=await asyncExec(process.execPath,[cli,'memory','reindex','--json'],{cwd,env,timeout:65000});
      return {count:JSON.parse(stdout).data.count,pid:status().pid,ms:Math.round(performance.now()-start)};
    }));
    const hot=performance.now();results.warm=invoke(dirs[0],query).search;
    results.warmMs=Math.round(performance.now()-hot);
    results.service=status();
    results.external=invoke(dirs[0],query,{CSL_MEMORY_SOCKET:path.join(root,'absent.sock')}).fallback;
    results.invalid=invoke(dirs[0],query,{CSL_MEMORY_PYTHON:path.join(root,'absent')}).fallback;
    results.lexical=invoke(dirs[0],[...query,'--search','fts5']).search;
    // Check the exact endpoint before simulating an abrupt exit.
    const id=results.service.pid;
    const command=execFileSync('ps',['-p',String(id),'-o','command='],{encoding:'utf8'});
    const key=require('node:crypto').createHash('sha256').update(JSON.stringify([env.CSL_AGENT_KIT_HOME,env.CSL_MEMORY_PYTHON,env.CSL_MEMORY_EMBEDDING_DIR,5,path.resolve(__dirname,'../../bin/memory/providers'),1])).digest('hex').slice(0,24);
    const endpoint=`/tmp/csl-embedding-${process.getuid()}-${key}/service.sock`;
    if(!command.includes('qwen_local.py')||!command.includes(`--socket ${endpoint} `))throw Error('Unexpected process identity');
    process.kill(id,'SIGKILL');await sleep(300);
    results.afterCrash=status().state;
    results.recovered=invoke(dirs[1],query).search;
    results.restarted=status().pid;
    for(let i=0;i<8&&status().state==='ready';i++)await sleep(1000);
    results.afterIdle=status().state;
    results.socketRemoved=!fs.existsSync(endpoint);
    results.awake=invoke(dirs[2],query).search;
    results.newPid=status().pid;
    await sleep(6200);results.final=status().state;
    console.log(JSON.stringify(results,null,2));
  }finally{fs.rmSync(root,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
