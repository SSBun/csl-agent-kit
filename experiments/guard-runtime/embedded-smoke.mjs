// Run against a Pi installation, without its settings, credentials or user extensions.
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
const host = process.argv[2];
if (!host) throw new Error('Pass the absolute path to the installed Pi dist/index.js');
const sdk = await import(host);
const root = mkdtempSync(join(tmpdir(), 'pi-embedded-'));
process.env.CSL_AGENT_KIT_HOME = root;
writeFileSync(join(root, 'input.txt'), 'Data for Guard');
const scenario = process.argv[4] ?? 'normal';
const rounds = Number(process.argv[3] ?? 2);
const plan = { name: 'Read sample', goal: `Read a sample ${rounds} times`, instruction: 'Read input.txt once', tool: 'read', match: { path: 'input.txt' }, rounds, schedule: { intervalSeconds: 10 } };
if (scenario !== 'normal') plan.noProgressLimit = 1;
let n = 0;
const server = createServer(async (req, res) => {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  const { messages } = JSON.parse(raw);
  const id = 'call_' + ++n;
  const name = n === 1 ? 'guard_manage' : messages.at(-1).role === 'tool' || scenario === 'claim' ? undefined : scenario === 'blocked' ? 'guard_record_progress' : 'read';
  const args = name === 'guard_manage' ? { action: 'create', config: JSON.stringify(plan) } : name === 'guard_record_progress' ? { evidence: 'Cannot confirm previous effects', blocked: true } : { path: scenario === 'missing' ? 'missing.txt' : 'input.txt' };
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  const emit = (delta, finish_reason = null) => res.write('data: ' + JSON.stringify({ id, object: 'chat.completion.chunk', model: 'fixture', created: 1, choices: [{ index: 0, delta, finish_reason }] }) + '\n\n');
  emit(name ? { role: 'assistant', tool_calls: [{ index: 0, id, type: 'function', function: { name, arguments: JSON.stringify(args) } }] } : { role: 'assistant', content: 'Done' });
  emit({}, name ? 'tool_calls' : 'stop');
  res.end('data: [DONE]\n\n');
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let session;
try {
  const modelRuntime = await sdk.ModelRuntime.create({ authPath: join(root, 'auth.json'), modelsPath: null, modelsStorePath: join(root, 'models'), refreshOnCreate: false });
  modelRuntime.registerProvider('fixture', { api: 'openai-completions', baseUrl: `http://127.0.0.1:${server.address().port}/v1`, apiKey: 'local', models: [{ id: 'fixture', name: 'Fixture', input: ['text'], reasoning: false, contextWindow: 32768, maxTokens: 4096, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } }] });
  const settingsManager = sdk.SettingsManager.inMemory({ retry: { enabled: false }, compaction: { enabled: false } });
  const options = { cwd: root, agentDir: root, settingsManager };
  const resourceLoader = new sdk.DefaultResourceLoader({ ...options, noContextFiles: true, noSkills: true, noPromptTemplates: true,
    additionalExtensionPaths: [fileURLToPath(new URL('../../pi/extensions/csl-guard.ts', import.meta.url))] });
  await resourceLoader.reload();
  if (resourceLoader.getExtensions().errors.length) throw new Error(JSON.stringify(resourceLoader.getExtensions().errors));
  const manager = sdk.SessionManager.create(root, join(root, 'sessions'));
  ({ session } = await sdk.createAgentSession({ ...options, sessionManager: manager, resourceLoader, modelRuntime, model: modelRuntime.getModel('fixture','fixture'), tools: ['read','guard_manage','guard_record_progress'] }));
  await session.bindExtensions({ uiContext: { notify: console.log, setStatus() {}, setWidget() {} }, onError: error => console.error(error) });
  console.log('Pi', sdk.VERSION, session.getActiveToolNames());
  session.subscribe(e => {
    if (e.type === 'tool_execution_end') console.log(e.toolName, e.toolCallId, e.isError ? e.result.content : 'ok');
    if (e.type === 'message_end' && e.message.role === 'assistant' && e.message.errorMessage) console.error(e.message.errorMessage);
  });
  await session.prompt(`Create a Guard for ${rounds} reads of input.txt, ten seconds apart.`);
  const target = join(root, 'guards', 'targets');
  const file = join(target, readdirSync(target)[0], 'embedded-v2.json');
  let g, reloaded = false;
  for (let i = 0; i < rounds * 110; i++) {
    await sleep(100);
    g = JSON.parse(readFileSync(file)).rows[0];
    if (!reloaded && g.verified === 1 && g.status === 'waiting') {
      await session.prompt(`/guard pause ${g.guardId}`);
      if (JSON.parse(readFileSync(file)).rows[0].status !== 'paused') throw new Error('Pause failed');
      await session.reload();
      await session.prompt(`/guard resume ${g.guardId}`);
      if (JSON.parse(readFileSync(file)).rows[0].status !== 'waiting') throw new Error('Resume failed');
      console.log('Paused, reloaded and resumed');
      reloaded = true;
    }
    if (!['waiting', 'running'].includes(g.status)) break;
  }
  console.log(g.status, g.reason, g.history.map(h => [h.operation, h.outcome, h.receipts.length]));
  const messages = manager.getBranch().filter(e => e.type === 'custom_message' && e.customType === 'csl-guard-instruction');
  if (scenario !== 'normal') {
    const expected = scenario === 'blocked' ? 'unknown' : 'exhausted';
    if (g.status !== expected || g.verified || messages.length !== 1) throw new Error('Unsafe acceptance');
    const callsBeforeReload = n;
    // A blocking note ends the run before another inference request.
    if (callsBeforeReload !== (scenario === 'missing' ? 4 : 3)) throw new Error(`Unexpected call count: ${n}`);
    await session.reload();
    await sleep(300);
    if (JSON.parse(readFileSync(file)).rows[0].status !== expected || n !== callsBeforeReload) throw new Error('Unexpected replay');
    console.log(scenario, expected, 'retained across reload');
  } else {
  if (!reloaded || g.status !== 'completed' || g.verified !== rounds || messages.length !== rounds || n !== 2 + 2 * rounds) throw new Error('Unexpected Guard state or model calls');
  console.log('One main session, verified rounds:', rounds, 'inference calls including setup:', n);
  }
} finally {
  session?.dispose();
  server.close();
  rmSync(root, { recursive: true, force: true });
}
