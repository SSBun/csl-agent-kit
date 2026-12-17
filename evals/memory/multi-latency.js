'use strict';
// Warm developer workload. Same four texts for sequential and batch encoding.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {setup,isolate}=require('./multi-store');
const local=require('../../bin/memory/providers/local');
const groups=require('./selection-cases');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'mq-warm-'));
isolate(root);
const families=[
 ['production approval gate','live wave traffic percentage','signature algorithm','error rollback threshold'],
 ['客户交付压缩格式','客户导出编码','客户手机号脱敏','交付链接有效期'],
 ['live ingestion idempotency field','live batch maximum','live quarantine queue','live compression'],
 ['public legal reviewer','public source format','public embargo clock','public logo format']
];
const raw=[];
try{
  const stores=groups.map(g=>setup(root,g));
  for(let i=0;i<24;i++){
    const j=i%4,q=families[j].map(s=>groups[j].name+' '+s),search=stores[j];
    const calls={
      serial:()=>q.map(query=>local.infer('query',query).values[0]),
      batch:()=>local.infer('queries',undefined,q).values,
      one:()=>search({query:q[0]}),
      two:()=>search({query:q[0],queries:q.slice(1,2)}),
      four:()=>search({query:q[0],queries:q.slice(1)}),
      rrf:()=>search({query:q[0],queries:q.slice(1),fusion:'rrf'})
    };
    const keys=Object.keys(calls),order=keys.slice(i%6).concat(keys.slice(0,i%6));
    const times={},values={};
    for(const k of order){const t=performance.now();values[k]=calls[k]();times[k]=+(performance.now()-t).toFixed(2);}
    const similarities=values.serial.map((v,n)=>v.reduce((a,x,k)=>a+x*values.batch[n][k],0));
    const gold=Object.values(groups[j].tasks[1][2]).map(v=>v[1]);
    const hits={};for(const k of keys.slice(2))hits[k]=gold.filter(idx=>values[k].ids.includes(idx)).length;
    raw.push({j,order,times,minCosine:Math.min(...similarities),hits});
  }
  const observed=raw.slice(4);
  const summary={};
  for(const k of Object.keys(observed[0].times)){
    const times=observed.map(r=>r.times[k]).sort((a,b)=>a-b);
    summary[k]={p50:times[9],p95:times[18],hitsOf16:observed[0].hits[k]===undefined?undefined:observed.slice(0,4).reduce((n,r)=>n+r.hits[k],0)};
  }
  console.log(JSON.stringify({summary,minCosine:Math.min(...observed.map(r=>r.minCosine)),raw},null,2));
}finally{fs.rmSync(root,{recursive:true,force:true});}
