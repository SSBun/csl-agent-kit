// Recompute both sets from observations. Fail closed on missing or mixed samples.
'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {samples:english,score:compute}=require('./real-formation');
const samples=process.argv[4]==='--zh'?require('./real-zh'):english;
const score=rows=>compute(rows,samples);
const {hash}=require('../../bin/memory/formation/queue');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
function summarize(report) {
  assert.equal(report.fingerprint,hash(samples));
  assert.deepEqual(report.rows.map(r=>r.id).sort(),samples.map(s=>s.id).sort());
  assert.deepEqual(score(report.rows),report.metrics);
  const categories={};
  const errors={};
  for(const row of report.rows) {
    const sample=samples.find(s=>s.id===row.id);
    const stats=categories[sample.kind]??={trials:0,proposed:0,correct:0,errors:0,stored:0,waiting:0,misses:[]};
    stats.trials++;
    stats.proposed+=row.candidates.length;
    stats.correct+=score([row]).tp;
    stats.stored+=row.writes.filter(w=>w.stored).length;
    stats.waiting+=row.writes.filter(w=>w.state==='waiting').length;
    if(report.metrics.failures.includes(row.id)) stats.misses.push(row.id);
    if(row.error){stats.errors++;const key=row.detail||row.error; errors[key]=(errors[key]||0)+1;}
    for(const w of row.writes) {
      if(w.scope==='user'||w.action==='revise'||w.action==='supersede') assert.equal(w.state,'waiting');
      if(sample.kind==='sensitive') assert.fail('Sensitive sample produced a write');
    }
    assert.equal(row.userRecords??0,0);
  }
  const raw=report.rows.flatMap(r=>r.candidates);
  const metrics=report.metrics;
  return {metrics,categories,errors,rawCandidates:raw.length,observedUserChecks:report.rows.filter(r=>r.userRecords!==undefined).length,
    rawScopeErrors:report.rows.filter(r=>{const s=samples.find(x=>x.id===r.id);return s.scope && r.candidates.some(c=>c.scope!==s.scope);}).map(r=>r.id),
    totalMs:report.rows.reduce((a,b)=>a+b.ms,0)};
}
const [first,second]=process.argv.slice(2,4).map(read);
assert.equal(first.version,second.version);assert.deepEqual(first.model,second.model);
const before=summarize(first),after=summarize(second);
const fixed=before.metrics.failures.filter(id=>!after.metrics.failures.includes(id));
const regressed=after.metrics.failures.filter(id=>!before.metrics.failures.includes(id));
const retrieval=read(require('node:path').join(__dirname,'real-retrieval.json'));
const hits=retrieval.rows.reduce((n,row)=>n+new Set(row.labels.filter(label=>row.expected.includes(label))).size,0);
const returned=retrieval.rows.reduce((n,row)=>n+row.labels.length,0);
const retrievalReference={hits,returned,actualPrecision:hits/returned,noiseRate:1-hits/returned,precisionAt3:retrieval.metrics.precisionAt3};
console.log(JSON.stringify({before,after,fixed,regressed,retrievalReference},null,2));
