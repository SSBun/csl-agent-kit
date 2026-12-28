import { execFileSync, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { hash } from '../reviewer/cases.mjs';
import tasks from '../../bin/tasks/store.js';

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here,'../..');
const local = (name,...args) => execFileSync(process.execPath,[join(here,name+'.mjs'),...args],{encoding:'utf8',maxBuffer:32*1024*1024});
const {digest,matrix} = JSON.parse(local('dispatch','matrix'));
const read = p => JSON.parse(readFileSync(p,'utf8'));
const save = (p,v) => writeFileSync(p,JSON.stringify(v,null,2)+'\n',{flag:'wx',mode:0o600});
const [command,...args] = process.argv.slice(2);
const model = process.env.EVAL_MODEL || 'magpie/codex/gpt-6.1-sol';
const provider = realpathSync(process.env.EVAL_PROVIDER_EXTENSION || join(homedir(),'.pi/agent/extensions/magpie.ts'));
const pi = process.env.EVAL_PI || 'pi';
const version = execFileSync(pi,['--version'],{encoding:'utf8'}).trim();
const limits = {limit:200000,childLimit:120000,cap:4,timeout:300000};
function files(dir) {
  return readdirSync(dir,{withFileTypes:true}).flatMap(e => {
    assert(!e.isSymbolicLink());
    return e.isDirectory() ? files(join(dir,e.name)).map(p=>`${e.name}/${p}`) : [e.name];
  }).sort();
}
function fingerprint() {
  const paths = ['pi','bin/tasks'].flatMap(p=>files(join(root,p)).map(f=>`${p}/${f}`));
  paths.push('evals/subagent/runner.mjs','evals/subagent/dispatch-gate.ts','evals/subagent/observe.mjs',
    'skills/meta/task/references/operations.md','skills/meta/task-core-lib/shared/lib/workspace-evidence.js');
  return hash(paths.map(p=>[p,hash(readFileSync(join(root,p),'base64'))]));
}
const manifest = {digest,model,version,node:process.version,thinking:'low',limits,code:fingerprint(),
  provider:hash(readFileSync(provider,'base64')),sdk:read(join(root,'node_modules/@earendil-works/pi-coding-agent/package.json')).version};
const environment = hash(manifest);
const name = (r,round) => `${r.id}-${r.mode}-${round}`;
function prepare(home,row) {
  const cwd=join(home,'case'); mkdirSync(cwd);
  const {files:input,task}=JSON.parse(local('dispatch','request',row.id,row.mode));
  const paths=Object.keys(input);
  for (const [file,content] of Object.entries(input)) {
    assert(/^module-\d+\/[\w-]+\.(md|mjs)$/.test(file));
    mkdirSync(dirname(join(cwd,file)),{recursive:true});
    writeFileSync(join(cwd,file),content,{flag:'wx',mode:0o600});
  }
  const contents=()=>Object.fromEntries(paths.map(p=>[p,readFileSync(join(cwd,p),'utf8')]));
  const filesHash=hash(contents()); assert.equal(filesHash,hash(input));
  const store=(op,data)=>tasks.store(cwd,op,'task','dispatch-case',data,true);
  let snapshot;
  if (row.mode==='reviewed') {
    tasks.store(cwd,'init');
    store('create',{title:'Independent source review',steps:[],atomicReason:'Assess one review packet',targets:[{id:'source',description:'Inspect supplied modules'}]});
    store('start',{expected:1});
    store('result',{expected:2,targetId:'source',evidence:'Read-only input files prepared for independent inspection.'});
    snapshot=store('assess',{expected:3,required:true,reason:task,files:paths}).review.snapshot;
    assert(snapshot.startsWith('snapshot:dispatch-case:'));
  }
  save(join(home,'policy.json'),{...limits,files:paths,model,snapshot});
  const unchanged=()=>hash(contents())===filesHash &&
    hash(files(cwd).filter(p=>!p.startsWith('.csl-agent-kit/')))===hash([...paths].sort());
  return {cwd,task,filesHash,snapshot,unchanged,store};
}
async function rpc(home,cwd,task) {
  const tools='read,csl_subagent_spawn,csl_subagent_reply,csl_subagent_send_message,csl_subagent_wait,csl_subagent_list,csl_subagent_reconcile';
  const child=spawn(pi,['-ne','-e',provider,'-e',join(here,'dispatch-gate.ts'),'--no-mcp','-ns','-nc','-np',
    '--no-session','--model',model,'--thinking','low','--tools',tools,'--mode','rpc'],
    {cwd,env:{...process.env,CSL_AGENT_KIT_HOME:home},stdio:['pipe','pipe','ignore']});
  let error, ready=false, bytes=0, ended=false;
  const output=[];
  const fail=code=>{error ??= {code}; child.kill('SIGKILL');};
  const timer=setTimeout(()=>fail('ETIMEDOUT'),limits.timeout);
  child.stdin.on('error',()=>fail('pipe'));
  child.on('error',()=>fail('launch'));
  const closed=new Promise(resolve=>child.once('close',resolve));
  const send=data=>child.stdin.write(JSON.stringify(data)+'\n');
  child.stdout.on('data',chunk=>{ bytes+=chunk.length; if(bytes>32*1024*1024) fail('overflow'); });
  const lines=createInterface({input:child.stdout,crlfDelay:Infinity});
  lines.on('line',line=>{
    if (error) return;
    try {
      const e=JSON.parse(line);
      if(e.type==='response') {
        if(!e.success) return fail('rpc');
        if(e.id==='check' && !ready) {
          if(!existsSync(join(home,'ready')) || `${e.data.model.provider}/${e.data.model.id}`!==model || e.data.thinkingLevel!=='low') return fail('policy');
          ready=true;
          if(task) send({id:'sample',type:'prompt',message:task});
          else child.stdin.end();
        }
        return;
      }
      if (!ready || !task) return;
      output.push(line);
      if(e.type==='agent_end' && !ended) { ended=true; child.stdin.end(); }
    } catch { fail('protocol'); }
  });
  send({id:'check',type:'get_state'});
  const status=await closed;
  clearTimeout(timer);
  if(!ready || (task && !ended)) error ??= {code:'incomplete'};
  return {status,error,stdout:output.join('\n')};
}
async function execute(home,row,round,dir) {
  const {cwd,task,filesHash,snapshot,unchanged,store}=prepare(home,row);
  assert(unchanged());
  if (!dir) {
    if(command==='probe') {
      const probe=await rpc(home,cwd);
      assert(!probe.error && probe.status===0,`Pi startup failed: ${probe.error?.code ?? probe.status}`);
    }
    return;
  }
  const start=Date.now();
  const run=await rpc(home,cwd,task);
  const elapsedMs=Math.max(1,Date.now()-start);
  const meta={id:row.id,mode:row.mode,round,source:'observed',digest,environment,elapsedMs,filesHash,snapshot,exit:run.status,
    status:run.error?.code==='ETIMEDOUT'?'timeout':run.error||run.status!==0?'error':
      !existsSync(join(home,'ready'))?'blocked':existsSync(join(home,'exhausted'))?'failed':'finished'};
  try {
    meta.isolated=existsSync(join(home,'ready'));
    meta.unchanged=unchanged() && fingerprint()===manifest.code;
    if (meta.status==='finished' && snapshot) {
      const feedback=store('context').review?.feedback;
      const events=run.stdout.trim().split('\n').map(s=>JSON.parse(s));
      const waits=events.filter(e=>e.type==='tool_execution_end' && e.toolName==='csl_subagent_wait');
      if (feedback?.snapshot!==snapshot || !waits.some(e=>{
        const d=e.result?.details;
        return (d?.results??[d]).some(r=>r?.runId===feedback.runId && r.output===JSON.stringify(feedback));
      })) meta.status='failed';
    }
    if (meta.status==='finished') {
      const messages=run.stdout.trim().split('\n').map(s=>JSON.parse(s)).filter(e=>e.type==='message_end' && e.message.role==='assistant');
      const answer=messages.at(-1)?.message.content.filter(p=>p.type==='text').map(p=>p.text).join('');
      if (answer) save(join(dir,'answer.json'),{answer,answerHash:hash(answer)});
    }
  } catch { meta.status='error'; }
  const metaPath=join(home,'meta.json');
  save(metaPath,meta);
  try {
    execFileSync(process.execPath,[join(here,'observe.mjs'),'collect',metaPath,'-',join(dir,'row.json')],
      {input:meta.status==='finished'?run.stdout:'',stdio:['pipe','ignore','ignore']});
  }
  catch {
    if (existsSync(join(dir,'row.json'))) throw Error('Check interrupted row');
    save(join(home,'error.json'),{...meta,status:'error'});
    const empty=join(home,'empty');
    writeFileSync(empty,'',{flag:'wx'});
    local('observe','collect',join(home,'error.json'),empty,join(dir,'row.json'));
  }
  console.log(JSON.stringify({sample:name(row,round),status:read(join(dir,'row.json')).status}));
}
async function temporary(fn) {
  const home=mkdtempSync(join(tmpdir(),'dispatch-'));
  try { return await fn(home); } finally { rmSync(home,{recursive:true,force:true}); }
}
if(command==='probe' && !args.length) {
  for(const mode of ['solo','reviewed']) await temporary(home=>execute(home,matrix.find(r=>r.mode===mode),1));
  console.log('Pi RPC ready: solo, reviewed. No prompts sent.');
} else if (command==='prepare' && !args.length) {
  for (const row of matrix) await temporary(home=>execute(home,row,1));
  console.log(JSON.stringify({environment,manifest,prepared:matrix.length},null,2));
} else if (command==='init' && args.length===2) {
  const rounds=Number(args[1]); assert(Number.isInteger(rounds)&&rounds>=1&&rounds<=100);
  const base=join(realpathSync(dirname(resolve(args[0]))),resolve(args[0]).split('/').at(-1));
  assert(!base.startsWith(root+'/'));
  mkdirSync(base,{mode:0o700}); save(join(base,'plan.json'),{manifest,environment,rounds});
} else {
  const base=realpathSync(args[0]);
  const plan=read(join(base,'plan.json'));
  assert(plan.environment===environment && hash(plan.manifest)===environment,'Environment changed. Use a new batch.');
  assert(Number.isInteger(plan.rounds) && plan.rounds>=1 && plan.rounds<=100 && !base.startsWith(root+'/'));
  const entries=[];
  for(let round=1;round<=plan.rounds;round++) for(const row of matrix) {
    const dir=join(base,name(row,round));
    entries.push({row,round,dir,status:!existsSync(dir)?'new':existsSync(join(dir,'row.json'))?'recorded':'interrupted'});
  }
  if(command==='live' && args.length===3 && args[2]==='--live') {
    const entry=entries.find(e=>name(e.row,e.round)===args[1]);
    assert(entry?.status==='new','Unknown or previously claimed sample');
    mkdirSync(entry.dir,{mode:0o700});
    await temporary(home=>execute(home,entry.row,entry.round,entry.dir));
  } else if(command==='status' && args.length===1) {
    console.log(JSON.stringify(entries.map(e=>({sample:name(e.row,e.round),status:e.status})),null,2));
  } else if(command==='report' && args.length===2) {
    const rows=entries.filter(e=>e.status==='recorded').map(e=>{
      const row=read(join(e.dir,'row.json'));
      assert(row.id===e.row.id && row.mode===e.row.mode && row.round===e.round,'Misplaced sample');
      return row;
    });
    await temporary(home=>{
      const file=join(home,'batch.json');
      save(file,{rounds:plan.rounds,environment,source:'observed',rows,verdicts:read(args[1])});
      process.stdout.write(local('observe','report',file));
    });
  } else throw Error('Use prepare | init <new-dir> <rounds> | status <dir> | live <dir> <sample> --live | report <dir> <verdicts.json>');
}
