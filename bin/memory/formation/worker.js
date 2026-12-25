'use strict';
const {randomUUID} = require('node:crypto');
const {setTimeout: delay} = require('node:timers/promises');
const {atomic,state,active,fail,hash,project,open} = require('./queue.js');
const {extract,modelConfig} = require('./agent.js');
const {checkWorkspace,proposals,stage,apply} = require('./decisions.js');
const recheck = require('./recheck');

const {traceAttempt,recordRecovery} = require('./diagnostics.js');
const LEASE = 30000;
function claim(db,epoch,owner) {
  return atomic(db,()=>{
    active(db,epoch);
    const service = state(db);
    if (service.owner && service.heartbeat>Date.now()-LEASE) return false;
    db.prepare('UPDATE service SET owner=?,heartbeat=?,error=NULL').run(owner,Date.now());
    recordRecovery(db);
    db.exec("UPDATE jobs SET state=CASE WHEN attempts>=3 THEN 'failed' ELSE 'pending' END,error='INTERRUPTED' WHERE state='running'");
    return true;
  });
}
function owned(db,epoch,owner,fn) {
  return atomic(db,()=>{
    active(db,epoch);
    if (state(db).owner!==owner) fail('LEASE_LOST','Worker replaced');
    return fn();
  });
}
function code(e) { return /^[A-Z][A-Z_0-9]{1,64}$/.test(e?.code) ? e.code : 'FORMATION_FAILED'; }
async function processOne({db,p,epoch,owner,host,signal,extractor=extract,reviewer=extract}) {
  const lock = fn=>owned(db,epoch,owner,fn);
  const job = lock(()=>{
    const next = db.prepare("SELECT * FROM jobs WHERE state='pending' ORDER BY created,rowid LIMIT 1").get();
    if (!next || next.due>Date.now()) return null;
    db.prepare("UPDATE jobs SET state='running',attempts=attempts+1 WHERE id=?").run(next.id);
    return next;
  });
  if (!job) return false;
  const trace = traceAttempt(job);
  function saveTrace(outcome,error,message) {
    try {
      atomic(db,()=>{
        const service=state(db);
        if (service.enabled && service.epoch===epoch && service.owner===owner) {
          trace.save(db,outcome,error,message);
        } else if (service.epoch!==epoch && db.prepare("SELECT 1 FROM jobs WHERE id=? AND state='paused' AND attempts=? AND error='STOPPED'").get(job.id,job.attempts+1)) {
          // Disabling revokes the lease. Keep only phase metadata for this
          // paused attempt, without changing the job or restarting formation.
          trace.clear();
          trace.save(db,'interrupted','STOPPED');
        }
      });
    } catch { /* Diagnostics are best effort and cannot change disposition. */ }
  }
  trace.mark('workspace');
  try {
    checkWorkspace(p);
    if (job.payload!==null) {
      trace.mark('payload');
      const entries = JSON.parse(job.payload);
      if (hash([job.session,entries])!==job.id) fail('EVENT_CHANGED','Payload digest failed');
      trace.mark('model',{entries:entries.length});
      const model = modelConfig('show',undefined,host.agentDir);
      const name = `${model.provider}/${model.id}`;
      if (job.model && job.model!==name) fail('MODEL_CHANGED','Retry explicitly after a model change');
      lock(()=>db.prepare('UPDATE jobs SET model=? WHERE id=?').run(name,job.id));
      job.model=name;
      const deadline = AbortSignal.any([signal,AbortSignal.timeout(300000)]);
      const {output,changes,parts} = await new Promise((resolve,reject)=>{
        const timeout=()=>reject(Object.assign(Error('Extraction stopped'),{code:'EXTRACTION_STOPPED'}));
        deadline.addEventListener('abort',timeout,{once:true});
        const config = {p,host,model,signal:deadline,onPhase:trace.mark};
        Promise.resolve().then(async ()=>{
          const split=Symbol('split');
          const draft = await extractor({...config,entries,onSplit:parts=>({[split]:parts})});
          if (draft?.[split]) return {parts:draft[split]};
          deadline.throwIfAborted();
          trace.mark('candidates',{count:Array.isArray(draft?.candidates)?draft.candidates.length:null});
          const initial = proposals(p,job,entries,draft,trace);
          trace.clear();
          trace.mark('retrieve');
          const reviews = await recheck.retrieve(p,draft,initial,deadline);
          deadline.throwIfAborted();
          for (const {index,search,fallback,matches} of reviews) {
            trace.mark('retrieved',{index,search,fallback,count:matches.length});
          }
          if (!reviews.length) return {output:draft,changes:initial};
          trace.mark('recheck',{count:reviews.length});
          deadline.throwIfAborted();
          lock(()=>checkWorkspace(p));
          for (const review of reviews) {
            const item=draft.candidates[review.index];
            const source=entries.find(e=>e.id===item.entry);
            const start=source.text.indexOf(item.quote);
            review.evidence={role:source.role,partial:!!source.partial,
              context:source.text.slice(Math.max(0,start-256),start+item.quote.length+256)};
          }
          const response = await reviewer({...config,reviews});
          deadline.throwIfAborted();
          const {output,skipped} = recheck.reconcile(draft,reviews,response);
          const changes = proposals(p,job,entries,output,trace).map((change,index)=>{
            if (skipped.has(index)) return recheck.skipChange(change);
            if (output.candidates[index]===draft.candidates[index] && change.id!==initial[index].id) {
              fail('REVISION_CONFLICT','Proposal changed during memory review');
            }
            return recheck.reviewedChange(change,response.decisions.find(d=>d.index===index));
          });
          return {output,changes};
        }).then(resolve,reject).finally(()=>deadline.removeEventListener('abort',timeout));
      });
      deadline.throwIfAborted();
      if (parts) {
        // Atomically hand off the complete payload. Each window gets independent
        // retry, timeout and receipt handling, including after a worker restart.
        lock(()=>{
          checkWorkspace(p);
          if (parts.length<2) fail('CONTEXT_BUDGET','Unable to divide input');
          const insert=db.prepare("INSERT INTO jobs(id,session,payload,state,created,model) VALUES(?,?,?,'pending',?,?)");
          for (const part of parts) insert.run(hash([job.session,part]),job.session,JSON.stringify(part),job.created,name);
          db.prepare("UPDATE jobs SET state='completed',payload=NULL,reason=? WHERE id=?").run(`Split into ${parts.length} context windows`,job.id);
        });
        saveTrace('completed');
        return true;
      }
      lock(()=>{
        checkWorkspace(p);
        trace.clear();
        trace.mark('stage',{states:changes.map(change=>change.state)});
        // Only new batches pass here. Existing staged jobs retain their original
        // proposal IDs for approval and idempotent receipt recovery.
        if (changes.some(c=>c.proposal.write && c.proposal.review?.version!==1)) {
          fail('INVALID_RESPONSE','Unreviewed memory write');
        }
        stage(db,job,output,changes);
      });
    } else trace.mark('resume_staged');
    trace.mark('apply');
    const pending = new Map();
    for (const row of db.prepare("SELECT * FROM changes WHERE job=? AND state='ready' ORDER BY rowid").all(job.id)) {
      signal.throwIfAborted();
      lock(()=>apply(db,p,row,scope=>pending.set(scope.kind,scope)));
    }
    // A batch can affect both this project and the user's preference index.
    for (const scope of pending.values()) {
      signal.throwIfAborted();
      trace.mark('index',{scope:scope.kind});
      await require('./sync-index.js').syncIndex(p.root,scope);
    }
    lock(()=>db.prepare("UPDATE jobs SET state='completed',error=NULL WHERE id=?").run(job.id));
  } catch (e) {
    if (signal.aborted || state(db).epoch!==epoch) {
      saveTrace('interrupted','INTERRUPTED');
      throw e;
    }
    const retry = job.attempts < 2 && !['CONTEXT_BUDGET','REVISION_CONFLICT','PROJECT_MISMATCH','MODEL_CHANGED','EVIDENCE_MISMATCH'].includes(e.code);
    lock(()=>{
      db.prepare('UPDATE jobs SET state=?,error=?,due=? WHERE id=?').run(retry?'pending':'failed',code(e),Date.now()+1000*4**job.attempts,job.id);
    });
    saveTrace(retry?'retry':'failed',code(e),e.message);
    return true;
  }
  saveTrace('completed');
  return true;
}
async function run(p,host,epoch) {
  const db = open(p);
  if (!db) return;
  const owner = randomUUID();
  if (!claim(db,epoch,owner)) { db.close(); return; }
  const stop = new AbortController();
  const cancel = ()=>stop.abort();
  process.once('SIGTERM',cancel);
  process.once('SIGINT',cancel);
  const pulse = setInterval(()=>{
    try {
      if (!db.prepare('UPDATE service SET heartbeat=? WHERE owner=? AND enabled=1 AND epoch=?').run(Date.now(),owner,epoch).changes) cancel();
    } catch { cancel(); }
  },1000);
  try {
    let last = Date.now();
    while (!stop.signal.aborted) {
      if (await processOne({db,p,host,epoch,owner,signal:stop.signal})) { last=Date.now(); continue; }
      if (Date.now()-last>15000 && owned(db,epoch,owner,()=>{
        if (db.prepare("SELECT 1 FROM jobs WHERE state='pending'").get()) return false;
        db.exec('UPDATE service SET owner=NULL,heartbeat=NULL');
        return true;
      })) break;
      await delay(250);
    }
  } finally {
    clearInterval(pulse);
    process.off('SIGTERM',cancel); process.off('SIGINT',cancel);
    atomic(db,()=>{
      if (state(db).owner!==owner) return;
      db.exec("UPDATE jobs SET state='pending',error='INTERRUPTED' WHERE state='running'; UPDATE service SET owner=NULL,heartbeat=NULL");
    });
    db.close();
  }
}
if (require.main===module) {
  const [root,epoch,host] = process.argv.slice(2);
  const p=project(root);
  run(p,JSON.parse(host),epoch).catch(e=>{
    const db=open(p);
    db?.prepare('UPDATE service SET error=? WHERE epoch=? AND owner IS NULL').run(code(e),epoch);
    db?.close(); process.exitCode=1;
  });
}
module.exports = {claim,processOne,run,LEASE};
