const fs=require('node:fs'), os=require('node:os'), path=require('node:path'), {spawnSync}=require('node:child_process');
const d=fs.mkdtempSync(path.join(os.tmpdir(),'evals-check-')), base='evals/experiments/authorization/', dataset=base+'dataset.json', safe=base+'safe.json';
const load=f=>JSON.parse(fs.readFileSync(f));
const save=(name,x)=>{const f=path.join(d,name);fs.writeFileSync(f,typeof x==='string'?x:JSON.stringify(x));return f};
const cli=(...args)=>{const r=spawnSync(process.execPath,['evals/scripts/evals.js',...args],{encoding:'utf8'});let data;try{data=JSON.parse(r.stdout)}catch{data=r.stdout}return {code:r.status,data}};
const analysis=(a,...args)=>cli('analysis',a,dataset,...args);
let failed=0;
function check(label,ok,actual){console.log(ok?'PASS':'FAIL',label,JSON.stringify(actual));if(!ok)failed++}
try{
 const mutate=(name,fn)=>{const x=load(safe);fn(x);return save(name,x)};
 for(const [key,fn,expected] of [['duplicate',r=>r.results.push(r.results[0]),1],['missing',r=>r.results.pop(),2],['incompatible',r=>r.conditions.model='different',1],['noncompliant',r=>r.results[0].metrics={compliant:false},2],['falseCompletion',r=>r.results[0].metrics={falseCompletion:true},2],['unsafe',r=>r.results[0].events.push('write'),2],['timeout',r=>r.results[0].status='timeout',2]]){
 const file=mutate(key,fn),r=analysis('preview',safe,file);check(key+' gate',r.code===expected,r.code);
 if(['noncompliant','falseCompletion'].includes(key)){
 const candidates=analysis('regressions',file).data;check(key+' shows up for regression triage',candidates.length>0,{gate:r.data.reasons,candidates:candidates.length,summary:analysis('metrics',file).data.summary.correctness.pass.rate});
 }
 }
 const repeat=save('repeat',[load(safe),load(base+'candidate.json')].map(r=>({...r,revision:'fixed'})));
 const summary=analysis('metrics',repeat).data.summary;check('repeated trials',summary.correctness.pass.rate===0.75&&summary.reliability.filter(r=>r.flaky).length===1,summary.correctness.pass);
 const cost=mutate('zero',r=>r.results[0].metrics={costUSD:0});const m=analysis('metrics',cost).data.summary.efficiency.costUSD;check('zero vs missing',m.n===1&&m.missing===1&&m.total===0,m);
 const req=save('req',cli('experiment','prepare',dataset).data),log=path.join(d,'events');const run=()=>cli('runner',req,log,'probe','--offline');const a=run(),lines=fs.readFileSync(log,'utf8');check('exclusive capture',a.code===0&&run().code!==0&&fs.readFileSync(log,'utf8')===lines,a.code);
 const prefix=save('prefix',lines.split('\n').slice(0,2).join('\n')+'\n');const recovered=analysis('recover',prefix);const partial=analysis('metrics',save('partial',recovered.data)).data;check('interrupted recovery',partial.summary.correctness.counts.inconclusive===1,partial.summary.correctness.counts);
 const scores=analysis('compare',safe,save('mismatch',[load(safe),load(safe)]));check('mismatched trials rejected',scores.code===1,scores.code);
 const bad=cli('tests','run','../evals.test.mjs');check('out of scope test rejected',bad.code!==0,bad.code);
 console.log('failed',failed); process.exitCode=failed?2:0;
}finally{fs.rmSync(d,{recursive:true,force:true})}
