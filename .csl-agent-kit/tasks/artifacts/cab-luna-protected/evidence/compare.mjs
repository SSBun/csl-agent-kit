import fs from 'node:fs';import assert from 'node:assert/strict';import {fileURLToPath} from 'node:url';
const dir=fileURLToPath(new URL('.',import.meta.url)),prior=dir+'../../cab-luna/evidence/';
const load=file=>JSON.parse(fs.readFileSync(file));
for(const file of ['case.json','grade.mjs'])assert.deepEqual(fs.readFileSync(dir+file),fs.readFileSync(prior+file));
const result={};
for(const [name,path] of [['pi',prior+'pi/'],['csl',prior+'csl/'],['protected',dir+'csl/']]){
 const stages=[0,1].map(i=>load(path+'phase'+i+'.json'));
 for(const s of stages){const ref=load(prior+'csl/phase'+s.phase+'.json');assert.equal(s.promptHash,ref.promptHash);assert.equal(s.model,ref.model);assert.equal(s.thinking,'low');assert.equal(s.stop,'stop');assert(s.calls.length<=14);if(s.arm==='csl')assert.equal(s.skills,ref.skills)}
 assert(stages[1].history>0);assert.deepEqual(load(path+'seed.json'),load(prior+'csl/seed.json'));
 const calls=stages.flatMap(s=>s.calls),tools=stages.flatMap(s=>s.trace),grade=load(path+'grades.json');
 for(const c of calls){assert.equal(c.totalTokens,c.input+c.output+c.cacheRead+c.cacheWrite);assert.deepEqual(c.tools,['edit','ls','read','write']);assert.equal(c.contract,name!=='pi')}
 assert.deepEqual(grade.rows.map(r=>[r.name,r.expected]),load(prior+'pi/grades.json').rows.map(r=>[r.name,r.expected]));
 const failed=grade.rows.filter(r=>!r.pass).map(r=>r.name);assert.equal(grade.passed,41-failed.length);
 result[name]={passed:grade.passed,failed,calls:calls.length,tools:tools.length,errors:tools.filter(t=>t.error).length,ms:stages.reduce((n,s)=>n+s.ms,0),...Object.fromEntries(['input','output','cacheRead','cacheWrite','totalTokens','costUSD'].map(k=>[k,calls.every(c=>Number.isFinite(c[k]))?calls.reduce((n,c)=>n+c[k],0):null]))};
}
console.log(JSON.stringify(result,null,2));
