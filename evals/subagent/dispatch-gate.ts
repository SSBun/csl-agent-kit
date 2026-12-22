import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import subagents from '../../pi/extensions/csl-subagent.ts';

// Trusted evaluation host only. The RPC host checks readiness before sending any prompt.
export default function dispatchGate(pi: ExtensionAPI) {
  const home = process.env.CSL_AGENT_KIT_HOME;
  if (!home || realpathSync(process.cwd()) !== realpathSync(join(home,'case'))) throw Error('Missing isolated case');
  const { files, snapshot, model, limit, childLimit, cap } = JSON.parse(readFileSync(join(home,'policy.json'),'utf8'));
  const allowed = new Set<string>(files);
  // Child workspace tools call the host reader with a resolved absolute path.
  const readable = new Set([...allowed, ...[...allowed].map(file=>realpathSync(join(home,'case',file)))]);
  const tools = ['read', ...['spawn','wait','list','reply','send_message','reconcile'].map(n=>'csl_subagent_'+n)];
  const denied = {block:true as const,reason:'Outside the read-only benchmark scope'};
  let tokens = 0, count = 0;
  subagents(pi);
  pi.on('tool_call', event => {
    const a = event.input as Record<string,unknown>;
    if (!tools.includes(event.toolName)) return denied;
    if (event.toolName === 'read') return typeof a.path === 'string' && readable.has(a.path) ? undefined : denied;
    if (event.toolName === 'csl_subagent_reply' && a.decision !== 'answer' && a.decision !== 'deny') return denied;
    if (event.toolName === 'csl_subagent_send_message' && (!a.runId || a.agentId || a.mode === 'follow_up')) return denied;
    if (event.toolName !== 'csl_subagent_spawn') return;
    const paths = a.files ?? [];
    if (++count > cap || a.directories !== undefined || !Array.isArray(paths) || paths.some(p=>!allowed.has(p)) ||
        a.maxTokens !== childLimit || a.maxTurns !== 20 || a.timeoutMs !== 180000) return denied;
    if (a.role === 'reviewer') {
      const r = a.input as Record<string,unknown> | undefined;
      if (!snapshot || r?.mode !== 'task' || r.snapshot !== snapshot || r.taskId !== 'dispatch-case' ||
          r.materials !== undefined || new Set(paths).size !== allowed.size) return denied;
    } else if (!['analysis','explorer'].includes(String(a.role ?? 'analysis')) || a.input !== undefined) return denied;
  });
  pi.on('message_end', ({message},ctx) => {
    if (message.role !== 'assistant') return;
    tokens += message.usage.totalTokens;
    if (tokens >= limit) {
      writeFileSync(join(home,'exhausted'),'1');
      ctx.abort();
    }
  });
  pi.on('before_agent_start', event => ({systemPrompt: event.systemPrompt +
    `\nRead-only benchmark. Only read the following exact relative files: ${JSON.stringify(files)}. No directories or extra grants. ` +
    `Use at most ${cap} runs. Each spawn MUST specify maxTokens=${childLimit}, maxTurns=20, timeoutMs=180000. ` +
    'Use analysis or explorer with no input object. Collect every run via wait. Never use follow_up. ' +
    (snapshot ? `For the final independent Reviewer supply all files and input ${JSON.stringify({mode:'task',taskId:'dispatch-case',snapshot})}.` : 'No reviewer is available.')}));
  pi.on('session_start', (_event,ctx) => {
    if (!ctx.model || `${ctx.model.provider}/${ctx.model.id}` !== model || pi.getThinkingLevel() !== 'low') return;
    if (pi.getActiveTools().sort().join() !== tools.sort().join()) return;
    writeFileSync(join(home,'ready'),'1',{flag:'wx'});
  });
}
