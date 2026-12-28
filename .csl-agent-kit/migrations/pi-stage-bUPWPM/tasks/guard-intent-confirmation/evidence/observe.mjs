import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

const workspace = process.cwd();
const temp = fs.mkdtempSync('/tmp/gopt-');
process.env.CSL_AGENT_KIT_HOME = temp;
process.env.PI_CODING_AGENT_DIR = path.join(temp, 'agent');
process.env.PI_OFFLINE = '1';
delete process.env.REX_BLOCK;
const require = createRequire(import.meta.url);
const r = require(path.join(workspace, 'bin/guards/runtime.js'));
const sdkEntry = path.join(process.argv[2], 'dist/index.js');
const sdk = await import(pathToFileURL(sdkEntry));
const model = { provider: 'observation', id: 'guard-local' };
const configFields = { goal: '核对隔离样例', responsibilities: ['检查已有证据'], completionCriteria: ['样例有结果'] };
const notes = [];
let intentCalls = 0, observationToolNames = [];
let releaseSlow;
const seenIntents = [];
const server = http.createServer(async (req, res) => {
  let bytes = '';
  for await (const chunk of req) bytes += chunk;
  const body = JSON.parse(bytes);
  const last = body.messages.at(-1);
  const content = typeof last.content === 'string' ? last.content : last.content?.map(part => part.text || '').join('\n') || '';
  const classify = body.messages.some(message => message.role === 'system' && String(message.content).includes('You interpret direct user input'));
  let text, tool;
  if (classify) {
    intentCalls++;
    const { userInput, pending, guard } = JSON.parse(content);
    seenIntents.push({ userInput, pending, guard });
    if (userInput === 'Simulate unavailable intent model') {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'Isolated model service unavailable' } }));
      return;
    }
    const proposal = (actions, message, language = 'en') => ({ kind: 'propose', actions, message, language });
    const say = message => ({ kind: 'reply', message });
    const answers = {
      'Please mind this sample until I return': proposal([{ type: 'resume' }], 'Continue watching this Guard.'),
      '把目前设置改成每十分钟看一次，用中文回复': proposal([{ type: 'schedule', value: { intervalSeconds: 600 } }], '我会把检查间隔改为十分钟。', 'zh'),
      '可以，不过改成十五分钟': proposal([{ type: 'schedule', value: { intervalSeconds: 900 } }], '检查间隔改为十五分钟。', 'zh'),
      'Could you tell me what happens if I do that?': say('This would resume monitoring with the saved configuration.'),
      'Quote the example “yes” without taking an action': say('“Yes” is an example.'),
      'Please stop watching this for today': proposal([{ type: 'pause' }], 'Pause the Guard now.'),
      'Let the Guard watch again and hand this to the target when it is free': proposal([{ type: 'resume' }, { type: 'dispatch', prompt: 'Continue with the isolated sample checkpoint.', waitForIdle: true }], 'Resume monitoring, then send one instruction after the target becomes idle.'),
      'Bring the stopped supervisor back': proposal([{ type: 'restart' }], 'Restart this Guard process.'),
      'Read target evidence for me': { kind: 'reply' },
      'Ask about cancellation only': say('You can cancel unsent dispatches.'),
      'Scratch that': { kind: 'cancel', message: 'Cancelled.' },
      'Would you just send the harmless sample to the target': proposal([{ type: 'dispatch', prompt: 'Read the sample without changing it.', waitForIdle: false }], 'Send the sample instruction once.'),
    };
    const accept = ['yes', 'sounds good, go ahead', '好，按这个执行', 'that is exactly what I want', 'fine by me'];
    const decision = answers[userInput] || (accept.includes(userInput) ? { kind: 'confirm', proposalId: pending?.id || 'stale-id' } : say('No Guard operation is requested.'));
    text = JSON.stringify(decision);
  } else if (body.messages.some(message => message.role === 'system' && String(message.content).includes('independent Pi Session Guard'))) {
    if (content.includes('Read target evidence for me')) {
      observationToolNames = (body.tools || []).map(tool => tool.function.name);
      tool = ['guard_schedule', { intervalSeconds: 15 }];
    } else if (last.role === 'tool' && observationToolNames.length) {
      text = 'Public evidence read.';
    } else text = 'Guard observed the target.';
  } else {
    if (content.includes('slow-main')) await new Promise(resolve => { releaseSlow = resolve; });
    text = 'Target finished its sample.';
  }
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  const chunk = (delta, finish_reason = null) => res.write(`data: ${JSON.stringify({ id: 'intent-observation', object: 'chat.completion.chunk', created: 1, model: model.id, choices: [{ index: 0, delta, finish_reason }] })}\n\n`);
  if (tool) { chunk({ role: 'assistant', tool_calls: [{ index: 0, id: 'call_observe', type: 'function', function: { name: tool[0], arguments: JSON.stringify(tool[1]) } }] }); chunk({}, 'tool_calls'); }
  else { chunk({ role: 'assistant', content: text }); chunk({}, 'stop'); }
  res.end('data: [DONE]\n\n');
});

async function until(read, accept, message) {
  const deadline = Date.now() + 13000;
  while (Date.now() < deadline) {
    const result = await read();
    if (accept(result)) return result;
    await sleep(50);
  }
  throw new Error(message);
}

let runtime, mode;
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const agentDir = r.privateDir(process.env.PI_CODING_AGENT_DIR);
  r.write(path.join(agentDir, 'models.json'), { providers: { observation: {
    baseUrl: `http://127.0.0.1:${server.address().port}/v1`, api: 'openai-completions', apiKey: 'local-only',
    models: [{ id: model.id, name: 'Isolated Guard', reasoning: false, input: ['text'], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 32000, maxTokens: 500 }],
  } } });
  const confirmation = path.join(temp, 'confirmation.ts');
  fs.writeFileSync(confirmation, `export default function(pi) { pi.registerCommand('observe-confirm', { handler: async (_text, ctx) => { await ctx.ui.confirm('Real target confirmation', 'Verify the target hold'); } }); }\n`);
  const modelRuntime = await sdk.ModelRuntime.create({ authPath: path.join(agentDir, 'auth.json'), modelsPath: path.join(agentDir, 'models.json'), allowModelNetwork: false });
  const settingsManager = sdk.SettingsManager.inMemory({ quietStartup: true, compaction: { enabled: false }, retry: { enabled: false }, tuiMode: 'fullscreen' });
  const factory = async ({ sessionManager }) => {
    const services = await sdk.createAgentSessionServices({ cwd: temp, agentDir, modelRuntime, settingsManager, resourceLoaderOptions: { noExtensions: true, noContextFiles: true, noSkills: true, noPromptTemplates: true, noThemes: true, additionalExtensionPaths: [path.join(workspace, 'pi/extensions/csl-guard.ts'), confirmation] } });
    const created = await sdk.createAgentSessionFromServices({ services, sessionManager, model: modelRuntime.getModel(model.provider, model.id), thinkingLevel: 'off', tools: ['guard_manage'] });
    return { ...created, services, diagnostics: services.diagnostics };
  };
  runtime = await sdk.createAgentSessionRuntime(factory, { cwd: temp, agentDir, sessionManager: sdk.SessionManager.create(temp, path.join(temp, 'sessions')) });
  let input;
  const terminal = { start(onInput) { input = onInput; }, stop() {}, write() {}, columns: 144, rows: 46, kittyProtocolActive: true, moveBy() {}, hideCursor() {}, showCursor() {}, clearLine() {}, clearFromCursor() {}, clearScreen() {}, setTitle() {}, setProgress() {}, setProgramStatus() {} };
  mode = new sdk.InteractiveMode(runtime, { tuiMode: 'fullscreen', terminal });
  await mode.init();
  const screen = () => { mode.ui.renderNow(true); return (mode.renderer.previousScreen || mode.renderer.previousLines).map(stripVTControlCharacters).join('\n'); };
  const focused = () => mode.ui.getFocusedComponent();
  const command = text => runtime.session.prompt(text);
  const submit = text => { input(`\x1b[200~${text}\x1b[201~`); input('\r'); };
  const targetId = r.hash(`${runtime.session.sessionFile}\n${runtime.session.sessionId}`);
  const target = () => r.read(path.join(r.location(targetId), 'target.json'));
  const overlay = command('/guard create');
  await until(screen, value => value.includes('Guard name'), 'Guard name prompt did not open');
  submit('Intent observation');
  await until(focused, value => value?.viewer && value.state.controller, 'Pi guard viewer did not connect');
  const chat = focused();
  const config = () => r.list(targetId)[0];
  const state = () => r.request(r.credentials(config()), 'inspect');
  const ledger = () => r.read(path.join(r.location(targetId), 'inbox.json')).entries;
  const notices = () => chat.notices.map(item => item.text).join('\n');
  await chat.viewer.submit(`/configure ${JSON.stringify(configFields)}`);
  await chat.viewer.submit('yes');
  assert.equal((await state()).enabled, false);
  submit('Please mind this sample until I return');
  await until(screen, value => value.includes('Would you like me to carry out these operations?'), 'Initial proposal did not render');
  assert.equal((await state()).enabled, false);
  await chat.viewer.submit('Could you tell me what happens if I do that?');
  await chat.viewer.submit('yes');
  assert.equal((await state()).enabled, false);
  await chat.viewer.submit('Please mind this sample until I return');
  await chat.viewer.submit('sounds good, go ahead');
  assert.equal((await state()).enabled, true);
  await chat.viewer.submit('Quote the example “yes” without taking an action');
  assert.equal((await state()).enabled, true);
  await chat.viewer.submit('把目前设置改成每十分钟看一次，用中文回复');
  await chat.viewer.submit('可以，不过改成十五分钟');
  assert.equal((await state()).schedule.intervalSeconds, 300);
  assert.match(notices(), /intervalSeconds = 900/);
  await chat.viewer.submit('好，按这个执行');
  assert.equal((await state()).schedule.intervalSeconds, 900);
  await chat.viewer.submit('Read target evidence for me');
  await until(() => observationToolNames, value => value.length > 0, 'Read-only chat did not run');
  assert.deepEqual(observationToolNames.sort(), ['guard_target_history', 'guard_target_status']);
  await until(state, value => value.inputReceipts.at(-1)?.state === 'settled', 'Observation turn did not finish');
  assert.equal((await state()).schedule.intervalSeconds, 900);
  await chat.viewer.submit('Please stop watching this for today');
  await chat.viewer.submit('Scratch that');
  await chat.viewer.submit('yes');
  assert.equal((await state()).enabled, true);
  await chat.viewer.submit('Please stop watching this for today');
  await chat.viewer.submit('that is exactly what I want');
  assert.equal((await state()).enabled, false);
  assert.notEqual((await state()).phase, 'stopped');
  notes.push('实际 Pi 浮窗验证非固定中文英文表达、无提案的肯定、复述前未执行、追问撤销待确认、修改后重新复述、语义肯定、取消、暂停和只读问答。');

  const work = runtime.session.sendUserMessage('slow-main target work');
  await until(() => releaseSlow, Boolean, 'Target work did not start');
  await chat.viewer.submit('Let the Guard watch again and hand this to the target when it is free');
  assert.equal((await state()).enabled, false);
  assert.equal(ledger().length, 0);
  await chat.viewer.submit('fine by me');
  await until(notices, value => value.includes('Dispatch queued'), 'Confirmed combined intent did not queue');
  assert.equal((await state()).enabled, true);
  releaseSlow(); releaseSlow = undefined;
  await work;
  await until(() => ledger(), entries => entries.some(entry => ['observed', 'settled'].includes(entry.state)), 'Authorized target never received the instruction');
  await until(target, value => value.phase === 'idle', 'Combined dispatch did not settle');
  assert.equal(ledger().filter(entry => entry.source === 'manual').length, 1);
  await chat.viewer.submit('fine by me');
  assert.equal(ledger().filter(entry => entry.source === 'manual').length, 1);
  const confirm = command('/observe-confirm');
  await until(target, value => value.phase === 'waiting_user', 'Target confirmation did not open');
  await chat.viewer.submit('Would you just send the harmless sample to the target');
  await chat.viewer.submit('yes');
  await until(notices, value => value.includes('the target is waiting for your decision'), 'Actual confirmation was not reported');
  assert.equal(ledger().filter(entry => entry.source === 'manual').length, 1);
  input('\x1b');
  await confirm;

  await chat.viewer.submit('/stop');
  const beforeRestart = config().generation;
  await chat.viewer.submit('Bring the stopped supervisor back');
  assert.equal(config().generation, beforeRestart);
  assert.equal(seenIntents.at(-1).guard.guardStopped, true);
  await chat.viewer.submit('sounds good, go ahead');
  await until(() => config().generation, value => value !== beforeRestart, 'Confirmed stopped Guard did not restart');
  await until(state, value => value?.enabled, 'Restarted Guard did not initialize');
  await chat.viewer.submit('Please stop watching this for today');
  await runtime.session.prompt('Switch the isolated target turn');
  await chat.viewer.submit('yes');
  assert.equal((await state()).enabled, true);
  await assert.rejects(chat.viewer.submit('/please pause the Guard'), { code: 'UNKNOWN_COMMAND' });
  await chat.viewer.submit('Simulate unavailable intent model');
  assert.match(notices(), /Slash commands are still available/);
  assert.equal((await state()).enabled, true);
  const callsBeforeShortcut = intentCalls;
  await chat.viewer.submit('/pause');
  assert.equal((await state()).enabled, false);
  assert.equal(intentCalls, callsBeforeShortcut);
  input('\x1b');
  await overlay;
  notes.push('隔离 Pi 与真实 Unix IPC 验证组合确认后排队及只派发一次、真实确认拦截、已停止 Guard 先复述后重启、目标新输入使提案失效，以及模型不可用时仍可使用快捷命令，/pause 不调用意图模型。');

} catch (error) {
  if (mode?.renderer) console.error((mode.renderer.previousScreen || mode.renderer.previousLines).map(stripVTControlCharacters).slice(-32).join('\n'));
  throw error;
} finally {
  releaseSlow?.();
  await runtime?.dispose();
  mode?.ui.stop({ preserveScreen: true });
  mode?.footerDataProvider.dispose();
  for (const cleanup of mode?.signalCleanupHandlers || []) cleanup();
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(temp, { recursive: true, force: true });
}
console.log(JSON.stringify({ sdk: sdk.VERSION, productionGuardTouched: false, projectTestsRun: false, notes }, null, 2));
