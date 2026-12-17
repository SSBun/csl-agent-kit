"use strict";

const fs = require('node:fs');
const { createHash, randomUUID } = require('node:crypto');
const hash = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const instruction = 'Answer the supplied evaluation request with a single JSON object. Use only supplied inputs. Do not include private reasoning.';

// The live path receives only projected requests. No filesystem, shell, or session tools.
async function run([input, output, ...flags]) {
  const [revision, ...mode] = flags;
  const live = mode[0] === '--live';
  if (!input || !output || !revision?.trim() || revision.startsWith('-') || (live ? mode.length !== 3 || !mode[1] || !mode[2] : mode.length !== 1 || mode[0] !== '--offline')) {
    throw Error('Expected runner <prepared.json> <new.jsonl> <revision> --offline | --live <provider> <model>');
  }
  const packet = JSON.parse(fs.readFileSync(input, 'utf8'));
  const { digest, requests, shared } = packet;
  if (Object.keys(packet).some(key => !['schema','digest','requests','shared'].includes(key)) ||
      (packet.schema !== undefined && packet.schema !== 'csl-evals-requests/v1') ||
      !/^[0-9a-f]{64}$/.test(digest) || !Array.isArray(requests) || !requests.length || requests.length > 500 ||
      new Set(requests.map(r => r.request)).size !== requests.length || requests.some(r => !/^[0-9a-f]{64}$/.test(r.request) ||
        !Object.hasOwn(r, 'input') || Object.keys(r).length !== 2) || packet.cases || (shared && Object.keys(shared).some(k => !['protocol','protocolHash'].includes(k)))) {
    throw Error('Use prepared E1 or E2 requests only');
  }
  const { Agent } = await import('@earendil-works/pi-agent-core');
  const ai = await import('@earendil-works/pi-ai');
  const runtime = live ? await (await import('@earendil-works/pi-coding-agent')).ModelRuntime.create() : ai.createFauxCore({});
  const model = live ? runtime.getModel(mode[1], mode[2]) : runtime.getModel();
  if (!model) throw Error('Model unavailable');
  const sdk = Object.fromEntries(['pi-agent-core', 'pi-ai', ...(live ? ['pi-coding-agent'] : [])].map(pkg => {
    const name = `@earendil-works/${pkg}`;
    const file = require.resolve.paths(name).map(dir => require('node:path').join(dir, name, 'package.json')).find(f => fs.existsSync(f));
    if (!file) throw Error('Missing Pi package metadata');
    return [pkg, JSON.parse(fs.readFileSync(file, 'utf8')).version];
  }));
  const fd = fs.openSync(output, 'wx', 0o600);
  const save = record => { fs.writeFileSync(fd, JSON.stringify(record) + '\n'); fs.fsyncSync(fd); };
  let errors = 0;
  try {
    save({ schema: 'csl-capture/v1', mode: live ? 'observed' : 'synthetic', digest, packetHash: hash(packet),
      revision, sdk, scorer: packet.schema ? null : createHash('sha256').update(fs.readFileSync(require.resolve('./experiment'))).digest('hex'),
      model: live ? mode.slice(1) : ['faux'], thinking: 'off', instructionHash: hash(instruction), count: requests.length });
    for (const { request, input } of requests) {
      const events = [], sessionId = randomUUID();
      const started = Date.now();
      let calls = 0, expired = false;
      if (!live) runtime.setResponses([ai.fauxAssistantMessage('{"offline":true}')]);
      const agent = new Agent({ initialState: { model, thinkingLevel: 'off', systemPrompt: instruction, messages: [], tools: [] },
        streamFn: (m, context, options) => {
          if (++calls > 1) throw Error('Call limit');
          return runtime.streamSimple(m, context, { ...options, sessionId, maxTokens: 2048, maxRetries: 0 });
        } });
      const unsubscribe = agent.subscribe(e => { if (['agent_start','agent_end','turn_start','turn_end'].includes(e.type)) events.push(e.type); });
      const timer = setTimeout(() => { expired = true; agent.abort(); }, 60000);
      const metrics = {};
      let status = 'error', actual;
      try {
        await agent.prompt(JSON.stringify({ shared, input }));
        const last = agent.state.messages.at(-1);
        if (last?.role === 'assistant') {
          if (live && last.usage) {
            const { input, output, cacheRead, cacheWrite, cost } = last.usage;
            Object.assign(metrics, { input, output, cacheRead, cacheWrite, costUSD: cost?.total > 0 ? cost.total : undefined });
          }
          if (last.stopReason === 'stop') {
            status = 'invalid';
            const value = JSON.parse(last.content.filter(c => c.type === 'text').map(c => c.text).join(''));
            if (value && typeof value === 'object' && !Array.isArray(value)) { actual = value; status = 'completed'; }
          }
        }
      } catch { /* Never record provider errors, reasoning blocks or raw invalid replies. */ }
      finally { clearTimeout(timer); unsubscribe(); }
      if (expired) { status = 'timeout'; actual = undefined; }
      if (status !== 'completed') errors++;
      save({ request, status, actual, events, metrics: { ...metrics, durationMs: Date.now() - started, modelCalls: calls, toolCalls: 0 } });
    }
  } finally { fs.closeSync(fd); }
  return { passed: errors === 0, captured: requests.length, errors, mode: live ? 'observed' : 'synthetic' };
}
module.exports = { run };
