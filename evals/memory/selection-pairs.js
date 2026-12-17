'use strict';
// Supplementary paired comparisons. Use the frozen scorer for the headline results.
const assert=require('node:assert/strict');
const {hash}=require('../../bin/memory/formation/queue');
const groups=require('./selection-cases');
const result=require('./selection-results.json');
assert.equal(result.design.samples,hash(groups));
const passed=new Map(result.summary.map(s=>[s.arm,new Set(s.failed)]));
const correct=r=>!passed.get(r.arm).has(r.id);
const sum=(rows,fn)=>rows.reduce((s,r)=>s+fn(r),0);
for(const {arm} of result.summary){
  const rows=result.rows.filter(r=>r.arm===arm);
  const small=rows.filter(r=>r.id%5!==1);
  const byType=[0,1,2,3,4].map(i=>rows.filter(r=>r.id%5===i&&correct(r)).length);
  const poolSizes=rows.map(r=>r.pool.length);
  const withRead=rows.filter(r=>r.lookups.length);
  console.log({arm,byType,small:small.filter(correct).length,min:Math.min(...poolSizes),max:Math.max(...poolSizes),at15:poolSizes.filter(n=>n===15).length,withRead:withRead.length,bytes:sum(rows,r=>r.bytes)/rows.length});
}
for(const arm of ['A','B','C']){
  const pair=[0,0,0,0];
  for(let i=0;i<20;i++)pair[2*Number(passed.get(arm).has(i))+Number(passed.get('D').has(i))]++;
  console.log(arm,'vs D: both pass, only first, only D, neither',pair);
}
for(const r of result.rows){
  const g=Math.floor(r.id/5),expected=groups[g].tasks[r.id%5][2];
  const evidence=[...new Set(Object.values(expected).filter(v=>v.length>1).map(v=>hash(['selection-v1',g,v[1]]).slice(0,8)))];
  if(!correct(r))console.log(r.id,r.arm,r.error||'failed',evidence.filter(id=>!r.pool.includes(id)).length,'missing sources');
  assert.equal(new Set(r.pool).size,r.pool.length);
  assert(r.pool.length<=('AB'.includes(r.arm)?3:15));
  assert(r.lookups.flat().every(id=>r.pool.includes(id)));
  for(const u of r.usage)assert.equal(u.input+u.output+u.cacheRead+u.cacheWrite,u.totalTokens);
}
