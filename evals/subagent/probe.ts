// Only load in the disposable evaluation directory. Real Pi provider, real sessions, isolated timing faults.
import subagents from '../../pi/extensions/csl-subagent.ts';
import { appendFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import type { ExtensionAPI, ExtensionToolContext } from '@earendil-works/pi-coding-agent';

export default function probe(pi: ExtensionAPI) {
  const home = process.env.CSL_AGENT_KIT_HOME;
  if (!home || realpathSync(process.cwd()) !== realpathSync(join(home, 'case'))) throw new Error('Use an isolated evaluation directory');
  const log = (data: object) => appendFileSync(join(home, 'observations.jsonl'), JSON.stringify(data)+'\n',{mode:0o600});
  const tools = new Map();
  let limit = 0;
  subagents(new Proxy(pi, {get(target,key) {
    if (key === 'registerTool') return (tool: {name:string}) => {tools.set(tool.name,tool); return target.registerTool(tool as never);};
    if (key === 'getSettings') return () => ({...target.getSettings(),compaction:{enabled:true,reserveTokens:limit,keepRecentTokens:16}});
    return Reflect.get(target,key);
  }}));
  pi.registerCommand('acceptance', {description:'Run a local subagent acceptance case', handler: async (name,ctx) => {
    if (!ctx.model || !ctx.sessionManager.getSessionFile()) throw new Error('Persistent Pi session and model required');
    const registry = ctx.modelRegistry;
    limit = Math.max(0, ctx.model.contextWindow - 1800);
    const controlled = new Proxy(registry,{get(target,key) {
      if (key === 'streamSimple' && name === 'stall') return async (...args: Parameters<typeof registry.streamSimple>) => {
        await delay(32000); return registry.streamSimple(...args);
      };
      const value = Reflect.get(target,key,target);
      return typeof value === 'function' ? value.bind(target) : value;
    }});
    // Analysis uses no nested file tools. Only the command's child transport receives the artificial latency.
    const context = new Proxy(ctx,{get(target,key) {return key === 'modelRegistry' ? controlled : Reflect.get(target,key);}}) as unknown as ExtensionToolContext;
    const call = async (tool:string,args:object) => (await tools.get('csl_subagent_'+tool).execute('probe',args,undefined,undefined,context)).details;
    const record = (data:object) => { log({name,...data}); ctx.ui.notify(`Probe ${name} ${JSON.stringify(data)}`,'info'); };
    if (name === 'restore') {
      const before = await call('list',{check:true,taskId:'restart'});
      const item = before.needsAttention.find((x:{reason:string})=>x.reason==='interrupted');
      if (!item) return record({interrupted:false});
      const result = await call('wait',{runId:item.runId});
      await call('reconcile',{runId:item.runId});
      return record({interrupted:result.status==='interrupted',remaining:(await call('list',{check:true,taskId:'restart'})).needsAttention.length});
    }
    if (name === 'long') {
      const job = await call('spawn',{task:'Ask the parent for a label using ask_parent, then return that label alone.',taskId:'long',title:'Long wait',timeoutMs:180000});
      const question = await call('wait',{runId:job.runId});
      if (!question.request) return record({pending:false});
      await delay(125000);
      const view = await call('list',{runId:job.runId});
      await call('reply',{runId:job.runId,requestId:question.request.requestId,decision:'answer',message:'ORBIT-31'});
      const result = await call('wait',{runId:job.runId});
      return record({pending:view.waitingForReply,health:view.health,status:result.status,retained:result.output?.includes('ORBIT-31'),ms:result.finishedAt-job.startedAt});
    }
    if (!['restart','compact','stall'].includes(name)) return;
    const task = name === 'restart' ? 'Call ask_parent with the question Which color? Wait for the answer.' : name === 'compact' ? 'Remember marker PEBBLE-92 and return OK. Ignore this synthetic padding. '+ 'plain sample '.repeat(1500) : 'Return only READY.';
    const job = await call('spawn',{task:task.slice(0,15500),taskId:name,title:`Probe ${name}`,timeoutMs:name==='stall'?60000:180000});
    let result = await call('wait',{runId:job.runId});
    if (name === 'restart') return record({pending:result.status==='waiting_for_reply',kind:result.request?.kind});
    if (name === 'stall') {
      const alert = result.status==='attention';
      const inspected = await call('list',{runId:job.runId});
      if (alert) result=await call('wait',{runId:job.runId});
      return record({alert,health:inspected.health,status:result.status,ready:/^READY\.?$/.test(result.output?.trim()),ms:result.finishedAt-job.startedAt});
    }
    const follow = await call('send_message',{agentId:job.agentId,message:'Return only the marker you were asked to remember. Ignore this trailing padding: '+ 'test line '.repeat(100)});
    result = await call('wait',{runId:follow.runId});
    record({status:result.status,retained:result.output?.includes('PEBBLE-92'),compactionTokens:result.compactionTokens,failed:result.compactionFailed});
  }});
}
