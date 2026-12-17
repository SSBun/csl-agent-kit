'use strict';
// Reproducible observations on a private synthetic store, with a real embedding service.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const {runMemory}=require('../../bin/memory/core');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'memory-delta-'));
const socket=process.env.CSL_MEMORY_SOCKET;
delete process.env.CSL_MEMORY_EMBEDDING_DIR; // Exercise manual service disconnection.
process.env.CSL_AGENT_KIT_HOME=path.join(root,'home');
for(const k of Object.keys(process.env))if(k.startsWith('GIT_'))delete process.env[k];
const main=path.join(root,'main'),other=path.join(root,'other');
const run=(op,input={},workspace=main)=>runMemory(op,input,{workspace}).data;
const cli=(op,...args)=>JSON.parse(execFileSync(process.execPath,[path.resolve(__dirname,'../../bin/csl-agent-kit.js'),'memory',op,...args,'--json'],{cwd:main,env:{...process.env,NODE_NO_WARNINGS:'1'}})).data;
const sample=(key,content)=>({content,basis:'observed',sources:[{type:'task',uri:key}],idempotencyKey:key});
const dir=path.join(process.env.CSL_AGENT_KIT_HOME,'memory','vectors');
const digest=v=>createHash('sha256').update(v).digest('hex');
const rows=file=>{
  const db=new DatabaseSync(file,{readOnly:true});
  try{return db.prepare('SELECT id,revision,embedding FROM vectors ORDER BY id').all().map(r=>[r.id,r.revision,digest(r.embedding)]);}finally{db.close();}
};
const retrieve=()=>run('retrieve',{query:'quartz',includeUser:false});
const timed=fn=>{const start=performance.now();fn();return Math.round(performance.now()-start);};
try{
  for(const p of [main,other]){fs.mkdirSync(p);run('init',{},p);}
  for(let i=0;i<32;i++)run('remember',sample(`initial-${i}`,`Quartz archive partition ${i} uses independent checksums.`));
  const before=retrieve().fallback;
  const rebuildMs=timed(()=>run('reindex'));
  const file=path.join(dir,fs.readdirSync(dir)[0]);
  const original=rows(file);
  const key={scope:{kind:'user'}};
  run('reindex',key);
  const userFile=path.join(dir,fs.readdirSync(dir).find(f=>path.join(dir,f)!==file));
  run('remember',{...sample('user','Quartz user preference'),...key});
  run('remember',sample('other','Quartz sibling project'),other);
  const insert=sample('new','Quartz reports are exported to JSON.');
  let memory;
  const insertMs=timed(()=>{memory=run('remember',insert).memory;});
  const id=memory.id;
  const inserted=rows(file).find(r=>r[0]===id);
  const revision={id,expectedRevision:1,...sample('rev','Quartz reports are exported to CSV.')};
  const reviseMs=timed(()=>run('revise',revision));
  const revised=rows(file).find(r=>r[0]===id);
  const replay=run('revise',revision).memory.revision;
  const fresh=retrieve();
  const forget={id,expectedRevision:2,reason:'synthetic',mode:'retract',idempotencyKey:'remove'};
  run('forget',{...forget,dryRun:true});
  const preview=rows(file).length;
  delete process.env.CSL_MEMORY_SOCKET;
  run('forget',forget);
  const retracted=rows(file).length;
  const offline=run('remember',sample('offline','Quartz missing record')).memory;
  process.env.CSL_MEMORY_SOCKET=socket;
  const stale=retrieve().fallback;
  const repaired=cli('sync').updated;
  const recovered=retrieve().search;
  run('forget',{...forget,id:offline.id,mode:'purge',expectedRevision:1,idempotencyKey:'delete'});
  const purged=rows(file).length;
  const lock=new DatabaseSync(path.join(path.dirname(dir),'vector-locks',path.basename(file)));
  let busy;
  try{lock.exec('BEGIN IMMEDIATE');busy=run('remember',sample('busy','Quartz deferred by lock')).memory.revision;}finally{lock.close();}
  const deferred=retrieve().fallback;
  run('remember',sample('later','Quartz additional document'));
  const caughtUp=retrieve().search;
  const final=rows(file);
  delete process.env.CSL_MEMORY_SOCKET;
  for(let i=0;i<17;i++)run('remember',sample(`gap-${i}`,`Quartz backlog document ${i}`));
  process.env.CSL_MEMORY_SOCKET=socket;
  const backlog=cli('sync');
  const restored=retrieve().search;
  console.log(JSON.stringify({backlog:backlog.updated,restored,before,rebuildMs,insertMs,reviseMs,inserted:inserted?.[1],revised:revised?.[1],changed:inserted?.[2]!==revised?.[2],replay,fresh:fresh.search,preview,retracted,stale,repaired,recovered,purged,busy,deferred,caughtUp,unchanged:original.filter(r=>final.some(x=>JSON.stringify(x)===JSON.stringify(r))).length,project:final.length,user:rows(userFile).length,indexes:fs.readdirSync(dir).length,noOp:cli('sync').updated},null,2));
}finally{fs.rmSync(root,{recursive:true,force:true});}
