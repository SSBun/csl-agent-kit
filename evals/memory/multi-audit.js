'use strict';
// Post-hoc retrieval diagnostics only. Never replace the frozen answers or scores.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {setup,isolate}=require('./multi-store');
const groups=require('./multi-cases');
const {rows}=require('./multi-results.json');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'multi-audit-'));
isolate(root);
try{
  const mixed=[];
  for(const [g,group] of groups.entries()){
    const rejected=rows.filter(r=>Math.floor(r.id/8)===g&&r.plan?.invalid);
    if(!rejected.length)continue;
    const search=setup(root,group);
    for(const r of rejected){
      const [query,...queries]=r.plan.value;
      const gold=Object.values(group.tasks[r.id%8][2]).map(v=>v[1]).filter(i=>i!==undefined);
      const count=ids=>gold.filter(i=>ids.includes(i)).length;
      mixed.push({id:r.id,needed:gold.length,original:count(r.ids),fallbackReplay:count(search(r.request).ids),rawReplay:count(search({query,queries}).ids)});
    }
  }
  const profiles={};
  for(const arm of 'ABC'){
    const counts=rows.filter(r=>r.arm===arm).map(r=>{
      const g=Math.floor(r.id/8),group=groups[g],profile=group.tasks[r.id%8][1]+' ';
      return r.ids.filter(i=>group.docs[i][1].startsWith(profile)).length;
    });
    profiles[arm]={allNine:counts.filter(n=>n===9).length,mean:counts.reduce((a,b)=>a+b,0)/counts.length};
  }
  console.log(JSON.stringify({mixed,profiles},null,2));
}finally{fs.rmSync(root,{recursive:true,force:true});}
