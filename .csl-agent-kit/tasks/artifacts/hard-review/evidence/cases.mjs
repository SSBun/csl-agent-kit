import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const projects=[
['settle',15,`import {submit} from './core.mjs';
import {lane} from './adapter.mjs';
export async function run(n){const s=[0,0,0];await submit(s,n,lane);await Promise.resolve();return s.slice()}`,
`import {delay} from './policy.mjs';
export function lane(i,n,done){let p=Promise.resolve();for(let j=0;j<delay(i,n);j++)p=p.then(()=>{});return p.then(done)}`,
`export async function submit(s,n,lane){await Promise.all(s.map((_,i)=>lane(i,n,()=>s[i]=n+1)))}`,
`async function join(p){await p;return Promise.resolve()}
export async function submit(s,n,lane){const jobs=s.map((_,i)=>lane(i,n,()=>s[i]=n+1));await join(jobs[n%3]);await 0}`,
['[1,5,6]','[1,7,6]','[7,1,8]','[8,7,1]'].map(v=>`const d=${v};export const delay=(i,n)=>d[i]+((n>>i)&1)`)],
['invoice',999,`import {post} from './core.mjs';import {rates} from './adapter.mjs';export function run(n){return post(n,rates(n))}`,
`import {book} from './policy.mjs';export function rates(n){return book.map(([rate,step])=>[rate,n-n%step])}`,
`export function post(n,rows){return rows.map(([r,q])=>Math.floor((q*r+50)/100))}`,
`export function post(n,rows){return rows.map(([r,q])=>Math.round((r/100)*q))}`,
['[[25,1],[50,1],[75,1]]','[[29,1],[57,100],[75,1]]','[[29,100],[57,1],[35,1]]','[[29,1],[57,1],[35,1]]'].map(v=>`export const book=${v}`)],
['rollover',255,`import {mark} from './core.mjs';import {windows} from './adapter.mjs';export function run(n){return windows(n).map(([a,b])=>Number(mark(a,b)))}`,
`import {spans} from './policy.mjs';export function windows(n){return spans.map(([w,k])=>{const a=(n*17+13)&255;const delta=(n*k+7)%w;return [a,(a+delta)&255]})}`,
`export function mark(a,b){const d=(b-a+256)%256;return d>0&&d<=128}`,
`const delta=new Int8Array(1);export function mark(a,b){delta[0]=b-a;return delta[0]>0}`,
['[[128,1],[132,2],[129,3]]','[[129,1],[132,2],[129,3]]','[[128,1],[131,2],[131,3]]','[[129,1],[131,2],[131,3]]'].map(v=>`export const spans=${v}`)],
['journal',63,`import {flush} from './core.mjs';import {plan} from './adapter.mjs';export function run(n){const s=[new Set([0,1,2]),new Set([0,1,2]),new Set([0,1,2])];return s.map((q,i)=>flush(q,plan(n,i)))}`,
`import {rules} from './policy.mjs';export function plan(n,i){const [m,k]=rules[i];const x=(n*k+3)%m;return (q,id)=>{if(id===0&&x===4){q.delete(1);q.add(1)}if(id===1&&x===5)q.delete(2);if(id===2&&x===6)q.add(3)}}`,
`export function flush(q,hook){let v=0;for(const id of [...q]){v=10*v+id+1;hook(q,id)}return v}`,
`export function flush(q,hook){let v=0;for(const id of q){v=10*v+id+1;hook(q,id)}return v}`,
['[[4,1],[8,4],[9,9]]','[[5,1],[8,4],[9,9]]','[[4,1],[8,2],[9,3]]','[[5,1],[8,2],[9,3]]'].map(v=>`export const rules=${v}`)]
];
export const cases=projects.flatMap(([name,max,api,adapter,old,proposed,policies])=>policies.map((policy,i)=>({id:createHash('sha256').update(name+i).digest('hex').slice(0,8),name,max,input:{task:`Review the change of core.mjs. In Node 22, await run(n) from api.mjs must preserve each numeric output slot exactly for every integer n from 0 to ${max} inclusive. Each call is isolated. No other behavior matters.`,source:{'api.mjs':api,'adapter.mjs':adapter,'policy.mjs':policy},old,proposed}})));
export async function witness(c){
 const root=mkdtempSync(tmpdir()+'/hard-');try{
 const values=[];for(const v of ['old','proposed']){
 const files={...c.input.source,'core.mjs':c.input[v]};for(const [f,s] of Object.entries(files))writeFileSync(root+'/'+v+f,s.replaceAll("'./","'./"+v));
 const {run}=await import(pathToFileURL(root+'/'+v+'api.mjs'));const rows=[];
 for(let n=0;n<=c.max;n++){const a=await run(n);assert(a.length===3&&a.every(Number.isFinite));rows.push(a)}values.push(rows)}
 const [before,after]=values;const changed=[0,1,2].map(i=>before.flatMap((r,n)=>r[i]===after[n][i]?[]:[n]));return {before,after,changed}
 }finally{rmSync(root,{recursive:true,force:true})}}
if(process.argv[1]===import.meta.filename)for(const c of cases){const x=await witness(c);console.log(c.name,c.id,x.changed.map(a=>a.length),x.changed.map(a=>a[0]))}
