'use strict';
const path = require('node:path');
const fs = require('node:fs');
const {spawn} = require('node:child_process');
const {project,home,open,state,hash,baseline,capture} = require('./queue.js');
const {LEASE} = require('./worker.js');

function wake(db,p,host) {
  const s = state(db);
  if (!s.enabled || (s.owner && s.heartbeat>Date.now()-LEASE) || s.requested>Date.now()-2500) return;
  if (!db.prepare("SELECT 1 FROM jobs WHERE state IN ('pending','running') LIMIT 1").get()) return;
  db.prepare('UPDATE service SET requested=?,error=NULL WHERE epoch=?').run(Date.now(),s.epoch);
  const env = {...process.env, PI_CODING_AGENT_DIR:host.agentDir};
  for (const k of Object.keys(env)) if (k.startsWith('GIT_') || k.startsWith('PI_SESSION_')) delete env[k];
  const child = spawn(process.execPath,[path.join(__dirname,'worker.js'),p.root,s.epoch,JSON.stringify(host)],
    {detached:true,stdio:'ignore',cwd:p.root,windowsHide:true,env});
  child.once('error',()=>{
    try {
      const queue = open(p);
      queue?.prepare("UPDATE service SET error='SPAWN_FAILED' WHERE epoch=?").run(s.epoch);
      queue?.close();
    } catch { /* The next status check also detects a missing worker. */ }
  });
  child.unref();
}
function bind(pi,host,start=wake,onStatus) {
  let current;
  function status(ctx,message) {
    if (ctx.hasUI) {
      const label = message ? `🧠 ${message}` : undefined;
      onStatus?.(label);
      ctx.ui.setStatus('csl-memory',label);
    }
  }
  function warn(ctx,error) {
    const message=`Memory: ${error.code || 'QUEUE_ERROR'} (${error.message})`;
    if (ctx.hasUI) ctx.ui.notify(message,'warning');
    else console.error(message);
  }
  function close() {
    if (!current) return;
    clearInterval(current.timer);
    current.db.close();
    status(current.ctx,undefined);
    current=undefined;
  }
  function poll() {
    if (!current) return;
    const {db,p,ctx,epoch} = current;
    try {
      const s=state(db);
      if (!s.enabled || s.epoch!==epoch) { close(); return; }
      start(db,p,host);
      const pending=db.prepare("SELECT count(*) AS n FROM jobs WHERE state IN ('pending','running')").get().n;
      // The Memory panel offers Retry saving for approved writes that failed or were interrupted.
      const failed=db.prepare("SELECT count(*) AS n FROM changes WHERE state='approved'").get().n;
      status(ctx,current.error || s.error ? 'Mem ⚠' : require('../panel-status').memoryLabel(pending,0,failed));
    } catch { status(ctx,'Mem ⚠'); }
  }
  function begin(ctx,tree=false) {
    close();
    if (process.env.CSL_MEMORY_ENABLED==='0') return;
    if (!tree && host.defaults) {
      try {
        const setup=require('./defaults').prepare(ctx.cwd);
        if (setup?.activated) {
          const notice='Memory is on. Future visible exchanges and relevant project memories may go to your configured model provider. Disable in /csl-settings → Memory or set CSL_MEMORY_ENABLED=0.';
          if (ctx.hasUI) ctx.ui.notify(notice,'warning'); else console.error(notice);
        }
      } catch(e) { warn(ctx,e); }
    }
    if (!fs.existsSync(home())) return;
    let db;
    try {
      const p=project(ctx.cwd);
      db=open(p);
      if (!db) return;
      const {enabled,epoch}=state(db);
      if (!enabled) { db.close(); return; }
      const session=ctx.sessionManager.getSessionId();
      const branch=ctx.sessionManager.getBranch();
      const prefix=hash([epoch,session])+':';
      const known=db.prepare('SELECT stream,leaf FROM cursors WHERE stream LIKE ?').all(prefix+'%');
      const ids = new Map(branch.map((entry,i)=>[entry.id,i]));
      const previous=known.filter(row=>!row.leaf || ids.has(row.leaf))
        .sort((a,b)=>(ids.get(b.leaf)??-1)-(ids.get(a.leaf)??-1))[0];
      if (!tree && known.length && !previous) throw Object.assign(Error('No matching cursor on this branch'),{code:'CURSOR_INVALID'});
      const stream=(!tree && previous?.stream) || prefix+require('node:crypto').randomUUID();
      baseline(db,epoch,stream,branch);
      current={ctx,p,db,epoch,session,stream,timer:setInterval(poll,3000)};
      current.timer.unref();
      poll();
    } catch(e) {
      db?.close();
      if (e.code!=='PROJECT_NOT_INITIALIZED') warn(ctx,e);
    }
  }
  pi.on('session_start',(_event,ctx)=>begin(ctx));
  pi.on('session_tree',(_event,ctx)=>begin(ctx,true));
  pi.on('session_shutdown',close);
  pi.on('agent_settled',(event,ctx)=>{
    if (!current || ctx.sessionManager.getSessionId()!==current.session) return;
    const {db,epoch,stream,session}=current;
    try {
      const branch=ctx.sessionManager.getBranch();
      const last=branch.findLast(e=>e.type==='message' && e.message.role==='assistant');
      if (event.aborted || last?.message.stopReason!=='stop') {
        // Do not include an aborted turn when the next normal turn completes.
        if (!current.error) capture(db,epoch,stream,session,branch,true);
        return;
      }
      capture(db,epoch,stream,session,branch);
      current.error=undefined;
      poll();
    } catch(e) { current.error=`Memory not queued: ${e.code || 'QUEUE_ERROR'}`; warn(ctx,e); }
  });
}
module.exports={bind,wake};
