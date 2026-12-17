'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const sets=require('./retrieval-cases');
const hash=require('../../bin/memory/formation/queue').hash;
const [mode,suite,file]=process.argv.slice(2);
const lock=path.join(__dirname,'retrieval-design.json');
const protocol={sets:hash(sets),runner:hash(fs.readFileSync(__filename,'utf8'))};
if(mode==='freeze'){fs.writeFileSync(lock,JSON.stringify(protocol,null,2)+'\n',{flag:'wx'});process.exit();}
assert.deepEqual(JSON.parse(fs.readFileSync(lock)),protocol);
function score(rows){
  let recall=0,mrr=0,positive=0,returned=0,hits=0,duplicates=0,stale=0,falseQueries=0,leaks=0,useful=0,chars=0;
  for(const {expected,items} of rows){
    const seen=new Set();let n=0;
    for(const [i,x] of items.entries()){
      returned++;chars+=x.size;
      if(seen.has(x.label)) duplicates++;
      if(x.label==='stale') stale++;
      if(['expired','foreign','user','inactive'].includes(x.label))leaks++;
      if(expected.includes(x.label)&&!seen.has(x.label)&&!x.cut){if(!n)mrr+=1/(1+i);n++;hits++;useful+=x.size;}
      seen.add(x.label);
    }
    if(expected.length){positive++;recall+=n/expected.length;}else if(items.length)falseQueries++;
  }
  return {count:rows.length,positive,returned,hits,recall:recall/positive,mrr:mrr/positive,precisionAt3:hits/(3*positive),actualPrecision:hits/returned,duplicates,stale,falseQueries,leaks,chars,useful,charEfficiency:useful/chars};
}
if(mode==='compare'){
  const [a,b]=[suite,file].map(f=>JSON.parse(fs.readFileSync(f)));
  assert.equal(a.suite,b.suite);
  for(const r of [a,b]){
    assert.deepEqual(r.protocol,protocol);assert.deepEqual(r.metrics,score(r.rows));
    assert.deepEqual(r.rows.map(x=>[x.family,x.query,x.expected]),sets[r.suite].flatMap(([family,,qs])=>qs.map(([q,e])=>[family,q,e])));
    console.log(r.metrics,r.p95);
  }
  for(const [i,x] of a.rows.entries()){const y=b.rows[i];const labels=r=>r.items.map(v=>v.label+(v.cut?'…':'')).join(',');if(labels(x)!==labels(y))console.log(x.query,labels(x),'->',labels(y));}
  process.exit();
}
assert.equal(mode,'run');assert(!fs.existsSync(file));
const root=fs.mkdtempSync(path.join(os.tmpdir(),'retrieval-paired-'));
process.env.CSL_AGENT_KIT_HOME=path.join(root,'store');
for(const k of Object.keys(process.env))if(k.startsWith('GIT_'))delete process.env[k];
const {runMemory}=require('../../bin/memory/core');
const rows=[],times=[];
try{
  for(const [family,docs,queries] of sets[suite]){
    const workspace=path.join(root,family),foreign=workspace+'-foreign';
    for(const dir of [workspace,foreign]){fs.mkdirSync(dir);runMemory('init',{},{workspace:dir});}
    const ids=new Map();
    function seed([label,content,metadata],i){
      const scope=label==='user'?{kind:'user'}:{kind:'project'};
      const m=runMemory('remember',{scope,content,metadata,basis:label==='inactive'?'inferred':'observed',sources:[{type:'task',uri:`case-${family}-${i}`}],idempotencyKey:`case-${family}-${i}`},{workspace:label==='foreign'?foreign:workspace}).data.memory;
      ids.set(m.id,label);
    }
    [...docs,...['foreign','user','inactive'].map(label=>[label,docs[0][1]+' '+label])].forEach(seed);
    for(const [query,expected,context,maxChars=2000] of queries){
      const input={query,includeUser:false,budget:{maxItems:3,maxChars,maxOutputBytes:4096},...(context?{context}:{})};
      let data;
      for(let i=0;i<4;i++){
        const start=performance.now();data=runMemory('retrieve',input,{workspace}).data;
        if(i)times.push(performance.now()-start);
      }
      const bytes=Buffer.byteLength(JSON.stringify({apiVersion:1,ok:true,data})+'\n');
      assert(bytes<=4096&&data.items.length<=3&&data.items.reduce((n,x)=>n+x.content.length,0)<=maxChars);
      const items=data.items.map(x=>({label:ids.get(x.id)||'foreign',size:x.content.length,cut:!!x.contentTruncated,reason:x.reason,warnings:x.warnings}));
      rows.push({family,query,expected,items,bytes});
    }
  }
  const dir=path.resolve(__dirname,'../../bin/memory');
  const code=Object.fromEntries(fs.readdirSync(dir).filter(f=>/\.(js|sql)$/.test(f)).sort().map(f=>[f,hash(fs.readFileSync(path.join(dir,f),'utf8'))]));
  const report={protocol,suite,code,node:process.version,metrics:score(rows),p95:times.sort((a,b)=>a-b)[Math.ceil(times.length*.95)-1],rows};
  fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
}finally{fs.rmSync(root,{recursive:true,force:true});}
