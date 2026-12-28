// Run explicitly from the project root. Three live model calls on synthetic inputs only.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
const model = 'opencode-go/deepseek-v4.1-flash';
const cwd = mkdtempSync(join(tmpdir(), 'flash-progress-'));
const rules = ['SKILL.md','references/progress.md'].map(f => readFileSync('skills/meta/task/'+f,'utf8')).join('\n');
const input = '逐项核验编号17536至17635（含两端）的账号，核验结论逐条落库。';
const batches = ['17536、17537 已核验，17537 重复入库，17538 超时。','17538 重试核验成功，17539 已核验，17540 仍待确认。'];
const ask = async q => {
  await delay(2100);
  const s = execFileSync('pi',['-ne','-ns','-nc','-nt','--no-mcp','--no-session','--provider','magpie','--model',model,'--thinking','low','--system-prompt',rules+'\nRespond with just the requested JSON object. The host executes your JSON via CLI.', '-p',q],{cwd,encoding:'utf8',timeout:90000});
  return JSON.parse(s.trim().replace(/^```(?:json)?\s*|\s*```$/g,''));
};
const call = (op,body) => JSON.parse(execFileSync(process.execPath,[resolve('bin/csl-agent-kit.js'),'tasks','--workspace',cwd,op,...(op==='init'?[]:['task','batch']),...(body?['-']:[])],{input:JSON.stringify(body),encoding:'utf8'}));
try {
  call('init');
  const {steps} = await ask(input+' 输入清单已由宿主加载、去重和验证，最终对账、汇总和验收也全部由宿主负责。你的工作范围仅为逐项核验并写入结论。请规划核心处理操作，返回 {"steps":[...]}，每个 step 用 id (lowercase slug)、description 和适用的可选配置。');
  call('create',{title:'Batch',scope:'Synthetic',targets:[{id:'verify',description:input}],steps});
  console.log(JSON.stringify(steps));
  assert.equal(steps.length,1);assert.equal(steps[0].tracking.total,100);
  call('start',{expected:1});call('node',{expected:2,nodeId:steps[0].id,status:'in_progress'});
  const observations=[];
  for(const batch of batches){
    const current=call('context').nodes[0];
    const action=await ask(input+' 当前节点 '+JSON.stringify(current)+' 新的落库结果 '+batch+' 选择本轮动作，返回 {"command":"...","body":{...}}，command 只填 CLI 子命令单词，宿主负责追加 task batch -，body 是可直接提交的命令 JSON。如无需行动则返回 {}。');
    console.log(JSON.stringify(action));
    assert.equal(action.command,'progress');call('progress',action.body);
    const task=call('context');assert.equal(task.version,3);
    observations.push({batch,action,stored:task.nodes[0].progress});
  }
  assert.deepEqual(observations.map(o=>o.stored.completed),[2,4]);
  assert.deepEqual(call('progress-history').progress,observations.map(o=>o.stored).reverse());
  writeFileSync(new URL('flash.json',import.meta.url),JSON.stringify({model,input,steps,observations},null,2)+'\n');
  console.log('PASS',model,observations.map(o=>o.stored.completed));
} finally { rmSync(cwd,{recursive:true,force:true}); }
