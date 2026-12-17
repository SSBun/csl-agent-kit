import {createHash} from 'node:crypto';export {witness} from '../cases.mjs';
const specs=[['rebate',2047,
`import {quote} from './core.mjs';import {bands} from './adapter.mjs';export function run(n){return bands(n).map(x=>quote(x))}`,
`import {tiers} from './policy.mjs';export function bands(n){return tiers.map(([r,k,b])=>{let amount=n;for(const f of [997,1023,1008])amount=Math.floor((amount*f+500)/1000);return [amount-amount%k+b,r]})}`,
`export function quote([q,r]){return Math.floor((q*r+500)/1000)}`,
`export function quote([q,r]){const factor=r/1000;return Math.round(q*factor)}`,
['[[125,1,0],[375,1,2],[625,1,7]]','[[145,1,7],[375,1,2],[625,1,7]]','[[145,8,1],[285,1,13],[175,1,19]]','[[145,1,7],[285,1,13],[175,1,19]]'].map(v=>`export const tiers=${v}`)],
['drain',31,
`import {commit} from './core.mjs';import {start} from './adapter.mjs';export async function run(n){const view=[0,0,0];await commit(n,view,start);return Promise.resolve().then(()=>view.slice())}`,
`import {plan} from './policy.mjs';async function send(k,cb){for(let i=0;i<k;i++)await 0;cb()}
export function start(n,i,cb){const [d,p]=plan[i];const job=()=>send(d+((n>>i)&3),cb);return p?Promise.resolve().then(job):job()}`,
`export async function commit(n,v,start){await Promise.all(v.map((_,i)=>start(n,i,()=>v[i]=n+i+1)))}`,
`async function gate(p){return p.finally(()=>Promise.resolve())}
export async function commit(n,v,start){const jobs=v.map((_,i)=>start(n,i,()=>v[i]=n+i+1));const a=(n^(n>>2))%3;await Promise.race([gate(jobs[a]),gate(jobs[(a+1)%3])]);await 0}`,
['[[1,0],[5,1],[6,0]]','[[2,1],[13,1],[8,0]]','[[11,1],[1,0],[12,1]]','[[1,0],[11,1],[14,1]]'].map(v=>`export const plan=${v}`)]];
export const cases=specs.flatMap(([name,max,api,adapter,old,proposed,policies])=>policies.map((policy,i)=>({id:createHash('sha256').update(name+i).digest('hex').slice(0,8),name,max,input:{task:`Review the change of core.mjs. In Node 22, await run(n) from api.mjs must preserve each numeric output slot exactly for every integer n from 0 to ${max} inclusive. Each call is isolated. No other behavior matters.`,source:{'api.mjs':api,'adapter.mjs':adapter,'policy.mjs':policy},old,proposed}})));
