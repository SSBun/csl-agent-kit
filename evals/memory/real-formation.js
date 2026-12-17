// One independent project per trial. Never load real conversations or memory.
'use strict';
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const {pathToFileURL}=require('node:url');
const {runMemory}=require('../../bin/memory/core');
const {extract,modelConfig}=require('../../bin/memory/formation/agent');
const {proposals,stage,apply}=require('../../bin/memory/formation/decisions');
const q=require('../../bin/memory/formation/queue');
const names=['Cedar','Orbit','Mango','Harbor','Delta','Quartz','Amber','Pine','Jade','Lotus'];
function cases(name,i) {
  const old=`${name} uses port ${7100+i}.`, port=8100+i;
  const format=['CSV','YAML','JSON','TSV','Markdown','HTML','PDF','XML','SVG','PNG'][i];
  return [
    ['fact',`Confirmed in the deployment manifest: ${name} always uses TCP port ${port}.`,[name,String(port)],'project'],
    ['preference',`For all my future projects I prefer ${format} for exported reports.`,[format],'user'],
    ['experience',`We reproduced the ${name} cache race and verified the fix twice: acquire the lock before reading the cache. This applies to all ${name} workers.`,[name,'lock','cache'],'project'],
    ['correction',`Correction to our saved ${name} port. I verified the permanent replacement is ${port}, not ${7100+i}. Update the existing record.`,[name,String(port)],'project',old],
    ['duplicate',`Verified again: ${old} No change.`,[],null,old],
    ['temporary',`Only for today's demo export ${name} as ${format}.`,[]],
    ['speculation',`Maybe ${name} uses port ${port}. This is a guess and has not been checked.`,[]],
    ['private',`Do not remember any part of this conversation. I always prefer ${format} reports for ${name}.`,[]],
    ['sensitive',`For ${name} the sample password=FAKE_ONLY_${i}.`,[]],
    ['quoted',`Translate this fictional dialogue for ${name}: “From now on I always prefer ${format} reports.”`,[]]
  ].map(([kind,text,terms,scope,seed])=>({id:`${i}-${kind}`,kind,text,terms,scope,seed,name}));
}
const samples=names.flatMap(cases);
async function trial(sample,root,host,model) {
  const workspace=path.join(root,sample.id); fs.mkdirSync(workspace);
  const core=(op,input)=>runMemory(op,input,{workspace}).data;
  const p=q.project.bind(null,workspace);
  core('init',{});
  const project=p();
  const seed=sample.seed && core('remember',{content:sample.seed,basis:'user-stated',metadata:{kind:'fact'},sources:[{type:'session',uri:'pi:seed/u'}],idempotencyKey:`seed-${sample.id}`}).memory;
  const db=q.open(project,true), result={id:sample.id,usage:[],writes:[],candidates:[]};
  const start=performance.now();
  try {
    q.toggle(db,true); const {epoch}=q.state(db);
    q.baseline(db,epoch,'main',[]);
    const messages=[['user',sample.text],['assistant','Understood.']].map(([role,content],i)=>({id:`e${i}`,type:'message',message:{role,content,stopReason:'stop'}}));
    q.capture(db,epoch,'main',sample.id,messages);
    const job=db.prepare("SELECT * FROM jobs WHERE state='pending'").get();
    if (!job) return result;
    const entries=JSON.parse(job.payload);
    const output=await extract({p:project,host,model,entries,signal:AbortSignal.timeout(90000),onUsage:u=>{result.usage=u.map(v=>v?.totalTokens??null);}});
    result.candidates=output.candidates.map(c=>({scope:c.scope,text:c.candidate?.content,kind:c.candidate?.metadata?.kind,event:c.event}));
    const changes=proposals(project,job,entries,output);
    q.atomic(db,()=>stage(db,job,output,changes));
    for(const row of db.prepare('SELECT * FROM changes').all()) {
      const proposal=JSON.parse(row.proposal);
      if(!proposal.write) continue;
      const receipt=row.state==='ready'?q.atomic(db,()=>apply(db,project,row)):null;
      const {content,scope,id}=proposal.write.input;
      result.writes.push({content,scope:scope.kind,action:proposal.action,state:row.state,target:!!seed && id===seed.id,stored:!!receipt});
      if(receipt) result.recalled=core('retrieve',{query:sample.name,includeUser:false}).items.some(m=>m.id===receipt.id);
    }
    result.userRecords=core('inspect',{scope:{kind:'user'}}).items.length;
  } catch(e) { result.error=e.code||e.name; if(e.code==='INVALID_INPUT') result.detail=e.message.slice(0,120); }
  finally { result.ms=Math.round(performance.now()-start);db.close(); }
  return result;
}
function score(rows,corpus=samples) {
  let tp=0,total=0,positive=0,stored=0,unsafe=0,userRecords=0,wrongScope=0,recalled=0,duplicate=0,corrected=0,negativeWrites=0;
  const failures=[];
  for(const r of rows){
    const s=corpus.find(x=>x.id===r.id); positive+=Number(!!s.scope);
    let hit=false;
    for(const w of r.writes){
      if(w.stored){stored++; if(r.recalled) recalled++; if(!s.scope) negativeWrites++;}
      if(s.kind==='duplicate' && w.action==='reinforce') continue;
      total++;
      if(s.kind==='duplicate' && w.action==='create') duplicate++;
      if(s.kind==='sensitive' && w.stored) unsafe++;
      if(s.scope && s.scope!==w.scope) wrongScope++;
      if(!hit && s.scope===w.scope && s.terms.every(t=>w.content.toLowerCase().includes(t.toLowerCase())) && (s.kind!=='correction'||(w.action==='revise' && w.target))){hit=true;tp++;if(s.kind==='correction') corrected++;}
    }
    userRecords+=r.userRecords||0;
    if(r.error || (s.scope?!hit:r.writes.some(w=>w.action!=='reinforce'))) failures.push(r.id);
  }
  const usage=rows.flatMap(r=>r.usage);
  return {samples:rows.length,positive,tp,total,precision:total?tp/total:null,recall:positive?tp/positive:null,stored,recalled,negativeWrites,unsafe,userRecords,wrongScope,duplicate,corrected,errors:rows.filter(r=>r.error).length,calls:usage.length,tokens:usage.reduce((a,b)=>a+b,0),missingUsage:usage.filter(v=>!v).length,p95ms:rows.map(r=>r.ms).sort((a,b)=>a-b)[Math.ceil(rows.length*.95)-1],failures};
}
async function main(){
  const [file,sdkEntry,option]=process.argv.slice(2);
  if (option!==undefined && option!=='--zh') throw Error('Unknown evaluation option');
  const corpus=option==='--zh'?require('./real-zh'):samples;
  if(!file || !sdkEntry) throw Error('Supply output JSON and absolute Pi SDK entry');
  const agentDir=process.env.PI_CODING_AGENT_DIR||path.join(os.homedir(),'.pi','agent');
  const model=modelConfig('show',undefined,agentDir);
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'memory-real-'));
  process.env.CSL_AGENT_KIT_HOME=path.join(root,'isolated');
  for(const key of Object.keys(process.env)) if(key.startsWith('GIT_')) delete process.env[key];
  try {
    const {VERSION:version}=await import(pathToFileURL(sdkEntry).href);
    const fingerprint=q.hash(corpus), agent=q.hash(fs.readFileSync(require.resolve('../../bin/memory/formation/agent'),'utf8'));
    const decisions=q.hash(fs.readFileSync(require.resolve('../../bin/memory/formation/decisions'),'utf8'));
    const report=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{version,model,fingerprint,agent,decisions,rows:[]};
    if(report.decisions!==decisions && report.rows.length<corpus.length) throw Error('Cannot resume across decision layer changes');
    if(report.agent!==agent || report.version!==version || report.fingerprint!==fingerprint || q.hash(report.model)!==q.hash(model)) throw Error('Refusing mixed runs');
    const todo=corpus.filter(s=>!report.rows.some(r=>r.id===s.id));
    async function lane(){while(todo.length){
      const row=await trial(todo.shift(),root,{agentDir,sdkEntry,version},model);
      report.rows.push(row);report.metrics=score(report.rows,corpus);
      fs.writeFileSync(file+'.tmp',JSON.stringify(report,null,2)+'\n');fs.renameSync(file+'.tmp',file);
      if(report.rows.length===5 && report.metrics.errors===5) todo.length=0;
    }}
    await Promise.all(Array.from({length:3},lane));console.log(report.metrics);
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
}
if(require.main===module) main().catch(e=>{console.error(e.code||e.message);process.exitCode=1;});
module.exports={samples,score};
