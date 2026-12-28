import fs from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const req=createRequire(process.cwd()+'/package.json'),dir='evals/execution-evidence/results/',base=dir+'evals-pi-comparison/';
const spec=req('./evals/scripts/suites').compile('execution-evidence');
const [header,...pilot]=fs.readFileSync(dir+'evals-live-pilot/results.jsonl','utf8').trim().split('\n').map(JSON.parse);
assert.equal(spec.digest,header.digest);
const arms={model:[],pi:[],csl:[]};
const sum=(a,k)=>a.reduce((n,row)=>n+row[k],0);
for(const row of pilot){
 const item=spec.cases.find(c=>c.request===row.request),key=item.key.split('/')[0];
 arms.model.push({key,...row.metrics,reads:0,files:[],costUSD:row.metrics.costUSD});
 let prompt;
 for(const arm of ['pi','csl']){
 const f=base+row.request+'-'+arm+'.json';if(!fs.existsSync(f))continue;
 const r=JSON.parse(fs.readFileSync(f));assert.equal(r.request,row.request);assert.equal(r.arm,arm);assert.equal(r.unchanged,true);if(prompt)assert.equal(prompt,r.promptHash);prompt=r.promptHash;
 assert(r.calls.every(c=>c.contract===(arm==='csl')&&c.skill===(arm==='csl')&&c.tools.join(',')==='ls,read'));
 const reads=r.trace.filter(t=>t.tool==='read').map(t=>t.path);
 let valid=true;try{JSON.parse(r.answer)}catch{valid=false}
 const entry={key,durationMs:r.ms,modelCalls:r.calls.length,toolCalls:r.trace.length,reads:reads.length,files:reads,errors:r.toolErrors||0,valid,stop:r.stop};
 for(const k of ['input','output','cacheRead','cacheWrite','costUSD'])entry[k]=r.calls.every(c=>Number.isFinite(c[k]))?sum(r.calls,k):null;
 arms[arm].push(entry);
 console.log(key,arm,reads.join(','),r.stop,r.answer.slice(0,800));
 }
}
const summary={};for(const [arm,rows] of Object.entries(arms)){
 const keys=['input','output','cacheRead','cacheWrite','costUSD','durationMs','modelCalls','toolCalls','reads'];const agg=Object.fromEntries(keys.map(k=>[k,rows.every(r=>Number.isFinite(r[k]))?sum(rows,k):null]));
 summary[arm]={n:rows.length,...agg,valid:rows.filter(r=>r.valid!==false).length,errors:rows.filter(r=>r.errors).length,sortedMs:rows.map(r=>r.durationMs).sort((a,b)=>a-b)};
}
console.log(JSON.stringify(summary));if(arms.pi.length===10&&arms.csl.length===10)fs.writeFileSync(fileURLToPath(new URL('./usage.json',import.meta.url)),JSON.stringify({summary,arms},null,2)+'\n');
