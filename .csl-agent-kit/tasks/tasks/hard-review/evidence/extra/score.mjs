import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {cases,witness} from './cases.mjs';
const sessions=new Set(),out=[],timings=[];const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const models={astra:'codex/gpt-6.3-astra',flash:'opencode-go/deepseek-v4.1-flash',luna:'codex/gpt-5.6-luna'};
for(const c of cases){const {before,after,changed}=await witness(c);const truth=[0,1,2].filter(i=>changed[i].length);
 const ok=f=>f.n>=0&&f.n<=c.max&&f.before===before[f.n][f.slot]&&f.after===after[f.n][f.slot]&&f.before!==f.after;
 for(const [model,id] of Object.entries(models))for(const k of ['A','C','AB']){
 const path=`${model}-${c.id}-${k}.json`;if(process.argv[2]==='partial'&&!fs.existsSync(path))continue;const r=JSON.parse(fs.readFileSync(path));assert(r.id===c.id&&r.k===k&&r.arms.map(a=>a.method).join('')===k);
 for(const a of [...r.arms,r.retry,r.v].filter(Boolean)){assert(a.model===id&&!sessions.has(a.sessionId)&&a.start>=r.start&&a.end<=r.end);sessions.add(a.sessionId);assert.equal(a.hash,hash(a.method==='V'?{...c.input,slots:a.slots,claims:r.arms.map(z=>z.rows)}:c.input));if(a.rows)assert.deepEqual(a.rows,JSON.parse(a.text.replace(/^```(?:json)?\s*|\s*```$/g,'')).findings)}
 function add(plan,fs,end){const rows=fs||[],hits=rows.filter(ok).length,wrong=rows.length-hits,fp=rows.filter(f=>!truth.includes(f.slot)).length;assert.equal(rows.length,new Set(rows.map(f=>f.slot)).size);
 out.push({model,plan,project:c.name,id:c.id,truth:truth.join('')||'-',claims:rows.map(f=>f.slot).sort().join('')||'-',exact:+(!!fs&&hits===truth.length&&!wrong),position:+(!!fs&&rows.length===truth.length&&!fp),hits,wrong,fp,invalid:+!fs,ms:end-r.start})}
 const [a,b]=r.arms;if(!b){add(k,a.rows||r.retry?.rows,r.end);continue}
 assert(Math.max(a.start,b.start)<Math.min(a.end,b.end));const first=[a,b].filter(x=>x.rows).sort((x,y)=>x.end-y.end)[0]||r.retry;add('first',first?.rows,first?.end||r.end);
 const left=a.rows||r.retry?.rows,right=b.rows||r.retry?.rows;
 if(!left||!right){timings.push({model,id:c.id,v:!!r.v,retry:!!r.retry});for(const p of ['union','verify','replay'])add(p,null,r.end);continue}
 const pool=[...left,...right],unique=arr=>arr.filter((x,i)=>arr.findIndex(y=>y.slot===x.slot)===i),u=unique(pool);const t=r.retry?r.end:r.first;add('union',u,t);const slots=u.filter(f=>pool.filter(x=>x.slot===f.slot).length===1).map(f=>f.slot).sort();
 if(!r.retry)assert.deepEqual(slots,r.v?.slots||[]);
 add('verify',r.v?(r.v.rows?[...u.filter(x=>!slots.includes(x.slot)),...r.v.rows]:null):(r.retry&&slots.length?null:u),r.end);
 add('replay',unique(pool.filter(ok)),t);timings.push({model,id:c.id,v:!!r.v,retry:!!r.retry});
 }}
for(const model of Object.keys(models))for(const p of ['A','C','first','union','verify','replay']){const s=out.filter(x=>x.model===model&&x.plan===p);if(!s.length)continue;const q=s.map(x=>x.ms).sort((a,b)=>a-b);console.log(model,p,s.length,...['exact','position','hits','wrong','fp','invalid'].map(k=>s.reduce((n,x)=>n+x[k],0)),...[.5,.95].map(f=>(q[Math.ceil(f*q.length)-1]/1000).toFixed(2)))}
if(process.argv[2]!=='partial'){assert.equal(out.length,cases.length*18);fs.writeFileSync('scores.csv',[Object.keys(out[0]),...out.map(x=>Object.values(x))].map(a=>a.join(',')).join('\n')+'\n');console.log('requests',sessions.size,'V',timings.filter(x=>x.v).length,'retryAB',timings.filter(x=>x.retry).length)}
