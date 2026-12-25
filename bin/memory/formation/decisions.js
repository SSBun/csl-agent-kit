'use strict';
const {digest} = require('./context');
const {runMemory} = require('../core.js');
const {sensitive} = require('../knowledge.js');
const {project,hash,fail,active,atomic} = require('./queue.js');

function checkWorkspace(p) {
  if (project(p.root).file !== p.file) fail('PROJECT_MISMATCH','Workspace identity changed');
}
function short(value,limit=500) {
  if (typeof value!=='string' || !value.trim() || value.length>limit) fail('INVALID_RESPONSE','Missing or excessive evidence');
  return value;
}
function automatic(proposal) {
  const {operation,input}=proposal.write;
  if (operation!=='remember' || input.metadata?.supersedes || !['create','reinforce'].includes(proposal.action)) return false;
  if (proposal.scope.kind==='project') return true;
  return proposal.scope.kind==='user' && input.metadata?.kind==='preference' &&
    input.basis==='user-stated' && proposal.event==='preference' && !proposal.graph && !proposal.facts;
}
function proposals(p, job, entries, output, trace) {
  checkWorkspace(p);
  if (!Array.isArray(output?.candidates) || output.candidates.length>8 || sensitive(output)) fail('INVALID_RESPONSE','Invalid or sensitive result');
  short(output.reason);
  return output.candidates.map((item,index)=>{
    const entry = entries.find(e=>e.id===item?.entry);
    const check = (rule,ref=item,cited=entry)=>trace?.candidate(index,item,ref,cited,rule);
    check('entry_missing');
    if (!entry) fail('EVIDENCE_MISMATCH','Missing visible evidence');
    check('quote_invalid');
    const quote=short(item.quote,1000);
    if (!entry.text.includes(quote)) {
      check('quote_not_found');
      fail('EVIDENCE_MISMATCH','Missing visible evidence');
    }
    check('scope_invalid');
    if (!['user','project'].includes(item.scope)) fail('EVIDENCE_MISMATCH','Missing visible evidence');
    check('user_source_required');
    if ((item.scope==='user' || item.candidate?.metadata?.kind==='preference') && entry.role!=='user') fail('EVIDENCE_MISMATCH','Preference requires user evidence');
    check('preference_scope');
    if (item.candidate?.metadata?.kind==='preference' && item.scope!=='user') fail('INVALID_RESPONSE','Preferences require user scope');
    check('event');
    if (!['completion','decision','failure','preference','correction'].includes(item.event)) fail('INVALID_RESPONSE','Unknown event');
    const scope = item.scope==='user'?{kind:'user'}:{kind:'project',projectId:p.projectId};
    const source = {type:'session',uri:`pi:${job.session}/${entry.id}`,digest:digest(entry),excerpt:item.quote};
    check('supporting_list');
    const supporting=item.supporting===undefined?[]:item.supporting;
    if (!Array.isArray(supporting) || supporting.length>9) fail('INVALID_RESPONSE','Expected at most nine additional citations');
    const sources=[source];
    for (const ref of supporting) {
      const cited=entries.find(e=>e.id===ref?.entry);
      const rule = !cited ? 'support_entry_missing' : 'support_quote_invalid';
      trace?.candidate(index,item,ref,cited,rule);
      if (!cited) fail('EVIDENCE_MISMATCH','Invalid supporting evidence');
      const evidence=short(ref.quote,1000);
      if (!cited.text.includes(evidence) || (item.scope==='user' && cited.role!=='user')) {
        trace?.candidate(index,item,ref,cited,!cited.text.includes(evidence)?'support_quote_not_found':'support_user_required');
        fail('EVIDENCE_MISMATCH','Invalid supporting evidence');
      }
      const uri=`pi:${job.session}/${cited.id}`;
      if (!sources.some(s=>s.uri===uri && s.excerpt===ref.quote)) sources.push({type:'session',uri,digest:digest(cited),excerpt:ref.quote});
    }
    check('duration');
    if (item.duration!=='durable' || item.assessment?.durable!==true || item.assessment?.transient===true) {
      const proposal={job:job.id,index,scope,source,reason:short(item.reason),action:'skip',disposition:'duration-not-established',related:[]};
      return {id:hash(proposal),state:'skipped',proposal};
    }
    const candidate = {...item.candidate,basis:entry.role==='user'?'user-stated':'observed',sources};
    // The model may emit empty optional lists when no technology applies.
    // Preserve all populated constraints and leave malformed fields to Core.
    const tags = candidate.metadata?.appliesTo;
    if (tags && typeof tags==='object' && !Array.isArray(tags)) {
      const kept = {...tags};
      for (const key of ['technologies','modules','topics','harnesses','scenarios']) {
        if (Array.isArray(kept[key]) && !kept[key].length) delete kept[key];
      }
      candidate.metadata = {...candidate.metadata,appliesTo:kept};
      if (!Object.keys(kept).length) delete candidate.metadata.appliesTo;
    }
    const request = {scope,event:item.event,assessment:item.assessment,candidate,target:item.target};
    check('propose');
    const verdict = runMemory('propose',request,{workspace:p.root}).data;
    check('reason');
    const reason = short(item.reason);
    const proposal = {job:job.id,index,scope,source,reason,action:verdict.action,disposition:verdict.reason,related:verdict.related};
    let state = 'skipped';
    check('baseline');
    if (verdict.write) {
      proposal.write = verdict.write;
      const ref = verdict.related[0];
      if (ref) proposal.before = runMemory('get',{scope,id:ref.id,revision:ref.revision},{workspace:p.root}).data.memory;
      if (proposal.write.operation==='revise' && process.env.CSL_TEMPORAL_FORMATION!=='1') {
        const {before,write} = proposal;
        const links = require('../update-links').retained(scope,before,write.input);
        const changedIdentity = ['kind','subject','key'].some(k=>before.metadata?.[k]!==undefined && before.metadata[k]!==write.input.metadata?.[k]);
        if (!links || changedIdentity) {
          delete proposal.write;
          proposal.action='conflict';
          proposal.disposition=changedIdentity?'knowledge-identity-changed':'explicit-relationship-update-required';
          return {id:hash(proposal),state:'conflict',proposal};
        }
        write.operation='update';
        write.input.relationships=links;
      }
      if (scope.kind==='user') proposal.event=item.event;
      state = !entries.some(e=>e.partial) && automatic(proposal) ? 'ready' : 'waiting';
    } else if (verdict.action==='conflict') state='conflict';
    check('graph');
    if (process.env.CSL_TEMPORAL_FORMATION==='1') state=require('../../experimental/auto-facts').prepare(p,item,proposal,state);
    else if(process.env.CSL_MEMORY_GRAPH!=='0')state=require('../graph').prepare(p,item,proposal,state);
    return {id:hash(proposal),state,proposal};
  });
}

// Commit the exact plan before touching Memory Core. A crash between databases
// reuses this same payload and idempotency key instead of calling the model again.
function stage(db, job, output, changes) {
  const insert = db.prepare('INSERT INTO changes(id,job,state,proposal) VALUES(?,?,?,?)');
  for (const change of changes) insert.run(change.id,job.id,change.state,JSON.stringify(change.proposal));
  db.prepare('UPDATE jobs SET reason=?,payload=NULL WHERE id=?').run(output.reason,job.id);
}
function apply(db,p,row,deferIndex) {
  const proposal = JSON.parse(row.proposal);
  if (hash(proposal)!==row.id || !proposal.write) fail('PROPOSAL_CHANGED','Proposal identity mismatch');
  if (row.state!=='approved' && (row.state!=='ready' || !automatic(proposal))) fail('APPROVAL_REQUIRED','Explicit approval is required');
  const {operation,input} = proposal.write;
  if (!['remember','revise','update'].includes(operation) || hash(input.scope)!==hash(proposal.scope) ||
      (input.scope.kind==='project' && input.scope.projectId!==p.projectId)) fail('SCOPE_MISMATCH','Invalid proposal scope');
  checkWorkspace(p);
  const key=`formation-${row.id}`, receipt={};
  if (proposal.facts?.some(f=>f.replace || f.time==='uncertain') && row.state!=='approved') fail('APPROVAL_REQUIRED','Temporal review required');
  const beforeCommit=proposal.graph ? require('../graph').commit(p,proposal,key,receipt,row.state==='approved') : (proposal.facts || process.env.CSL_TEMPORAL_FORMATION==='1')
    ? require('../../experimental/auto-facts').commit(p,proposal,key,receipt) : undefined;
  const result = runMemory(operation,{...input,idempotencyKey:key},{workspace:p.root,deferIndex,beforeCommit});
  if (!result.ok) fail(result.error.code,'Memory write failed');
  const {id,revision} = result.data.memory;
  Object.assign(receipt,{id,revision});
  db.prepare("UPDATE changes SET state='applied',result=?,error=NULL WHERE id=?").run(JSON.stringify(receipt),row.id);
  return receipt;
}
function decide(db,p,id,approve,epoch) {
  atomic(db,()=>{
    active(db,epoch);
    const row = db.prepare('SELECT * FROM changes WHERE id=?').get(id);
    if (!row || !['waiting','approved'].includes(row.state) || hash(JSON.parse(row.proposal))!==id) fail('NOT_PENDING','No matching pending proposal');
    if (row.state==='approved' && !approve) fail('ALREADY_APPROVED','Reconcile the approved write first');
    db.prepare('UPDATE changes SET state=? WHERE id=?').run(approve?'approved':'rejected',id);
  });
  if (!approve) return {id,state:'rejected'};
  let pending;
  try {
    const receipt = atomic(db,()=>{
      active(db,epoch);
      const row = db.prepare('SELECT * FROM changes WHERE id=?').get(id);
      return {id,state:'applied',result:apply(db,p,row,scope=>{pending=scope;})};
    });
    if(pending){
      // Approval has already committed. Index recovery cannot invalidate its receipt.
      try { runMemory('sync',{scope:pending},{workspace:p.root,automaticSync:true}); } catch {}
    }
    return receipt;
  } catch(e) {
    db.prepare("UPDATE changes SET error=? WHERE id=? AND state='approved'").run(e.code || 'WRITE_FAILED',id);
    throw e;
  }
}
module.exports = {checkWorkspace,proposals,stage,apply,decide};
