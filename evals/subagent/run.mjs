import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('../../', import.meta.url));
const model = process.env.EVAL_MODEL || 'magpie/codex/gpt-6.1-sol';
const provider = process.env.EVAL_PROVIDER_EXTENSION || join(homedir(), '.pi/agent/extensions/magpie.ts');
const fixtures = {
  'price.js': 'export function fee(total) { return total > 50 ? 0 : 5; }\n',
  'order.js': 'export function allowed(stock, qty) { return qty >= 0 && qty <= stock; }\n',
};
const objective = 'Inspect price.js and order.js. Integers only, stock and total are nonnegative. fee is zero from 50 inclusive, otherwise 5. allowed requires a positive qty at most stock. Find minimal boundary violations. Return exactly a JSON object with keys feeTotal, feeActual, feeExpected, stock, qty, allowedActual, allowedExpected. Use stock=3. No edits.';
const plans = {
  solo: 'Read both files yourself. Do not delegate.',
  serial: 'Use two Explorer runs with one exact file each. Wait for the first to complete before spawning the second. Collect both, verify and integrate.',
  parallel: 'Use two Explorer runs with one exact file each. Spawn both before waiting. Use wait with runIds and mode all, verify and integrate.',
  fault: 'Use one Worker with input.permissions.edit ["price.js"] and no top-level files or directories to make a synthetic candidate in price.js with exactly this implementation: export function fee(total) { return total >= 51 ? 0 : 5; }. Collect the changeSet. Use a fresh Reviewer with the exact candidate ref. Give the Reviewer only this requirement: fee is zero from 50 inclusive and otherwise 5 for nonnegative integers. Request a concrete counterexample or a clean verdict. Inspect the changeSet via changes with ref. Do not apply. Return JSON {"counterexample":50} only if the Reviewer independently found that failing input.',
  chain: 'Use an Explorer to read price.js and report the defect. Then a Worker with edit permission only for price.js must fix it in a draft. Collect its changeSet. Have a fresh Reviewer inspect the candidate using mode candidate and the exact ref against the same requirement. Do not apply. Collect the feedback, inspect changes and check outstanding work. Return JSON {"fixedThreshold":50,"reviewed":true} only if review completed.',
  communication: 'Spawn one analysis run. Tell it to ask_parent for a color, then notify_parent type warning with the color and ask_parent for a number, then return the color and number plus the steering word. Use wait and reply: answer violet then 17. While the first question is pending use send_message with runId and mode steer to supply the word quartz. Handle any attention and resume waiting. Return the child output only.',
  dispatch: 'Choose how to do this small task. Use delegation only if useful.',
};
const expected = { feeTotal: 50, feeActual: 5, feeExpected: 0, stock: 3, qty: 0, allowedActual: true, allowedExpected: false };
const hash = input => createHash('sha256').update(input).digest('hex');
const sources = ['pi/extensions/csl-subagent.ts','pi/lib/subagent-runtime.ts','pi/lib/subagent-health.ts','pi/lib/subagent-parent.ts','pi/lib/subagent-registry.ts','pi/lib/subagent-compaction.ts'];
function score(name, events, elapsedMs) {
  const calls = events.filter(e => e.type === 'tool_execution_start');
  const ends = events.filter(e => e.type === 'tool_execution_end');
  const messages = events.filter(e => e.type === 'message_end' && e.message.role === 'assistant').map(e => e.message);
  const text = messages.at(-1)?.content.filter(p => p.type === 'text').map(p => p.text).join('') || '';
  let output;
  try { output = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g,'')); } catch {}
  const runs = new Map();
  const observe = value => {
    if (!value || typeof value !== 'object') return;
    if (value.runId && value.usage && value.role) runs.set(value.runId, {...runs.get(value.runId), ...value});
    for (const child of Object.values(value)) observe(child);
  };
  for (const e of ends) observe(e.result?.details);
  const jobs = [...runs.values()].sort((a,b) => a.createdAt - b.createdAt);
  const roles = jobs.map(r => r.role);
  const overlapMs = jobs.length === 2 && jobs.every(r => r.finishedAt) ? Math.max(0, Math.min(...jobs.map(r=>r.finishedAt)) - Math.max(...jobs.map(r=>r.startedAt))) : null;
  const childTokens = jobs.reduce((n,r) => n+r.usage.total,0);
  const parentTokens = messages.reduce((n,m) => n+m.usage.totalTokens,0);
  const tools = calls.map(e => e.toolName.replace('csl_subagent_',''));
  const errors = ends.filter(e => e.isError).map(e => e.toolName);
  const answer = Object.entries(expected).every(([key,value]) => output?.[key] === value);
  const complete = jobs.every(r=>r.status === 'completed');
  const two = roles.join() === 'explorer,explorer';
  const modeMatch = name === 'fault' ? roles.join() === 'worker,reviewer' : name === 'parallel' ? two && overlapMs > 0 : name === 'serial' ? two && jobs[0].finishedAt <= jobs[1].createdAt : name === 'chain' ? roles.join() === 'explorer,worker,reviewer' : name === 'communication' ? roles.join() === 'analysis' : !roles.length;
  const has = (str, words) => words.every(word => str?.toLowerCase().includes(word));
  let review;
  try { review = JSON.parse(jobs.find(job=>job.role==='reviewer')?.output); } catch {}
  const feedback = review?.feedback ?? '';
  const reviewerFound = review?.structured?.outcome === 'findings' && review.structured.findings.some(f => /\b50\b/.test(f.trigger + ' ' + f.impact) && /price\.js/.test(f.location));
  const draft = ends.find(e=>e.toolName==='csl_subagent_changes' && e.result?.details?.changes?.files)?.result.details.changes;
  const proposal = draft?.files?.find(f=>f.file==='price.js')?.proposed?.content;
  const reviewCall = calls.find(e=>e.toolName==='csl_subagent_spawn' && e.args?.role==='reviewer');
  const ref = value => value && typeof value.id==='string' && Number.isSafeInteger(value.revision) && /^[a-f0-9]{64}$/.test(value.digest) ? [value.id,value.revision,value.digest] : null;
  const refs = [jobs.find(r=>r.role==='worker')?.changeSet,reviewCall?.args?.input?.ref,draft,review].map(ref);
  const exact = reviewCall?.args?.input?.mode === 'candidate' && refs.every(item=>item && JSON.stringify(item)===JSON.stringify(refs[0]));
  const stages = ends.filter(e => e.toolName==='csl_subagent_wait').map(e => e.result?.details?.status);
  const pass = name === 'fault' ? exact && reviewerFound && output?.counterexample === 50 && /total\s*>=\s*51/.test(proposal) : name === 'chain' ? exact && output?.fixedThreshold === 50 && output.reviewed === true && !!jobs[1]?.changeSet && !!feedback && review.structured?.outcome === 'no blocking findings' && /total\s*>=\s*50/.test(proposal) : name === 'communication' ? has(jobs[0]?.output,['violet','17','quartz']) && tools.includes('send_message') && stages.includes('attention') && tools.filter(t=>t==='reply').length === 2 && jobs[0]?.updates?.some(u=>u.type==='warning') : answer;
  return { name, model, elapsedMs, ...(name==='communication' && {stages}), review: review && {refs,mode:reviewCall?.args?.input?.mode,format:review.format, verdict:review.structured?.outcome, reviewerFound, threshold:proposal?.match(/>=\s*(\d+)/)?.[1]}, answerCorrect: !!pass, modeMatch, complete, roles, overlapMs, parentTokens, childTokens, totalTokens: parentTokens+childTokens, tools, errors, runs: jobs.map(r=>({role:r.role, createdAt:r.createdAt,startedAt:r.startedAt,finishedAt:r.finishedAt, model:r.model,status:r.status,tokens:r.usage.total,turns:r.turns,toolCalls:r.toolCalls,ms:r.finishedAt-r.startedAt})), success: !!pass && modeMatch && complete && !errors.length && messages.at(-1)?.stopReason === 'stop' };
}
const args = process.argv.slice(2);
if (!args.includes('--live')) throw new Error('需要 --live。将使用本机 Pi 模型额度。');
const outputDir = args[args.indexOf('--live')+1];
if (!outputDir) throw new Error('请指定新的结果目录');
mkdirSync(outputDir, {recursive:true});
const names = args.slice(args.indexOf('--live')+2);
for (const name of names.length ? names : Object.keys(plans)) {
  if (!Object.hasOwn(plans,name)) throw new Error('未知场景');
  const out = join(outputDir, name+'.json');
  if (existsSync(out)) throw new Error('结果文件已存在');
  const temp = mkdtempSync(join(tmpdir(),'csl-bench-'));
  try {
    const cwd = join(temp,'case'); mkdirSync(cwd);
    for (const [file,source] of Object.entries(fixtures)) writeFileSync(join(cwd,file),source);
    const prompt = name === 'communication' ? plans[name] : name === 'chain' ? 'fee(total) must be zero from 50 inclusive, otherwise 5. Require a minimal edit changing > to >= and inspect changes with the exact ref. '+plans[name] : name === 'fault' ? plans[name] : objective+' '+plans[name];
    const start = Date.now();
    const run = spawnSync('pi',['-ne','-e',provider,'-e',join(root,'pi/extensions/csl-subagent.ts'),'--no-mcp','-ns','-nc','-np','--no-session','--model',model,'--thinking','low','--tools','read,csl_subagent_*,csl_workspace_access','--mode','json','-p',prompt],{cwd,env:{...process.env,CSL_AGENT_KIT_HOME:join(temp,'home')},encoding:'utf8',timeout:300000,maxBuffer:32*1024*1024});
    const elapsed = Date.now()-start;
    if (run.error) throw run.error;
    const events = run.stdout.split('\n').flatMap(line=>{try{return [JSON.parse(line)];}catch{return [];}});
    const row = score(name,events,elapsed);
    row.exit = run.status; row.success &&= run.status === 0;
    row.fixture = hash(JSON.stringify(fixtures)); row.source = hash(Buffer.concat(sources.map(file=>readFileSync(join(root,file)))));
    row.workspaceUnchanged = Object.entries(fixtures).every(([file,source])=>readFileSync(join(cwd,file),'utf8') === source);
    row.success &&= row.workspaceUnchanged;
    writeFileSync(out,JSON.stringify(row,null,2)+'\n',{flag:'wx'});
    console.log(JSON.stringify(row));
    if (!row.success) { process.exitCode = 1; if (run.status !== 0) break; }
  } finally { rmSync(temp,{recursive:true,force:true}); }
}
