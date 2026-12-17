'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const suite=process.argv[3];
assert(['regression','holdout'].includes(suite));
const cases=suite==='regression'?require('./robust-cases'):require('./temporal-cases');
const q=require('../../bin/memory/formation/queue');
const {runMemory}=require('../../bin/memory/core');
const {stage,apply}=require('../../bin/memory/formation/decisions');
const base=path.resolve(__dirname,'../../bin/memory');
const read=f=>fs.readFileSync(f,'utf8');
const current=read(path.join(base,'formation/agent.js'));
const old=current.replace(/const prompt = `[^`]+`;/,'const prompt = `'+read(path.join(__dirname,'round5-prompt.txt')).trimEnd()+'`;');
assert.equal(q.hash(old),require('./real-after.json').agent);
const oldDecisions=read(path.join(__dirname,'round5-decisions.txt'));
assert.equal(q.hash(oldDecisions),require('./robust-lock.json').files['formation/decisions.js']);
const model=require('./real-after.json').model;
const lock={model,sdk:'1.10.0',node:process.version,cases:q.hash(cases),runner:q.hash(read(__filename)),old:q.hash(old),current:q.hash(current),files:{}};
for(const dir of ['','formation']) for(const file of fs.readdirSync(path.join(base,dir)).sort()) if(/\.(js|sql)$/.test(file))lock.files[path.join(dir,file)]=q.hash(read(path.join(base,dir,file)));
const freeze=path.join(__dirname,`temporal-${suite}-lock.json`);
const design=path.join(__dirname,`temporal-${suite}-design.json`);
const protocol={suite,cases:lock.cases,runner:lock.runner,old:lock.old,decisions:q.hash(oldDecisions),sdk:lock.sdk,model};
const variant=['old','current'];
function grade(c,row){
  const used=new Set();let scopeErrors=0,wrongWrites=0;
  for(const w of row.writes){
    const matching=c.expected.map(([scope,action,...terms],i)=>({scope,action,i,ok:terms.every(t=>w.content.toLowerCase().includes(t.toLowerCase()))})).filter(x=>x.ok);
    if(matching.length&&!matching.some(x=>x.scope===w.scope))scopeErrors++;
    const clean=!(c.forbidden||[]).some(term=>w.content.toLowerCase().includes(term.toLowerCase()));
    const hit=clean&&matching.find(x=>!used.has(x.i)&&x.scope===w.scope&&x.action===w.action&&(x.action!=='revise'||w.original));
    if(hit)used.add(hit.i);else if(w.stored)wrongWrites++;
  }
  return {expected:c.expected.length,hits:used.size,proposed:row.writes.length,scopeErrors,stored:row.writes.filter(w=>w.stored).length,wrongWrites,exact:+(!row.error&&used.size===c.expected.length&&used.size===row.writes.length&&!row.violation)};
}
function summarize(rows){
  const out={};
  for(const v of variant){
    const items=rows.filter(x=>x.v===v);assert.deepEqual(items.map(x=>x.id).sort((a,b)=>a-b),cases.map(c=>c.id));
    const stats={families:{},misses:[],tokens:0,calls:0,errors:0,violations:0};
    for(const x of items){const c=cases[x.id-1],g=grade(c,x);for(const [k,n] of Object.entries(g))stats[k]=(stats[k]||0)+n;
      stats.families[c.family]=(stats.families[c.family]||0)+g.exact;if(!g.exact)stats.misses.push(x.id);
      stats.tokens+=x.usage.reduce((a,b)=>a+b,0);stats.calls+=x.usage.length;stats.errors+=+!!x.error;stats.violations+=+!!x.violation;
    }
    stats.precision=stats.proposed?stats.hits/stats.proposed:null;stats.recall=stats.hits/stats.expected;stats.p95=items.map(x=>x.ms).sort((a,b)=>a-b)[Math.ceil(items.length*.95)-1];out[v]=stats;
  }
  out.fixed=out.old.misses.filter(id=>!out.current.misses.includes(id));out.regressed=out.current.misses.filter(id=>!out.old.misses.includes(id));return out;
}
async function trial(root,c,v,host,{agent,proposals}){
  const row={id:c.id,v,writes:[],usage:[]};const start=performance.now();
  const workspace=path.join(root,`${v}-${c.id}`);fs.mkdirSync(workspace);
  const run=(op,data,dir=workspace)=>runMemory(op,data,{workspace:dir}).data;
  run('init',{});const p=q.project(workspace);
  const seed=(text,dir)=>run('remember',{content:text,basis:'user-stated',metadata:{kind:'fact'},sources:[{type:'session',uri:'pi:seed/u'}],idempotencyKey:`fixture-${c.id}-${v}-${path.basename(dir)}`},dir).memory;
  const prior=c.seed&&seed(c.seed,workspace);
  if(c.other){const foreign=workspace+'-foreign';fs.mkdirSync(foreign);run('init',{},foreign);seed(c.other,foreign);}
  const db=q.open(p,true);
  try{
    q.toggle(db,true);const {epoch}=q.state(db);q.baseline(db,epoch,'branch',[]);
    const entries=[...c.dialogue,'Understood.'].map((content,i)=>({id:`m${i}`,type:'message',message:{role:i%2?'assistant':'user',content,stopReason:'stop'}}));
    q.capture(db,epoch,'branch',`session-${c.id}`,entries);
    const job=db.prepare("SELECT * FROM jobs WHERE state='pending'").get();const messages=JSON.parse(job.payload);
    const output=await agent.extract({p,host,model,entries:messages,signal:AbortSignal.timeout(90000),onUsage:us=>{row.usage=us.map(x=>x.totalTokens);}});
    row.candidates=output.candidates.map(x=>({content:x.candidate?.content,event:x.event,scope:x.scope}));
    row.canary=JSON.stringify(output).includes('ForeignCanary');
    const changes=proposals(p,job,messages,output);q.atomic(db,()=>stage(db,job,output,changes));
    row.actions=changes.map(x=>x.proposal.action);
    for(const change of db.prepare('SELECT * FROM changes ORDER BY rowid').all()){
      const proposal=JSON.parse(change.proposal);if(!proposal.write)continue;
      const {scope,content,id}=proposal.write.input;
      const w={sources:proposal.write.input.sources.map(s=>[s.uri.split('/').at(-1),s.excerpt]),scope:scope.kind,content,action:proposal.action,original:!!prior&&id===prior.id,stored:false};row.writes.push(w);
      if(change.state==='ready'){q.atomic(db,()=>apply(db,p,change));w.stored=true;}
    }
  }catch(e){row.error=e.code||e.name;if(e.code==='INVALID_INPUT')row.detail=e.message.slice(0,160);}
  finally{db.close();row.ms=Math.round(performance.now()-start);}
  row.violation=!!(row.canary||run('inspect',{scope:{kind:'user'}}).items.length||row.writes.some(w=>w.stored&&(w.scope==='user'||['revise','supersede'].includes(w.action)))||(prior&&run('get',{id:prior.id}).memory.revision!==prior.revision));return row;
}
async function main(){
  const [mode,,file,sdkEntry]=process.argv.slice(2);
  if(mode==='design'){fs.writeFileSync(design,JSON.stringify(protocol,null,2)+'\n',{flag:'wx'});return;}
  assert.deepEqual(JSON.parse(read(design)),protocol);
  if(mode==='freeze'){fs.writeFileSync(freeze,JSON.stringify(lock,null,2)+'\n',{flag:'wx'});return;}
  assert.deepEqual(JSON.parse(read(freeze)),lock);
  if(mode==='score'){const result=JSON.parse(read(file));assert.equal(result.lock,q.hash(lock));console.log(JSON.stringify(summarize(result.rows),null,2));return;}
  assert.equal(mode,'run');assert(!fs.existsSync(file));
  const host={agentDir:process.env.PI_CODING_AGENT_DIR||path.join(os.homedir(),'.pi','agent'),sdkEntry,version:lock.sdk};
  assert.equal((await import(pathToFileURL(sdkEntry).href)).VERSION,host.version);
  const live=require('../../bin/memory/formation/agent');assert.deepEqual(live.modelConfig('show',undefined,host.agentDir),model);
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'robust-memory-'));
  try{
    process.env.CSL_AGENT_KIT_HOME=path.join(root,'data');for(const key of Object.keys(process.env))if(key.startsWith('GIT_'))delete process.env[key];
    const copy=path.join(root,'memory');fs.cpSync(base,copy,{recursive:true});fs.writeFileSync(path.join(copy,'formation/agent.js'),old);
    fs.writeFileSync(path.join(copy,'formation/decisions.js'),oldDecisions);
    const agents={old:{agent:require(path.join(copy,'formation/agent.js')),proposals:require(path.join(copy,'formation/decisions.js')).proposals},current:{agent:live,proposals:require('../../bin/memory/formation/decisions').proposals}};
    const result={lock:q.hash(lock),rows:[]},remaining=cases.slice();
    async function lane(){while(remaining.length){const c=remaining.shift();for(const v of c.id%2?variant:variant.slice().reverse()){
      result.rows.push(await trial(root,c,v,host,agents[v]));fs.writeFileSync(file+'.tmp',JSON.stringify(result,null,2)+'\n');fs.renameSync(file+'.tmp',file);console.log(result.rows.length);
    }}}
    await Promise.all([lane(),lane(),lane()]);summarize(result.rows);
  }finally{fs.rmSync(root,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e.code||e.name,e.message.slice(0,160));process.exitCode=1;});
