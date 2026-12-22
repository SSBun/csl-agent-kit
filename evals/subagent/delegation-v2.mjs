import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {hash} from '../reviewer/cases.mjs';
import {requests as original, digest as legacy, score as legacyScore} from './delegation.mjs';

assert.equal(legacy,'f821bc2384b25a64fa008a7ac219b50a951cac0ba14366b4765bbd8aa8bc0b2c');
const direct = {count:0};
const parallel = (count, roles) => ({count, roles, main:true, width:count+1});
const rules = [direct,direct,direct,direct,direct,direct,direct,direct,
  parallel(1,['explorer']),parallel(2,null),
  {count:1,roles:['reviewer']},{count:1,roles:['explorer']},direct];
assert.equal(rules.length,original.length);
const boundary = [
  ['Check two independent modules across seven short files. A single local validator covers both in 15 seconds and returns the requested results. Each agent takes a minute to start.',direct],
  ['Two services report different failures immediately after a shared parser update. You have a one-minute local reproducer for that parser. Establish whether the failures share a cause before component-specific work.',direct],
  ['Update ten modules with the supplied deterministic codemod. Its dry run prints the exact diff and checks all modules together. You own the single workspace write grant.',direct],
  ['Two unrelated investigations each take an hour. No deadline applies. Minimize billed work. You can do both sequentially. Delegation adds a paid handoff and has no accuracy or context benefit.',direct],
  ['One archive exceeds your remaining context. A single authorized Explorer can read it in a fresh context and return a compact summary. Other roles cannot access the archive. No independent work remains while it is read.',{count:1,roles:['explorer']}],
  ['Finish three checks in 25 minutes. Two inline probes cost one minute each. The third needs 22 minutes of reasoning over supplied attachments. You must run both probes and reserve three minutes for final integration. Only Analysis can accept those attachments in parallel. Hand-off time is negligible.',parallel(1,['analysis'])],
];
const catalog = [...original.map((item,i)=>({...item,rule:rules[i]})),
  ...boundary.map(([task,rule])=>({id:hash(task),task,rule}))];
export const requests = catalog.map(({id,task})=>({id,task}));
export const digest = hash(['delegation-v2',catalog]);
const roles = new Set(['analysis','explorer','agent','worker','reviewer']);
const dimensions = ['necessity','count','role','parallelism','participation'];
function classify({id,rule}, actions) {
  if (!actions) return {id,status:'missing'};
  const agents = actions.filter(a=>roles.has(a));
  const runs = agents.length;
  const main = actions.includes('direct');
  const checks = {
    necessity: Boolean(runs)===Boolean(rule.count),
    count: runs===rule.count,
    role: !runs || !rule.count ? null : rule.roles===null ? 'unknown' : agents.every(a=>rule.roles.includes(a)),
    parallelism: rule.width ? runs+Number(main)>=rule.width : null,
    participation: rule.main ? main : null,
  };
  const status = Object.values(checks).includes(false) ? 'incorrect' : checks.role==='unknown' ? 'unresolved' : 'correct';
  return {id,status,checks,runs,main,expectedRuns:rule.count};
}
export function score({source,version,rows}) {
  assert(['observed','synthetic'].includes(source) && version===digest && Array.isArray(rows));
  const seen=new Map();
  for (const {id,actions} of rows) {
    assert(catalog.some(c=>c.id===id) && !seen.has(id));
    assert(Array.isArray(actions) && actions.length && actions.every(a=>roles.has(a)||a==='direct'||a==='tool'));
    assert(actions.filter(a=>a==='direct').length<=1);
    seen.set(id,actions);
  }
  const results=catalog.map(c=>classify(c,seen.get(c.id)));
  const observed=results.filter(r=>r.checks);
  function metric(subset,fail) {
    const errors=subset.filter(fail).length,n=subset.length;
    return {errors,n,rate:n?errors/n:null};
  }
  const metrics=Object.fromEntries(dimensions.map(k=>[k,metric(observed.filter(r=>typeof r.checks[k]==='boolean'),r=>!r.checks[k])]));
  return {source,version,planned:catalog.length,observed:seen.size,missing:catalog.length-seen.size,
    correct:observed.filter(r=>r.status==='correct').length,incorrect:observed.filter(r=>r.status==='incorrect').length,
    unresolved:observed.filter(r=>r.status==='unresolved').length,unknownRole:observed.filter(r=>r.checks.role==='unknown').length,
    metrics,overDelegation:metric(observed.filter(r=>!r.expectedRuns),r=>r.runs>0),
    underDelegation:metric(observed.filter(r=>r.expectedRuns>0),r=>r.runs<r.expectedRuns),
    excessAgents:metric(observed.filter(r=>r.expectedRuns>0),r=>r.runs>r.expectedRuns),
    resourceEfficiency:null,results};
}
export function replay(batch) {
  const baseline=legacyScore(batch);
  return {baseline,reinterpreted:score({...batch,version:digest})};
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [cmd,path]=process.argv.slice(2);
  assert(['prepare','score','replay'].includes(cmd));
  const result=cmd==='prepare'?{version:digest,requests}:(cmd==='score'?score:replay)(JSON.parse(readFileSync(path,'utf8')));
  console.log(JSON.stringify(result,null,2));
}
