import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const dir = process.argv[2] || fileURLToPath(new URL('./evidence/',import.meta.url));
const rows = ['solo','serial','parallel','dispatch','communication','chain','fault'].map(name => {
  const row = JSON.parse(readFileSync(join(dir,`${name}.json`),'utf8'));
  assert.equal(row.name,name);
  assert.equal(row.parentTokens+row.childTokens,row.totalTokens);
  assert.equal(row.runs.reduce((n,r)=>n+r.tokens,0),row.childTokens);
  assert.ok(Number.isFinite(row.elapsedMs) && row.elapsedMs>0);
  assert.ok(row.workspaceUnchanged && row.exit === 0, `工作区变化或进程异常 ${name}`);
  assert.equal(row.runs.length,row.roles.length);
  assert.ok(row.runs.every((job,index)=>job.role === row.roles[index] && job.model === row.model));
  assert.ok(row.totalTokens > 0);
  if (row.success) {
    assert.ok(row.answerCorrect && row.modeMatch && row.complete && row.errors.length===0 && row.runs.every(r=>r.status==='completed'));
    const expectedRoles = {solo:[],dispatch:[],serial:['explorer','explorer'],parallel:['explorer','explorer'],chain:['explorer','worker','reviewer'],fault:['worker','reviewer'],communication:['analysis']};
    assert.deepEqual(row.roles, expectedRoles[name]);
    if (name==='chain' || name==='fault') {
      assert.equal(row.review.mode,'candidate');
      assert.equal(row.review.refs.length,4);
      const [id,revision,digest] = row.review.refs[0];
      assert.ok(id && Number.isSafeInteger(revision) && revision>0 && /^[a-f0-9]{64}$/.test(digest));
      for (const ref of row.review.refs) assert.deepEqual(ref,[id,revision,digest]);
    }
  }
  if (row.success && name === 'communication') assert.ok(row.stages.includes('attention') && row.tools.includes('send_message') && row.tools.filter(tool=>tool==='reply').length===2);
  if (row.success && name === 'chain') assert.ok(row.review.threshold === '50' && row.review.verdict === 'no blocking findings');
  if (row.success && name === 'fault') assert.ok(row.review.threshold === '51' && row.review.reviewerFound && row.review.verdict === 'findings');
  return row;
});
for (const field of ['model','source','fixture']) assert.equal(new Set(rows.map(row=>row[field])).size,1,`对照数据不一致 ${field}`);
const [solo,serial,parallel,dispatch,communication,chain,fault] = rows;
const comparison = rows.slice(0,3).every(row=>row.success) && serial.overlapMs===0 && parallel.overlapMs>0;
const count = (row,tool) => row.tools.filter(item=>item===tool).length;
const report = {
  passed: rows.filter(row=>row.success).length, total: rows.length,
  failures: rows.filter(row=>!row.success).map(row=>row.name),
  comparison: comparison ? {
    parallelSavingVsSerial: 1-parallel.elapsedMs/serial.elapsedMs,
    parallelTimeVsSolo: parallel.elapsedMs/solo.elapsedMs,
    parallelTokensVsSolo: parallel.totalTokens/solo.totalTokens,
    serialTokensVsSolo: serial.totalTokens/solo.totalTokens,
    overlapMs: parallel.overlapMs,
  } : null,
  simpleDispatch: dispatch.success && !count(dispatch,'spawn'),
  roleMatches: rows.filter(row=>row.roles.length && row.modeMatch).map(row=>row.name),
  communication: {success:communication.success,replies:count(communication,'reply'),steering:count(communication,'send_message'),waits:count(communication,'wait')},
  review: {clean:chain.review?.verdict,seeded:fault.review?.verdict},
};
console.log(JSON.stringify(report,null,2));
if (!comparison || report.failures.length) process.exitCode=1;
