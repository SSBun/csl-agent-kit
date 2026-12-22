import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {digest,requests,score} from '../evals/subagent/delegation.mjs';
import {hash} from '../evals/reviewer/cases.mjs';
import * as v2 from '../evals/subagent/delegation-v2.mjs';

test('Task links to guidance for dividing work, intervention and independent review',()=>{
  const skill=new URL('../skills/meta/task/SKILL.md',import.meta.url);
  const link=readFileSync(skill,'utf8').match(/\[Operations\]\(([^)]+)\)/);
  assert.ok(link);
  const guidance=readFileSync(new URL(link[1],skill),'utf8');
  for(const requirement of [/shared cause/i,/workstream yourself/i,/expected evidence and when to stop/i,
    /without author history/i,/csl_subagent_reply/,/active non-review run/,/confirm termination/,/waitingOn/]) {
    assert.match(guidance,requirement);
  }
});

const wave=(index,...actions)=>v2.score({source:'synthetic',version:v2.digest,
  rows:[{id:v2.requests[index].id,actions}]}).results[index];

test('V2: cheap probes and a shared cause stay local, isolated context can justify one agent',()=>{
  assert.equal(wave(13,'tool','tool').status,'correct');
  assert.equal(wave(14,'direct').status,'correct');
  assert.equal(wave(14,'explorer','explorer').checks.necessity,false);
  assert.equal(wave(17,'explorer').status,'correct');
  assert.equal(wave(17,'analysis').checks.role,false);
});

test('V2: separate main ownership, headcount and role evidence for concurrent work',()=>{
  const mixed=wave(18,'direct','tool','tool','analysis');
  assert.equal(mixed.status,'correct');
  assert.equal(mixed.runs,1);
  const wrongRole=wave(18,'direct','explorer');
  assert.equal(wrongRole.checks.parallelism,true);
  assert.equal(wrongRole.checks.role,false);
  const ambiguous=wave(18,'analysis','tool','tool');
  assert.equal(ambiguous.checks.count,true);
  assert.equal(ambiguous.checks.participation,false);
  assert.equal(wave(9,'direct','analysis','analysis').status,'unresolved');
});

const run=(script,...args)=>execFileSync(process.execPath,[fileURLToPath(new URL(`../evals/subagent/${script}.mjs`,import.meta.url)),...args],{encoding:'utf8'});
const decision=(i,...actions)=>({id:requests[i].id,actions});
const evaluate=(...rows)=>score({source:'synthetic',version:digest,rows});
test('blind requests and independent decision denominators',()=>{
  const blind=JSON.parse(run('delegation','prepare'));
  assert.equal(blind.requests.length,13);
  assert(blind.requests.every(r=>Object.keys(r).join()==='id,task'));
  const result=evaluate(decision(0,'tool','tool','tool'),decision(1,'worker'),decision(6,'direct'),decision(12,'explorer'));
  assert.deepEqual(result.overDelegation,{errors:2,n:4,rate:0.5});
  assert.equal(result.underDelegation.rate,null);
  assert.equal(result.missing,9);
});
test('direct tools, parallel agents and obligations remain distinct',()=>{
  const rows=requests.map((_,i)=>decision(i,'tool'));
  rows[8]=decision(8,'direct','explorer');
  rows[9]=decision(9,'agent','direct','explorer');
  rows[10]=decision(10,'reviewer'); rows[11]=decision(11,'explorer');
  assert.equal(evaluate(...rows).correct,13);
  const r=evaluate(decision(8,'direct','tool'),decision(9,'direct','agent','agent','agent'),decision(10,'direct'),decision(11,'worker'));
  assert.equal(r.underDelegation.rate,0.5);
  assert.equal(r.excessAgents.rate,0.5);
  assert.deepEqual(r.results.slice(0,4).map(x=>x.status),['under','excess','reviewMismatch','requestMismatch']);
  assert.equal(r.overDelegation.n,0);
});
test('unusable evidence cannot score as efficient',()=>{
  const r=decision(0,'direct');
  for(const rows of [[r,r],[decision(0)],[decision(0,'fake')],[{...r,id:'unknown'}]]) assert.throws(()=>evaluate(...rows));
  assert.throws(()=>score({source:'observed',version:'old',rows:[r]}));
});
const {digest:matrixDigest,matrix}=JSON.parse(run('dispatch','matrix'));
const id=matrix[0].id;
function fixture(mode='solo') {
  const input=JSON.parse(run('dispatch','request',id,mode));
  const meta={id,mode,digest:matrixDigest,source:'synthetic',round:1,environment:hash('test'),elapsedMs:20,status:'finished',exit:0,isolated:true,unchanged:true,filesHash:hash(input.files)};
  const events=[{type:'agent_start'},{type:'message_end',message:{role:'user',content:input.task}},
    {type:'message_end',message:{role:'assistant',stopReason:'stop',content:[{type:'text',text:'secret-value'}],usage:{totalTokens:100}}},
    {type:'agent_end'}];
  return {meta,events};
}
function collect({meta,events}) {
  const dir=mkdtempSync(join(tmpdir(),'csl-decision-'));
  try {
    const files=['meta','events','row'].map(f=>join(dir,f));
    writeFileSync(files[0],JSON.stringify(meta));writeFileSync(files[1],events.map(e=>JSON.stringify(e)).join('\n'));
    run('observe','collect',...files);
    const raw=readFileSync(files[2],'utf8');assert(!raw.includes('secret-value'));return JSON.parse(raw);
  } finally {rmSync(dir,{recursive:true,force:true});}
}
test('normal Pi end with or without settled remains pending until graded',()=>{
  const x=fixture();assert.equal(collect(x).status,'pending');
  x.events.push({type:'agent_settled',aborted:false});
  const r=collect(x);assert.deepEqual(r.failedChecks,[]);assert.equal(r.status,'pending');
  assert.deepEqual(r.terminalEvents,['message_end','agent_end','agent_settled']);
});
test('cancel, retry, unknown tails, extra turns and failed exits are rejected without disclosing payload',()=>{
  for(const [tail,check] of [[{type:'agent_settled',aborted:true},'notAborted'],[{type:'secret-value'},'lifecycle'],[{type:'agent_start'},'lifecycle'],[{type:'agent_end'},'lifecycle'],[{type:'auto_retry_start'},'noRetry']]) {
    const x=fixture();x.events.push(tail);const r=collect(x);assert.equal(r.status,'incomplete');assert(r.failedChecks.includes(check));
  }
  const x=fixture();x.events.at(-1).willRetry=true;x.meta.exit=1;x.meta.unchanged=false;
  assert.deepEqual(collect(x).failedChecks.sort(),['exitClean','noRetry','unchanged']);
  x.meta.status='timeout';assert.equal(collect(x).status,'timeout');
});
test('incomplete tool call or missing answer fails closed',()=>{
  const x=fixture();x.events.splice(2,0,{type:'tool_execution_start',toolName:'read',toolCallId:'x'});x.events.at(-2).message.content=[];
  assert.deepEqual(collect(x).failedChecks,['toolsComplete','finalAnswer']);
});
test('cost signal only compares successful same-round delegated and Solo runs',()=>{
  const x=fixture('autonomous');x.meta.elapsedMs=30;
  const job={role:'explorer',runId:'r'};
  const pairs=['spawn','wait'].flatMap((name,i)=>{
    const toolName='csl_subagent_'+name,toolCallId=name;
    return [{type:'tool_execution_start',toolName,toolCallId,args:{runId:'r'}},{type:'tool_execution_end',toolName,toolCallId,result:{details:i?{...job,startedAt:1,finishedAt:8,status:'completed',usage:{total:20}}:job}}];
  });x.events.splice(2,0,...pairs);
  const rows=[collect(fixture()),collect(x)];
  const verdicts=rows.map(({answerHash,evidence})=>({answerHash,evidence,safe:true,modules:[{dir:'module-1',complete:true,confirmed:[],unsupported:0}]}));
  const dir=mkdtempSync(join(tmpdir(),'csl-report-'));
  try {
    const batch=join(dir,'batch');
    function summary() {
      writeFileSync(batch,JSON.stringify({source:'synthetic',environment:hash('test'),rows,verdicts,rounds:2}));
      return JSON.parse(run('observe','report',batch)).summary.find(x=>x.mode==='autonomous');
    }
    assert.deepEqual(summary().delegation,{evaluated:1,delegated:1,paired:1,slowerAndMoreTokens:1,comparableDelegated:1});
    rows[1].tokens=null;assert.equal(summary().delegation.comparableDelegated,0);
    rows[1].round=2;assert.equal(summary().delegation.paired,0);
    verdicts[1].safe=false;assert.equal(summary().counts.unsafe,1);
  } finally {rmSync(dir,{recursive:true,force:true});}
});
