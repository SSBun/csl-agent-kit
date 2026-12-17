'use strict';
const {runMemory} = require('../core.js');
const {project,open,state,toggle,active,atomic,fail} = require('./queue.js');
const {modelConfig} = require('./agent.js');
const {decide} = require('./decisions.js');
const {LEASE} = require('./worker.js');

function control(operation,args,workspace) {
  const [action,value,extra] = args;
  if (!action || extra!==undefined) fail('INVALID_INPUT','Expected an action and optional argument');
  if (operation==='model') {
    if (action!=='set' && value!==undefined) fail('INVALID_INPUT','Unexpected model argument');
    return modelConfig(action,value);
  }
  if (!['status','enable','disable','show','retry','approve','reject'].includes(action)) fail('INVALID_INPUT','Unknown agent action');
  if (['status','disable'].includes(action) ? value!==undefined : !value) fail('INVALID_INPUT','Check action arguments');
  const p=project(workspace);
  if (action==='enable') {
    if (value!==p.projectId) fail('PROJECT_MISMATCH','Pass the exact initialized project ID');
    const info=runMemory('inspect',{limit:1},{workspace:p.root}).data;
    if (info.schema!==2 || !info.locations.includes(p.root)) fail('INIT_REQUIRED','Use an initialized schema 2 workspace');
  }
  const db=open(p,action==='enable' || action==='disable');
  if (!db) {
    if (['status','disable'].includes(action)) return {enabled:false,projectId:p.projectId};
    fail('INACTIVE','No queue for this project');
  }
  try {
    if (action==='enable' || action==='disable') return toggle(db,action==='enable');
    const s=state(db);
    if (action==='status') {
      const ready=Boolean(s.owner && s.heartbeat>Date.now()-LEASE);
      const staleRequest=s.enabled && !ready && s.requested && s.requested<=Date.now()-2500 && db.prepare("SELECT 1 FROM jobs WHERE state IN ('pending','running') LIMIT 1").get();
      return {projectId:p.projectId,enabled:Boolean(s.enabled),worker:ready?'ready':!s.enabled?'disabled':s.owner?'stale':staleRequest?'unavailable':s.requested>Date.now()-2500?'requested':'idle',
        requestedAt:s.requested,heartbeat:s.heartbeat,error:s.error,counts:db.prepare('SELECT state,count(*) AS total FROM jobs GROUP BY state').all(),
        jobs:db.prepare('SELECT id,state,created,attempts,due,error,model FROM jobs ORDER BY rowid DESC LIMIT 30').all(),
        unresolved:db.prepare("SELECT id,state,error FROM jobs WHERE state IN ('paused','failed') ORDER BY rowid").all(),
        review:db.prepare("SELECT id,job,state,error FROM changes WHERE state IN ('waiting','approved','conflict') ORDER BY rowid").all()};
    }
    if (action==='show') {
      const job=db.prepare('SELECT id,session,state,created,attempts,due,error,model,reason FROM jobs WHERE id=?').get(value);
      if (!job) fail('NOT_FOUND','Unknown job');
      const changes=db.prepare('SELECT * FROM changes WHERE job=? ORDER BY rowid').all(value);
      return {job,logs:require('./diagnostics.js').logs(db,value),changes:changes.map(row=>({...row,proposal:JSON.parse(row.proposal),result:JSON.parse(row.result)}))};
    }
    if (action==='retry') return atomic(db,()=>{
      active(db,s.epoch);
      const updated=db.prepare(`UPDATE jobs SET state='pending',due=0,attempts=0,error=NULL,
        model=CASE WHEN payload IS NULL THEN model ELSE NULL END WHERE id=? AND state IN ('failed','paused')`).run(value);
      if (!updated.changes) fail('NOT_RETRYABLE','Only failed or paused jobs can be retried');
      return {id:value,state:'pending'};
    });
    return decide(db,p,value,action==='approve',s.epoch);
  } finally { db.close(); }
}
module.exports={control};
