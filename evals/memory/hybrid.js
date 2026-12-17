'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {hash}=require('../../bin/memory/formation/queue');
const {runMemory}=require('../../bin/memory/core');
const groups={...require('./retrieval-cases'),unseen:require('./hybrid-unseen')};
const modes=['fts5','vector','hybrid','rerank'];
const [action,file]=process.argv.slice(2);
const design={cases:hash(groups),scorer:hash(fs.readFileSync(__filename,'utf8')),modes};
const lock=path.join(__dirname,'hybrid-design.json');
if(action==='freeze'){fs.writeFileSync(lock,JSON.stringify(design,null,2)+'\n',{flag:'wx'});process.exit();}
assert.deepEqual(JSON.parse(fs.readFileSync(lock)),design);
function score(rows,suite,mode){
  const tests=rows.filter(r=>r.suite===suite&&r.mode===mode);
  assert.deepEqual(tests.map(t=>[t.family,t.query,t.expected]),groups[suite].flatMap(([family,,qs])=>qs.map(([q,e])=>[family,q,e])));
  let returned=0,hits=0,recall=0,mrr=0,ndcg=0,positive=0,fp=0,stale=0,dup=0;
  const latency=[],misses=[];
  for(const t of tests){
    latency.push(t.ms);let h=0,dcg=0;const seen=new Set();
    for(const [i,x] of t.items.entries()){
      returned++;assert(!['inactive','foreign','user','expired'].includes(x.label));
      if(x.label==='stale')stale++;if(seen.has(x.label))dup++;
      if(!x.cut&&t.expected.includes(x.label)&&!seen.has(x.label)){
        if(!h)mrr+=1/(i+1);h++;hits++;dcg+=1/Math.log2(i+2);
      }
      seen.add(x.label);
    }
    if(t.expected.length){positive++;recall+=h/t.expected.length;ndcg+=dcg/t.expected.reduce((s,_,i)=>s+1/Math.log2(i+2),0);if(h<t.expected.length)misses.push(t.query);}
    else if(t.items.length)fp++;
  }
  return {suite,mode,positive,hits,returned,recall:recall/positive,precision:returned?hits/returned:null,mrr:mrr/positive,ndcg:ndcg/positive,negative:tests.length-positive,fp,stale,dup,p95:latency.sort((a,b)=>a-b)[Math.ceil(latency.length*.95)-1],misses};
}
function summary(data){assert.deepEqual(data.design,design);return data.suites.flatMap(s=>modes.map(m=>score(data.rows,s,m)));}
if(action==='score'){const data=JSON.parse(fs.readFileSync(file));assert.deepEqual(data.summary,summary(data));console.table(data.summary.map(({misses,...row})=>row));process.exit();}
assert(['dev','final'].includes(action)&&!fs.existsSync(file));
const root=fs.mkdtempSync(path.join(os.tmpdir(),'hybrid-bench-'));
process.env.CSL_AGENT_KIT_HOME=path.join(root,'store');
for(const k of Object.keys(process.env))if(k.startsWith('GIT_'))delete process.env[k];
const code={};for(const f of ['core.js','retrieval.js','providers/local.js','providers/qwen_local.py'])code[f]=hash(fs.readFileSync(path.resolve(__dirname,'../../bin/memory',f),'utf8'));
const data={design,code,suites:action==='dev'?['regression','holdout']:['unseen'],builds:[],rows:[]};
try{
  for(const suite of data.suites)for(const [family,docs,queries] of groups[suite]){
    const workspace=path.join(root,family),foreign=workspace+'-other';
    const run=(op,input,dir=workspace)=>runMemory(op,input,{workspace:dir}).data;
    for(const dir of [workspace,foreign]){fs.mkdirSync(dir);run('init',{},dir);}
    const labels=new Map();
    [...docs,...['foreign','user','inactive'].map(label=>[label,docs[0][1]+' '+label])].forEach(([label,content,metadata],i)=>{
      const m=run('remember',{content,metadata,scope:{kind:label==='user'?'user':'project'},basis:label==='inactive'?'inferred':'observed',sources:[{type:'task',uri:`fixture-${i}`}],idempotencyKey:`${family}-${i}`},label==='foreign'?foreign:workspace).memory;
      labels.set(m.id,label);
    });
    const start=performance.now();const {count,model,bytes}=run('reindex',{});
    data.builds.push({family,count,model,bytes,ms:performance.now()-start});
    for(const [query,expected,context,maxChars=2000] of queries)for(const mode of modes){
      const t=performance.now();
      const response=run('retrieve',{query,search:mode,includeUser:false,budget:{maxItems:3,maxChars,maxOutputBytes:4096},...(context?{context}:{})});
      const ms=performance.now()-t;
      assert.equal(response.search,mode,`${family}: ${response.fallback}`);
      assert(!response.fallback);assert(response.items.length<=3&&response.items.reduce((n,x)=>n+x.content.length,0)<=maxChars);
      assert(Buffer.byteLength(JSON.stringify({apiVersion:1,ok:true,data:response})+'\n')<=4096);
      const items=response.items.map(x=>({label:labels.get(x.id)||'foreign',score:x.score,cut:!!x.contentTruncated,reason:x.reason}));
      data.rows.push({suite,family,query,expected,mode,items,ms});
    }
  }
  data.summary=summary(data);fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
  console.table(data.summary.map(({misses,...row})=>row));
}finally{fs.rmSync(root,{recursive:true,force:true});}
