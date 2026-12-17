import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
const ev=path.dirname(fileURLToPath(import.meta.url));const json=f=>JSON.parse(fs.readFileSync(ev+'/'+f));
const report={};let prompts;
for(const arm of ['pi','csl']){
 const stages=[0,1].map(i=>json(`${arm}/phase${i}.json`));const grades=json(`${arm}/grades.json`);
 const keys=stages.map(s=>s.promptHash);if(prompts)assert.deepEqual(keys,prompts);prompts=keys;
 assert(stages[1].history>0);const calls=stages.flatMap(s=>s.calls),trace=stages.flatMap(s=>s.trace);
 assert(calls.every(c=>c.input+c.output+c.cacheRead+c.cacheWrite===c.totalTokens&&c.contract===(arm==='csl')));
 assert.equal(grades.passed,grades.rows.filter(r=>r.pass).length);
 const totals=Object.fromEntries(['input','output','cacheRead','cacheWrite','costUSD','totalTokens'].map(k=>[k,calls.every(c=>Number.isFinite(c[k]))?calls.reduce((s,c)=>s+c[k],0):null]));
 report[arm]={passed:grades.passed,total:grades.total,failed:grades.rows.filter(r=>!r.pass).map(r=>r.name),historyEntries:stages[1].history,stops:stages.map(s=>s.stop),ms:stages.reduce((n,s)=>n+s.ms,0),calls:calls.length,tools:trace.length,toolErrors:trace.filter(t=>t.error).length,extra:trace.filter(t=>t.tool==='read'&&t.file.endsWith('.md')).map(t=>t.file),...totals};
}
console.log(JSON.stringify(report,null,2));
