'use strict';
const fs=require('node:fs'),path=require('node:path');
const {setup,isolate,budget}=require('./multi-store');
const groups=require('./selection-cases');
const [root,file,stage]=process.argv.slice(2);
isolate(root);
const rows=[];
for(const [g,group] of groups.entries()){
  const search=setup(root,group);
  for(const [i,[request,short,expected]] of group.tasks.entries()){
    const id=g*5+i, full=`${group.name} ${request}`;
    const gold=[...new Set(Object.values(expected).map(v=>v[1]).filter(v=>v!==undefined))];
    const arms={A:{query:short},B:{query:full}};
    // Development decomposition uses the requested field names, never values.
    const fields=Object.keys(expected).map(k=>short+' '+k);
    if(stage==='dev'){
      arms.two={query:full,queries:fields.slice(0,1)};
      arms.four={query:fields[0],queries:fields.slice(1)};
      arms.rrf={...arms.four,fusion:'rrf'};
    }
    for(const [arm,input] of Object.entries(arms)){
      const {ids,ms}=search(input);
      const row={id,arm,ids,ms,gold,hits:gold.filter(k=>ids.includes(k)).length};
      if(arm==='A'){
        const wide={...budget,maxItems:50};
        row.lexical=search({...input,search:'fts5'},wide).ids;
        row.vector=search({...input,search:'vector'},wide).ids;
        row.fused=search(input,wide).ids;
      }
      rows.push(row);
    }
  }
}
fs.writeFileSync(file,JSON.stringify(rows,null,2)+'\n',{flag:'wx'});
for(const arm of new Set(rows.map(r=>r.arm))){const a=rows.filter(r=>r.arm===arm&&r.gold.length);console.log(arm,a.reduce((n,r)=>n+r.hits,0),a.filter(r=>r.hits===r.gold.length).length);}
