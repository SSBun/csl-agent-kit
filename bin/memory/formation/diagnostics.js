'use strict';
const {sensitive} = require('../knowledge.js');

// Only worker-defined labels and bounded excerpts belong here. Never serialize
// exceptions, prompts, raw model responses or tool results.
function excerpt(text, quote) {
  if (typeof text !== 'string') return null;
  if (sensitive(text) || /(?:token|authorization|cookie|credential|password|secret|key)["']?\s*[:=]|\b[\w-]{40,}\b/i.test(text)) return '[redacted]';
  const at = typeof quote === 'string' ? text.indexOf(quote.slice(0,32)) : -1;
  const start = Math.max(0,at-64);
  return (start?'…':'') + text.slice(start,start+384).replace(/[\x00-\x1f\x7f-\x9f]/g,' ') + (text.length>start+384?'…':'');
}
function traceAttempt(job) {
  const started = Date.now();
  const events = [];
  let context;
  function mark(stage, details={}) {
    events.push({stage,ms:Date.now()-started,...details});
  }
  function candidate(index,item,ref,entry,rule) {
    if (context?.index !== index) mark('validate',{index});
    context = {index,item,ref,entry,rule};
  }
  function failure() {
    if (!context) return undefined;
    const {index,item,ref,entry,rule} = context;
    if (item?.assessment?.sensitive || sensitive(item) || sensitive(entry?.text)) return {index,rule,redacted:true};
    return {index,rule,content:excerpt(item?.candidate?.content),summary:excerpt(item?.candidate?.metadata?.summary),
      scope:excerpt(item?.scope),entry:excerpt(ref?.entry),role:entry?.role,quote:excerpt(ref?.quote),source:excerpt(entry?.text,ref?.quote)};
  }
  function save(db,outcome,error,message) {
    const detail = ['Unbound fact','Unbound entity type','Unbound date','Missing visible evidence',
        'Invalid supporting evidence','Expected structured JSON','Invalid or sensitive result',
        'Missing or excessive evidence','No complete response','Memory read failed','Extraction stopped',
        'Preference requires user evidence','Preferences require approval','Invalid graph candidate',
        'Invalid predicate','Unknown event','Expected at most nine additional citations'].includes(message) ? message : undefined;
    append(db,job.id,{detail,started,attempt:job.attempts+1,model:job.model,outcome,error,events,
      elapsedMs:Date.now()-started,candidate:error ? failure() : undefined});
  }
  return {mark,candidate,clear:()=>{context=undefined;},save};
}
function append(db,id,record) {
  db.exec('CREATE TABLE IF NOT EXISTS formation_logs(id INTEGER PRIMARY KEY, job TEXT NOT NULL, record TEXT NOT NULL)');
  db.prepare('INSERT INTO formation_logs(job,record) VALUES(?,?)').run(id,JSON.stringify(record));
  db.exec('DELETE FROM formation_logs WHERE id <= (SELECT id FROM formation_logs ORDER BY id DESC LIMIT 1 OFFSET 200)');
}
// A stale lease has no live trace. Do not infer the start time or last phase.
function recordRecovery(db) {
  try {
    for (const job of db.prepare("SELECT id,attempts,model FROM jobs WHERE state='running'").all()) {
      append(db,job.id,{recoveredAt:Date.now(),attempt:job.attempts,model:job.model,
        outcome:'interrupted',error:'INTERRUPTED',events:[],lastPhase:'unknown'});
    }
  } catch { /* Recovery takes precedence over diagnostics. */ }
}
function logs(db,id) {
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='formation_logs'").get()) return [];
  return db.prepare('SELECT record FROM formation_logs WHERE job=? ORDER BY id').all(id).map(({record})=>{
    try { return JSON.parse(record); } catch { return {error:'INVALID_LOG'}; }
  });
}
module.exports={traceAttempt,logs,recordRecovery};
