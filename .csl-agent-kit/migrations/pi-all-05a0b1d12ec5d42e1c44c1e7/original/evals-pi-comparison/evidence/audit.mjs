import fs from 'node:fs';
import assert from 'node:assert/strict';
const dir='evals/execution-evidence/results/evals-pi-comparison/';
const {arms,summary}=JSON.parse(fs.readFileSync(new URL('usage.json',import.meta.url)));
const packet=JSON.parse(fs.readFileSync('.csl-agent-kit/tasks/artifacts/evals-live-pilot/evidence/requests.json'));
const audit={};
for(const arm of ['pi','csl']){
 const rows=arms[arm]; assert.equal(rows.length,10);
 const result={skills:{},blockedPaths:0,toolErrors:0,fullFixture:0,perCase:[],responses:0};
 for(const [i,row] of rows.entries()){
  const {request,input}=packet.requests[i];
  const r=JSON.parse(fs.readFileSync(dir+request+'-'+arm+'.json'));
  assert.equal(r.request,request);assert.equal(r.skills,arm==='pi'?0:15);assert.equal(r.stop,'stop');
  assert.equal(r.calls.length,row.modelCalls);assert.equal(r.trace.length,row.toolCalls);
  const scope=r.trace.filter(t=>t.path==='other').length;
  result.blockedPaths+=scope;result.toolErrors+=r.toolErrors||0;
  const covered=Object.keys(input.files).every(name=>row.files.includes(name));if(covered)result.fullFixture++;
  for(const f of row.files.filter(x=>x.startsWith('skill/')))result.skills[f]=(result.skills[f]||0)+1;
  for(const c of r.calls){assert.equal(c.input+c.output+c.cacheRead+c.cacheWrite,c.totalTokens);result.responses++}
  result.perCase.push([row.key,covered,scope,r.toolErrors||0]);
 }
 audit[arm]=result;
}
for(const [arm,a] of Object.entries(summary)){
 const total=a.input+a.output+a.cacheRead+a.cacheWrite;
 audit[arm]={...audit[arm],total,median:(a.sortedMs[4]+a.sortedMs[5])/2,average:a.durationMs/10};
}
const clean=arms.pi.map((_,i)=>i).filter(i=>!arms.csl[i].errors&&!arms.pi[i].errors);
const sums=(arm,k)=>clean.reduce((s,i)=>s+arms[arm][i][k],0);
audit.cleanPairs={n:clean.length,piUSD:sums('pi','costUSD'),cslUSD:sums('csl','costUSD'),piMs:sums('pi','durationMs'),cslMs:sums('csl','durationMs')};
console.log(JSON.stringify(audit,null,2));
