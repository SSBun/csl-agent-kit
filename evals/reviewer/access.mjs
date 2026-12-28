// Exercise the actual Reviewer extension with a scripted, offline model.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fauxRegistry } from '../faux-registry.mjs';
import { fauxAssistantMessage as answer, fauxToolCall } from '@earendil-works/pi-ai';
import { Value } from 'typebox/value';
import extension from '../../pi/extensions/csl-subagent.ts';
import { store } from '../../pi/lib/task-store.ts';

const root = realpathSync(mkdtempSync(join(tmpdir(), 'review-access-')));
process.env.CSL_AGENT_KIT_HOME = join(root, 'settings');
const registry = fauxRegistry();
const model = registry.getModel();
const tools = new Map();
const hooks = new Map();
const packets = [];
let secretReads = 0;
const ctx = {
  cwd: root, model, modelRegistry: registry, isIdle: () => false,
  sessionManager: { getSessionId: () => 'review-fixture', getSessionFile: () => undefined },
  tools: [{name:'read'}, {name:'bash'}, {name:'memory'}, {name:'mcp'}],
  async executeTool(name,{path,offset=1,limit=120}) {
    assert.equal(name,'read');
    assert.ok(path.startsWith(root+'/'));
    if (path.endsWith('/secret.mjs')) secretReads++;
    const lines=readFileSync(path,'utf8').split('\n');
    return {result:{content:[{type:'text',text:lines.slice(offset-1,offset-1+limit).join('\n')}]}};
  },
};
extension({registerTool:t=>tools.set(t.name,t),on:(name,fn)=>hooks.set(name,fn),registerCommand(){}, getSettings:()=>({}),getThinkingLevel:()=> 'off'});
async function invoke(name,args) {
  const t=tools.get(`csl_subagent_${name}`);
  assert.ok(Value.Check(t.parameters,args));
  return (await t.execute(randomUUID(),args,undefined,undefined,ctx)).details;
}
const use=(name,args)=>answer([fauxToolCall(name,args)],{stopReason:'toolUse'});
const statement=JSON.stringify({outcome:'no blocking findings',findings:[],risks:[],previous:[],
  evidence:[{requirement:'Follow the caller',location:'caller.mjs',observed:'Caller was read'}], authorEvidence:'Separate material',limits:'Synthetic fixture'});
const call=(op, input)=>store(root,op,'task','check',input);
const materials=[{file:'context.md',kind:'author-evidence'}];

async function review(input, drift = false) {
  registry.setResponses([
    context=>{
      packets.push(JSON.stringify(context.messages));
      return use('read',{file:input.mode==='task'?'product.mjs':'candidate.mjs'});
    },
    use('read',{file:'caller.mjs'}),
    context=>{
      assert.match(JSON.stringify(context.messages.at(-1)),/CALLER_MARKER/);
      if (drift) writeFileSync(join(root,'caller.mjs'),'CHANGED_AFTER_READ');
      return answer(statement);
    },
  ]);
  const {runId}=await invoke('spawn',{role:'reviewer',task:'Read the whole result and verify the caller', files:[...(input.mode==='task'?['product.mjs']:[]),'context.md'],input:{...input,materials}});
  const done=await invoke('wait',{runId});
  if (drift) {
    assert.equal(done.status,'failed');
    assert.match(done.error,/stale/);
    return;
  }
  assert.equal(done.status,'completed',done.output??done.error);
  const result=JSON.parse(done.output);
  if (input.mode === 'task') {
    assert.equal(result.workspaceEvidence, undefined);
    assert.equal(result.outcome, 'no blocking findings');
  } else assert.deepEqual(new Set(result.workspaceEvidence.map(item=>item.file)),new Set(['context.md','caller.mjs']));
  return result;
}

try {
  writeFileSync(join(root,'context.md'),'AUTHORIZED_MATERIAL');
  writeFileSync(join(root,'caller.mjs'),'CALLER_MARKER');
  writeFileSync(join(root,'secret.mjs'),'PRIVATE_MARKER');
  writeFileSync(join(root,'product.mjs'),'export const value = 3;\n');
  call('init');
  call('create',{title:'Fixture',steps:[],atomicReason:'Verify one caller',targets:[{id:'t1',description:'Verify the caller'}]});
  call('start',{expected:1});
  call('result',{expected:2,targetId:'t1',evidence:'Author observed result'});
  const checked=call('assess',{expected:3,required:true,reason:'Fixture',files:['product.mjs']});
  const assessed={mode:'task',taskId:'check',snapshot:checked.review.snapshot};
  await assert.rejects(invoke('spawn',{role:'reviewer',task:'Verify the caller',files:['product.mjs'],
    input:{...assessed,materials:[{file:'../secret.mjs',kind:'reference'}]}}),/scope|workspace path|path|denied/i);
  const result=await review(assessed);
  assert.equal(call('context').review.status,'pending');
  assert.equal(call('context').review.feedback.runId,result.runId);
  const taskBefore=call('context').version;

  registry.setResponses([use('write',{file:'candidate.mjs',content:'export const value = 3;\n'}),answer('Worker completed')]);
  const worker=await invoke('spawn',{role:'worker',task:'Draft a candidate',input:{permissions:{create:['candidate.mjs']}}});
  const {id,revision,digest}= (await invoke('wait',{runId:worker.runId})).changeSet;
  await review({mode:'candidate',ref:{id,revision,digest}});
  assert.equal(call('context').version,taskBefore);
  for (const packet of packets) {
    assert.match(packet,/AUTHORIZED_MATERIAL/);
    assert.doesNotMatch(packet,/PRIVATE_MARKER|CALLER_MARKER/);
  }
  await review({mode:'candidate',ref:{id,revision,digest}}, true);
  assert.equal(secretReads,0);
  console.log('Candidate and Task Reviewer received labeled materials, read the project caller, rejected path traversal and preserved separate review state.');
} finally {rmSync(root,{recursive:true,force:true});}
