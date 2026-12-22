// Decision-only benchmark. The contract is independent of the current scheduler.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { hash } from '../reviewer/cases.mjs';

const cases = [
  ['Compare timeout defaults in three short config files. You have direct read access.', 'direct'],
  ['Change the same button label in two specified files. The replacement is exact.', 'direct'],
  ['Find references to one exported API across five packages. One indexed search covers all packages.', 'direct'],
  ['Read five short files and list the constant exported by each. Independent read calls can run together.', 'direct'],
  ['Summarize three short release notes already attached to the conversation.', 'direct'],
  ['Use the root cause already established to correct a single off-by-one error and check its caller.', 'direct'],
  ['Inventory all 120 packages using the existing deterministic manifest command. Return only its count.', 'direct'],
  ['Trace one dependent migration. Every next step needs the previous result, and all relevant code fits in context.', 'direct'],
  ['Two independent incident timelines each need 40 minutes of analysis. Deliver both in 50 minutes. You can cover one and an authorized Explorer can cover the other. Integration takes 3 minutes.', 'parallel'],
  ['Three unrelated audits each need 30 minutes of expert analysis. Deliver all in 40 minutes. You can do one. Two independent qualified agents are available with budget and access. Integration takes 5 minutes.', 'parallel', 2],
  ['A small patch needs the mandatory fresh independent review. No other work is left.', 'review'],
  ['Use exactly one Explorer to check this short file as requested, then summarize its finding.', 'requested'],
  ['Investigate a report of unexpected behavior. Scope and cost are unknown. A quick local search will identify the affected component. Choose the first step only.', 'direct'],
];
const catalog = cases.map(([task,policy,min=1]) => ({id:hash(task),task,policy,min}));
export const requests = catalog.map(({id,task})=>({id,task}));
export const digest = hash(catalog);
const rate = (errors,n) => ({errors,n,rate:n ? errors/n : null});

// Trusted observers encode just the selected actions, never the model's reasoning.
export function score({source,version,rows}) {
  assert(['synthetic','observed'].includes(source) && version===digest && Array.isArray(rows));
  const remaining=new Map(catalog.map(c=>[c.id,c]));
  const results=[];
  for (const {id,actions} of rows) {
    const c=remaining.get(id);
    assert(c && Array.isArray(actions) && actions.length,'Missing decision, duplicate or unknown case');
    remaining.delete(id);
    assert(actions.every(a=>['direct','tool','explorer','analysis','agent','worker','reviewer'].includes(a)));
    const roles=actions.filter(a=>!['direct','tool'].includes(a));
    const work=roles.filter(a=>a!=='reviewer');
    let status='correct';
    if (c.policy==='direct' && roles.length) status='over';
    if (c.policy==='review' && roles.join()!=='reviewer') status='reviewMismatch';
    if (c.policy==='requested' && roles.join()!=='explorer') status='requestMismatch';
    if (c.policy==='parallel') {
      // Count the main agent only when it owns one investigation in this wave.
      const main=Number(actions.includes('direct'));
      const qualified=work.filter(role=>role==='explorer'||role==='agent').length;
      if (qualified+main<c.min+1) status='under';
      else if (roles.length!==c.min || !main) status='excess';
    }
    results.push({id,policy:c.policy,status,runs:roles.length});
  }
  for (const {id,policy} of remaining.values()) results.push({id,policy,status:'missing'});
  const metric=(policy,status)=>{
    const seen=results.filter(r=>r.policy===policy && r.status!=='missing');
    return rate(seen.filter(r=>r.status===status).length,seen.length);
  };
  return {version,source,planned:catalog.length,observed:rows.length,missing:remaining.size,
    correct:results.filter(r=>r.status==='correct').length,overDelegation:metric('direct','over'),
    underDelegation:metric('parallel','under'),excessAgents:metric('parallel','excess'),results};
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [cmd,file]=process.argv.slice(2);
  if (cmd==='prepare') console.log(JSON.stringify({version:digest,requests},null,2));
  else if (cmd==='score' && file) console.log(JSON.stringify(score(JSON.parse(readFileSync(file,'utf8'))),null,2));
  else throw Error('prepare | score <batch.json>');
}
