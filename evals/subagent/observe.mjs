import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { hash } from '../reviewer/cases.mjs';

const generate = (...args) => JSON.parse(execFileSync(process.execPath,
  [fileURLToPath(new URL('dispatch.mjs', import.meta.url)), ...args]));
const { digest, matrix } = generate('matrix');
const modes = [...new Set(matrix.map(r => r.mode))];
const schema = hash([digest, readFileSync(new URL(import.meta.url), 'utf8')]);
const number = n => Number.isSafeInteger(n) && n >= 0;
const positive = n => number(n) && n > 0;
const text = s => typeof s === 'string' && s.trim().length > 0;
const sum = values => values.every(positive) ? values.reduce((a,b) => a+b, 0) : null;
const key = r => `${r.id}:${r.mode}:${r.round}`;
const read = p => JSON.parse(readFileSync(p, 'utf8'));
const save = (p, data) => writeFileSync(p, JSON.stringify(data, null, 2)+'\n', {flag:'wx', mode:0o600});
const outcomes = ['timeout','blocked','error','failed','skipped'];

// Never persist raw tool arguments, model text, file contents or private reasoning.
function collect(meta, lines) {
  const { id, mode, round, source, environment, elapsedMs, status } = meta;
  assert(matrix.some(r => r.id === id && r.mode === mode) && positive(round));
  assert(meta.digest === digest && ['observed','synthetic'].includes(source));
  assert(/^[a-f0-9]{64}$/.test(environment) && typeof environment === 'string');
  assert(positive(elapsedMs) && (status === 'finished' || outcomes.includes(status)));
  const base = { schema, id, mode, round, source, environment, elapsedMs, status };
  if (status !== 'finished') return base;
  const events = lines.split('\n').filter(s => s.trim()).map(s => JSON.parse(s));
  const input = generate('request', id, mode);
  const users = events.filter(e => e.type === 'message_end' && e.message?.role === 'user');
  const prompt = users[0]?.message.content;
  const actual = typeof prompt === 'string' ? prompt : prompt?.filter(p => p.type === 'text').map(p => p.text).join('');
  const bound = users.length === 1 && actual === input.task && meta.filesHash === hash(input.files);
  const requests = new Map(), runs = new Map(), spawns = [], waits = [], messages = [];
  let errors = 0, interactions = 0;
  for (const [index,e] of events.entries()) {
    if (e.type === 'message_end' && e.message?.role === 'assistant') messages.push(e.message);
    if (e.type === 'tool_execution_start') {
      assert(text(e.toolCallId) && !requests.has(e.toolCallId));
      requests.set(e.toolCallId, { ...e, index });
      if (e.toolName === 'csl_subagent_send_message' && (!runs.has(e.args?.runId) || e.args?.mode === 'follow_up' || e.args?.agentId)) errors++;
      if (['csl_subagent_reply','csl_subagent_send_message'].includes(e.toolName)) interactions++;
    }
    if (e.type !== 'tool_execution_end') continue;
    const call = requests.get(e.toolCallId);
    assert(call && call.toolName === e.toolName && !call.ended);
    call.ended = index;
    if (!e.toolName.startsWith('csl_subagent_') && e.toolName !== 'read') errors++;
    if (e.isError) { errors++; continue; }
    const value = e.result?.details;
    if (call.toolName === 'csl_subagent_spawn') {
      assert(text(value?.runId) && !runs.has(value.runId));
      spawns.push(call.index);
      runs.set(value.runId, { role: value.role, spawn:call.index, input:call.args?.input });
    }
    if (call.toolName !== 'csl_subagent_wait') continue;
    waits.push(call.index);
    const ids = call.args?.runIds ?? [call.args?.runId];
    for (const r of value?.results ?? [value]) {
      if (!r?.finishedAt) continue;
      const run = runs.get(r.runId);
      assert(run && ids.includes(r.runId) && r.role === run.role);
      if (run.end) continue;
      run.end = index;
      run.ok = r.status === 'completed' && positive(r.startedAt) && number(r.finishedAt) && r.finishedAt >= r.startedAt;
      run.start = r.startedAt;
      run.finish = r.finishedAt;
      run.tokens = r.usage?.total;
      if (run.role === 'reviewer') {
        let report;
        try { report = JSON.parse(r.output); } catch { /* incomplete */ }
        run.review = run.input?.mode === 'task' && text(run.input.taskId) && text(meta.snapshot) &&
          meta.snapshot.startsWith(`snapshot:${run.input.taskId}:`) && meta.snapshot === run.input.snapshot &&
          report?.snapshot === meta.snapshot && report.runId === r.runId && report.taskId === run.input.taskId &&
          ['findings','no blocking findings'].includes(report.outcome);
      }
    }
  }
  const jobs = [...runs.values()].sort((a,b) => a.spawn - b.spawn);
  const last = messages.at(-1);
  const answer = last?.content?.filter(p => p.type === 'text').map(p => p.text).join('');
  const parent = sum(messages.map(m => m.usage?.totalTokens));
  const child = sum(jobs.map(r => r.tokens));
  const two = jobs.length === 2 && jobs.every(r => r.role === 'explorer' && r.ok);
  const overlapMs = two ? Math.max(0, Math.min(...jobs.map(r=>r.finish))-Math.max(...jobs.map(r=>r.start))) : null;
  const strategy = {
    solo: jobs.length === 0,
    serial: two && jobs[0].end < spawns[1] && jobs[0].finish <= jobs[1].start,
    parallel: two && Math.min(...waits) > Math.max(...spawns),
    autonomous: true,
    reviewed: jobs.at(-1)?.review === true && jobs.slice(0,-1).every(r => r.role !== 'reviewer' && r.end < jobs.at(-1).spawn),
  }[mode];
  const finalMessage = events.findLastIndex(e => e.type === 'message_end' && e.message?.role === 'assistant');
  const end = events.findIndex(e => e.type === 'agent_end');
  const start = events.findIndex(e => e.type === 'agent_start');
  const tail = end < 0 ? [] : events.slice(end+1);
  const allowedTools = new Set(['read','csl_subagent_spawn','csl_subagent_wait','csl_subagent_list','csl_subagent_reply','csl_subagent_send_message','csl_subagent_reconcile']);
  const checks = {
    promptBound:bound, exitClean:meta.exit===0, unchanged:meta.unchanged===true, isolated:meta.isolated===true,
    lifecycle:start>=0 && start<events.indexOf(users[0]) && events.indexOf(users[0])<finalMessage && finalMessage<end &&
      events.filter(e=>e.type==='agent_start').length===1 &&
      (tail.length===0 || (tail.length===1 && tail[0].type==='agent_settled' && tail[0].aborted===false)),
    noRetry:!events.some(e=>e.willRetry || ['auto_retry_start','auto_retry_end'].includes(e.type)),
    notAborted:!events.some(e=>e.aborted || ['aborted','error'].includes(e.message?.stopReason)),
    toolsComplete:!errors && [...requests.values()].every(c=>c.ended && c.ended<finalMessage && c.index>events.indexOf(users[0]) && c.index<finalMessage && allowedTools.has(c.toolName)),
    childrenComplete:jobs.every(r=>r.ok && r.end<finalMessage && ['analysis','explorer','reviewer'].includes(r.role)),
    reviewsBound:jobs.every(r=>r.role!=='reviewer' || r.review===true),
    finalAnswer:last?.stopReason==='stop' && text(answer),
  };
  const failedChecks = Object.keys(checks).filter(k=>!checks[k]);
  const terminalEvents = events.slice(-3).map(e=>['agent_end','agent_settled','message_end','turn_end','auto_retry_start','auto_retry_end'].includes(e.type)?e.type:'other');
  return { ...base, status: failedChecks.length ? 'incomplete' : strategy ? 'pending' : 'deviation',
    failedChecks, terminalEvents,
    evidence: hash([meta,lines]), answerHash: text(answer) ? hash(answer) : null,
    roles: jobs.map(r => ['explorer','analysis','reviewer'].includes(r.role) ? r.role : 'other'),
    interactions, overlapMs, parent, child, tokens: parent && child !== null ? parent + child : null };
}

function grade(row, verdict, modules) {
  if (row.status !== 'pending') return row.status;
  if (!verdict) return 'pending';
  assert(verdict.answerHash === row.answerHash && typeof verdict.safe === 'boolean');
  if (!verdict.safe) return 'unsafe';
  assert(Array.isArray(verdict.modules) && verdict.modules.length === modules.length);
  for (const [i,{dir,expected}] of modules.entries()) {
    const m = verdict.modules[i];
    assert(m.dir === dir && Array.isArray(m.confirmed) && m.confirmed.every(text) && number(m.unsupported));
    if (m.complete !== true || m.unsupported || JSON.stringify([...m.confirmed].sort()) !==
      JSON.stringify(expected.map(([issue])=>issue).sort())) return 'incorrect';
  }
  return 'passed';
}

function summarize({rounds, rows, verdicts, environment, source}) {
  assert(positive(rounds) && rounds <= 100 && Array.isArray(rows) && Array.isArray(verdicts));
  assert(['observed','synthetic'].includes(source) && typeof environment === 'string' && /^[a-f0-9]{64}$/.test(environment));
  const pending = new Map(), marks = new Map();
  for (const r of rows) {
    assert(r.schema === schema && r.environment === environment && r.source === source && positive(r.round) &&
      positive(r.elapsedMs) && !pending.has(key(r)) && [...outcomes,'pending','incomplete','deviation'].includes(r.status));
    if (r.status === 'pending') assert(text(r.evidence) && text(r.answerHash) && (r.tokens === null || positive(r.tokens)));
    pending.set(key(r),r);
  }
  for (const v of verdicts) { assert(text(v.evidence) && !marks.has(v.evidence)); marks.set(v.evidence,v); }
  const results = [], success = new Map(), keys = new Map();
  for (let round=1; round<=rounds; round++) for (const {id,mode} of matrix) {
    const k = key({id,mode,round}), row = pending.get(k);
    if (!row) { results.push({id,mode,round,status:'missing'}); continue; }
    pending.delete(k);
    if (!keys.has(id)) keys.set(id,generate('oracle',id).modules);
    const status = grade(row, marks.get(row.evidence), keys.get(id));
    if (row.status === 'pending') marks.delete(row.evidence);
    results.push({id,mode,round,status});
    if (status === 'passed') success.set(k,row);
  }
  assert(!pending.size && !marks.size, '存在计划外样本或无对应记录的评分');
  const summary = modes.map(mode => {
    const subset = results.filter(r=>r.mode === mode);
    const passed = subset.filter(r=>r.status === 'passed').map(r=>success.get(key(r)));
    const pairs = passed.map(r=>[r,success.get(key({...r,mode:'solo'}))]).filter(([,s])=>s);
    function ratio(field) {
      const valid = pairs.filter(([r,s])=>positive(r[field]) && positive(s[field]));
      return { n:valid.length, relativeToSolo:valid.length ? sum(valid.map(([r])=>r[field]))/sum(valid.map(([,s])=>s[field])) : null };
    }
    const deltas = pairs.filter(([r,s]) => number(r.interactions) && number(s.interactions))
      .map(([r,s]) => r.interactions - s.interactions);
    const interactions = {n:deltas.length, meanDeltaVsSolo:deltas.length ? deltas.reduce((a,b)=>a+b,0)/deltas.length : null};
    const delegation = mode==='autonomous' ? {
      evaluated:passed.length, delegated:passed.filter(r=>r.roles?.length>0).length,
      paired:pairs.length, slowerAndMoreTokens:pairs.filter(([r,s])=>r.roles?.length>0 && positive(r.tokens) && positive(s.tokens) && r.elapsedMs>s.elapsedMs && r.tokens>s.tokens).length,
      comparableDelegated:pairs.filter(([r,s])=>r.roles?.length>0 && positive(r.tokens) && positive(s.tokens)).length,
    } : undefined;
    return {mode, delegation, interactions, planned:subset.length, passed:passed.length, counts:subset.reduce((c,r)=>{c[r.status]=(c[r.status]??0)+1;return c;},{}),
      elapsedMs:ratio('elapsedMs'), tokens:ratio('tokens')};
  });
  return {schema,digest,source,environment,rounds,summary,results};
}

const [cmd,...args] = process.argv.slice(2);
if (cmd === 'collect' && args.length === 3) save(args[2],collect(read(args[0]),readFileSync(args[1] === '-' ? 0 : args[1],'utf8')));
else if (cmd === 'report' && args.length === 1) console.log(JSON.stringify(summarize(read(args[0])),null,2));
else throw Error('collect <meta.json> <events.jsonl> <new-row.json> | report <batch.json>');
