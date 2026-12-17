'use strict';
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {createHash}=require('node:crypto');
const {spawnSync}=require('node:child_process');
const {MemoryError}=require('../store');
const fail=code=>{throw new MemoryError(code,`Local embedding service: ${code}`);};
function config(){
  const env=process.env;
  const weights=require('./llama-install');
  if(weights.disabled())return {mode:'disabled'};
  if(env.CSL_MEMORY_SOCKET)return {mode:'external',socket:env.CSL_MEMORY_SOCKET};
  const native=!env.CSL_MEMORY_EMBEDDING_DIR;
  const python=native?process.execPath:env.CSL_MEMORY_PYTHON,embedding=native?weights.file():env.CSL_MEMORY_EMBEDDING_DIR;
  const idle=Number(env.CSL_MEMORY_IDLE_SECONDS??300);
  if(!python||!path.isAbsolute(python)||!path.isAbsolute(embedding)||!Number.isInteger(idle)||idle<2||idle>86400)fail('INVALID_MODEL_CONFIG');
  const home=path.resolve(env.CSL_AGENT_KIT_HOME||path.join(os.homedir(),'.csl-agent-kit'));
  const key=createHash('sha256').update(JSON.stringify([home,python,embedding,idle,__dirname,native?require('./llama-service').model:1])).digest('hex').slice(0,24);
  const dir=`/tmp/csl-embedding-${process.getuid?.()}-${key}`;
  return {mode:'managed',socket:path.join(dir,'service.sock'),python,embedding,idle,native};
}
function privateDirectory(socket,create){
  const dir=path.dirname(socket);
  if(create){try{fs.mkdirSync(dir,{mode:0o700});}catch(e){if(e.code!=='EEXIST')throw e;}}
  const stat=fs.lstatSync(dir,{throwIfNoEntry:false});
  if(!stat)return false;
  if(!stat.isDirectory()||stat.uid!==process.getuid?.()||(stat.mode&0o077))fail('UNSAFE_MODEL_DIRECTORY');
  return true;
}
function available(socket){
  if(!socket||!path.isAbsolute(socket))return false;
  const stat=fs.lstatSync(socket,{throwIfNoEntry:false});
  return stat?.isSocket()&&stat.uid===process.getuid?.()&&!(stat.mode&0o077);
}
function endpoint(recover=false){
  const c=config();
  if(c.mode==='disabled')fail('MODEL_DISABLED');
  if(c.mode==='managed'){
    if(c.native && require('./llama-install').state()!=='installed')fail('MODEL_NOT_READY');
    privateDirectory(c.socket,true);
    if(recover||!available(c.socket)){
      const start=spawnSync(c.python,c.native?[path.join(__dirname,'llama-service.js'),'ensure',c.socket,String(c.idle)]:['-I',path.join(__dirname,'launch.py'),c.socket,'--embedding',c.embedding,'--idle-seconds',String(c.idle)],
        {timeout:48000,stdio:'ignore'});
      if(start.status!==0)fail('MODEL_START_FAILED');
    }
  }
  if(!available(c.socket))fail('SOCKET_UNAVAILABLE');
  return c.socket;
}
function status(){
  const c=config(),info={mode:c.mode,idleSeconds:c.idle};
  if(c.mode==='disabled')return {...info,state:'disabled'};
  if(c.native){
    info.engine='llama.cpp';
    const state=require('./llama-install').state();
    if(state!=='installed')return {...info,state};
  }
  if((c.mode==='managed'&&!privateDirectory(c.socket,false))||!available(c.socket))return {...info,state:c.native?'idle':'unavailable'};
  const r=spawnSync('curl',['-q','--silent','--fail','--noproxy','*','--unix-socket',c.socket,'http://localhost/status'],{encoding:'utf8',timeout:2000,maxBuffer:16384});
  if(r.status!==0)return {...info,state:r.status===7?'unavailable':'unresponsive'};
  let service;
  try{service=JSON.parse(r.stdout);}catch{fail('MODEL_RESPONSE');}
  if(!Number.isSafeInteger(service?.pid)||service.pid<=0||!/^[a-f0-9]{64}$/.test(service.model))fail('MODEL_RESPONSE');
  const ps=spawnSync('ps',['-p',String(service.pid),'-o','rss='],{encoding:'utf8',timeout:1000});
  return {...service,...info,state:'ready',rssBytes:ps.status===0?Number(ps.stdout.trim())*1024:null};
}
module.exports={endpoint,status};
