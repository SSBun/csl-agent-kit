const {execFileSync}=require('node:child_process');
const cli=(...args)=>JSON.parse(execFileSync(process.execPath,['evals/scripts/evals.js',...args],{maxBuffer:32*1024*1024}));
const {suites}=cli('suite','validate');
for(const suite of suites){
  const spec=cli('suite','contract',suite.id),blind=cli('suite','prepare',suite.id);
  const ids=new Set(spec.cases.map(x=>x.request));
  if(spec.digest!==suite.digest||blind.digest!==spec.digest||ids.size!==suite.count||spec.gate!=='report-only')throw Error(suite.id);
  for(const row of blind.requests){
    if(!ids.delete(row.request)||Object.keys(row).sort().join()!=='input,request')throw Error('request');
  }
  const forbidden=/"(key|oracle|expected|failIf|labels|tags|bucket|caseId|allowedDecisions|preferredDecision|family|trigger)":/;
  if(ids.size||forbidden.test(JSON.stringify(blind)))throw Error('blind '+suite.id);
  console.log(suite.id,suite.split,suite.count,suite.labels,suite.digest,'complete matching ids, no forbidden keys');
}
console.log('total',suites.reduce((n,s)=>n+s.count,0));
const hold=cli('suite','contract','memory','holdout'),blind=cli('suite','prepare','memory','holdout');
const ids=new Set(hold.cases.map(row=>row.request));
if(ids.size!==17||hold.digest!==blind.digest||hold.digest===suites.find(s=>s.id==='memory').digest||blind.requests.some(r=>!ids.delete(r.request))||ids.size||/"(oracle|labels|expected|key)":/.test(JSON.stringify(blind)))throw Error('holdout');
console.log('holdout',blind.requests.length,blind.digest,'unique and isolated');
