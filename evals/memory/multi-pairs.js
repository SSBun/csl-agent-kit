'use strict';
// Supplemental paired evidence and exact two-sided sign test. No model calls.
const assert=require('node:assert/strict');
const {hash}=require('./multi-store');
const groups=require('./multi-cases');
const {rows,summary}=require('./multi-results.json');
function sign(a,b){
  const n=a+b;
  let term=1,mass=1;
  for(let i=1;i<=Math.min(a,b);i++){term*= (n-i+1)/i;mass+=term;}
  return Math.min(1,2*mass/2**n);
}
for(const [arm,{wins,losses}] of Object.entries(summary.paired))console.log({arm,wins,losses,p:sign(wins.length,losses.length)});
for(const arm of 'ABC'){
  const selected=rows.filter(r=>r.arm===arm);
  const byDomain={},missing={},plans={},invalidCitations=[],wrong=[],totals={input:0,cacheRead:0,cacheWrite:0,output:0,totalTokens:0};
  const passes=summary.scores[arm];
  for(const r of selected){
    const g=Math.floor(r.id/8),group=groups[g];
    const expected=group.tasks[r.id%8][2];
    const failed=passes.failed.includes(r.id);
    byDomain[group.name]=(byDomain[group.name]||0)+Number(!failed);
    const size=1+(r.request.queries||[]).length;plans[size]=(plans[size]||0)+1;
    for(const [k,[v,index]] of Object.entries(expected)){
      const a=r.answer?.[k];
      if(index!==undefined&&!r.ids.includes(index))(missing[r.id]??=[]).push(k);
      else if(!a||String(a.value).trim().toLowerCase()!==v.toLowerCase()||a.source!==(index===undefined?null:hash(['mq',g,index]).slice(0,10)))wrong.push([r.id,k]);
    }
    for(const a of Object.values(r.answer||{}))if(a.source!=null&&!r.ids.some(i=>hash(['mq',g,i]).slice(0,10)===a.source))invalidCitations.push(r.id);
    for(const u of [r.usage,r.plan?.usage].filter(Boolean)){
      assert.equal(u.input+u.output+u.cacheRead+u.cacheWrite,u.totalTokens);
      for(const k of Object.keys(totals))totals[k]+=u[k];
    }
  }
  assert.equal(totals.totalTokens,passes.tokens);
  console.log(JSON.stringify({arm,byDomain,plans,missing,wrong,invalidCitations,totals}));
}
