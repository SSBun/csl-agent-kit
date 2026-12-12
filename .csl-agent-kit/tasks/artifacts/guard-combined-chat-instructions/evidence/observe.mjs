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
const { TargetBridge } = require(path.join(workspace, 'bin/guards/bridge.js'));
const { main: openViewer } = require(path.join(workspace, 'bin/guards/client.js'));
const sdkEntry = path.join(process.argv[2], 'dist/index.js');
const sdk = await import(pathToFileURL(sdkEntry));
const model = { provider: 'observation', id: 'guard-local' };
const configFields = { goal: '核对隔离样例', responsibilities: ['检查已有证据'], completionCriteria: ['样例有结果'] };
const notes = [];
const viewers = [];
const counters = { guard: 0 };
let releaseSlow;
const server = http.createServer(async (req, res) => {
  let bytes = '';
  for await (const chunk of req) bytes += chunk;
  const body = JSON.parse(bytes);
  const messages = body.messages;
  const last = messages.at(-1);
  const names = (body.tools || []).map(tool => tool.function.name);
  let text, tool;
  if (messages.some(message => message.role === 'system' && String(message.content).includes('independent Pi Session Guard'))) {
    counters.guard++;
    if (last.role !== 'tool' && names.includes('guard_target_status')) tool = ['guard_target_status', {}];
    else text = '已观察公开状态。';
  } else {
    const content = typeof last.content === 'string' ? last.content : last.content?.map(part => part.text || '').join('\n') || '';
    if (content.includes('slow-main')) await new Promise(resolve => { releaseSlow = resolve; });
    text = '目标已处理隔离请求。';
  }
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  const chunk = (delta, finish_reason = null) => res.write(`data: ${JSON.stringify({ id: 'sample', object: 'chat.completion.chunk', created: 1, model: model.id, choices: [{ index: 0, delta, finish_reason }] })}\n\n`);
  if (tool) { chunk({ role: 'assistant', tool_calls: [{ index: 0, id: `call_${counters.guard}`, type: 'function', function: { name: tool[0], arguments: JSON.stringify(tool[1]) } }] }); chunk({}, 'tool_calls'); }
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

let runtime, mode, bridge;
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
  const assertCount = expected => assert.equal(runtime.session.messages.filter(message => message.role === 'user' && (typeof message.content === 'string' ? message.content : message.content?.map(block => block.text || '').join(' ') || '').includes('手动派发')).length, expected);
  const overlay = command('/guard create');
  await until(screen, value => value.includes('Guard name'), 'Guard name prompt did not open');
  submit('Combined chat');
  await until(focused, value => value?.viewer && value.state.controller, 'Pi guard viewer did not connect');
  const chat = focused();
  const original = r.list(targetId)[0];
  const state = () => r.request(r.credentials(r.list(targetId)[0]), 'inspect');
  await chat.viewer.submit('Resume monitoring and then tell the target to open the first sample.');
  await until(screen, value => value.includes('complete the Guard setup first') && value.includes('monitoring has not resumed'), 'Missing setup did not produce separate outcomes');
  assertCount(0);
  await chat.viewer.submit(`/configure ${JSON.stringify(configFields)}`);
  submit('Resume monitoring and tell the target to open the first sample.');
  await until(screen, value => value.includes('Monitoring resumed.') && value.includes('Target received the instruction.'), 'Pi TUI did not receive both outcomes');
  assert.equal((await state()).enabled, true);
  assert.equal(focused(), chat);
  assertCount(1);
  const ledgerFile = path.join(r.location(targetId), 'inbox.json');
  const ledger = () => r.read(ledgerFile).entries;
  assert.equal(ledger().find(entry => entry.source === 'manual').prompt, 'open the first sample.');
  await until(target, value => value.phase === 'idle', 'First dispatch did not settle');
  await chat.viewer.submit('/pause');
  const early = runtime.session.sendUserMessage('slow-main to occupy target');
  await until(() => releaseSlow, Boolean, 'Target did not start its work');
  await chat.viewer.submit('恢复监督，等目标空闲后通知它从断点继续。请用中文回复');
  await until(screen, value => value.includes('监督已恢复') && value.includes('等待目标空闲'), 'Chinese queued response did not render');
  assertCount(1);
  releaseSlow(); releaseSlow = undefined;
  await early;
  await until(screen, value => value.includes('目标已接收指令'), 'Queued message did not receive a localized receipt');
  assertCount(2);
  assert.equal(ledger().filter(entry => entry.source === 'manual').at(-1).prompt, '从断点继续');
  await until(target, value => value.phase === 'idle', 'Queued dispatch did not settle');
  const confirmationOpen = command('/observe-confirm');
  await until(target, value => value.phase === 'waiting_user', 'True confirmation did not open');
  await chat.viewer.submit('Resume monitoring, and when the target is idle, tell it to open the third sample.');
  await until(() => chat.notices.map(notice => notice.text).join(' '), value => value.includes('the target is waiting for your decision'), 'Confirmation hold did not produce its reason');
  assertCount(2);
  assert.equal((await state()).enabled, true);
  input('\x1b');
  await confirmationOpen;
  await chat.viewer.submit('/stop');
  await chat.viewer.submit('Resume monitoring and then tell the target to restart the sample only.');
  await until(() => ledger(), entries => entries.some(entry => entry.prompt === 'restart the sample only.' && ['observed', 'settled'].includes(entry.state)), 'Stopped Guard did not reconnect and dispatch');
  assert.equal(r.list(targetId)[0].guardId, original.guardId);
  assert.notEqual(r.list(targetId)[0].generation, original.generation);
  assertCount(3);
  await until(target, value => value.phase === 'idle', 'Stopped Guard dispatch did not settle');
  await chat.viewer.submit('/send a legacy command');
  assertCount(4);
  input('\x1b');
  await overlay;
  notes.push('真实 Pi 浮窗验证配置缺项、英文即时派发、中文排队与回执、真实待确认、已停止 Guard 重新连接及旧 /send。');

  let task = 'one', idle = true, suppressReceipt = false;
  const received = [];
  bridge = new TargetBridge({ sessionId: 'combined-sample', sessionFile: path.join(temp, 'combined.jsonl'), cwd: temp, model, agentDir, sdkEntry, sdkVersion: sdk.VERSION, thinkingLevel: 'off',
    history: () => [], status: () => ({ idle, pending: false, task }), sendPrompt: prompt => { received.push(prompt); idle = false; if (!suppressReceipt) bridge.received(prompt); } });
  const { guardId } = await bridge.create({ name: 'Combined IPC', ...configFields, hooks: [] });
  const def = () => bridge.guard(guardId);
  const inspect = () => r.request(r.credentials(def()), 'inspect').catch(() => null);
  await until(inspect, value => value?.status === 'monitoring' && value.sessionFile, 'IPC Guard did not initialize');
  const output = [];
  let viewer = await openViewer(bridge.targetId, guardId, { input: false, print: text => output.push(text) });
  viewers.push(viewer);
  const queue = 'Resume monitoring and when the target becomes idle, tell it to continue the sample.';
  const immediate = 'Resume monitoring and tell the target to continue the sample.';
  const pending = () => bridge.combined.pending.get(guardId);
  const messages = text => output.join('').includes(text);
  const waitForMessage = text => until(() => messages(text), Boolean, `Missing receipt: ${text}`);

  const owner = r.credentials(def(), 'target');
  Object.assign(owner.identity, { guardId, generation: def().generation });
  await assert.rejects(r.request(owner, 'viewer_control', { action: 'combined', requestId: r.id(), text: queue }), { code: 'READ_ONLY' });
  const browser = await openViewer(bridge.targetId, guardId, { input: false, print() {} });
  viewers.push(browser);
  await assert.rejects(browser.submit(queue), { code: 'READ_ONLY' });
  browser.close();
  const { combinedRequest } = require(path.join(workspace, 'bin/guards/combined-request.js'));
  for (const text of ['Do not resume monitoring and tell the target to continue.', 'Can you resume monitoring and tell the target to continue?', '“恢复监督，并通知目标继续”', 'If the rate limit is gone, resume monitoring and tell the target to continue.', 'Resume monitoring.', 'Resume monitoring and then tell the target to not continue.']) assert.equal(combinedRequest(text), null);
  idle = false;
  await viewer.submit(immediate);
  await waitForMessage('the target is busy');
  assert.ok(messages('Monitoring is already active.'));
  assert.equal(pending(), undefined);
  for (const [reason, cancel] of [
    ['cancelled by you', async () => viewer.submit('/cancel-dispatch')],
    ['monitoring was paused or stopped', async () => viewer.submit('/pause')],
    ['15-minute wait expired', async () => { pending().expiresAt = Date.now() - 1; bridge.tick(); }],
    ['the target task or Guard session changed', async () => { task = 'two'; bridge.tick(); }],
    ['the target received new user input', async () => bridge.event('input')],
  ]) {
    output.length = 0;
    await viewer.submit(queue);
    await waitForMessage('Dispatch queued');
    const auto = await r.request(owner, 'propose', { wakeId: r.id(), prompt: 'Automatic sample', reason: 'Duplicate check', observedRevision: bridge.revision });
    assert.equal(auto.state, 'merged');
    await cancel();
    await waitForMessage(reason);
    assert.equal(pending(), undefined);
    assert.equal(received.length, 0);
    task = 'one';
  }
  output.length = 0;
  await viewer.submit(queue);
  await waitForMessage('Dispatch queued');
  viewer.close();
  await until(() => pending(), value => !value, 'Closed viewer request was not cancelled');
  idle = true;
  bridge.tick();
  assert.equal(received.length, 0);
  viewer = await openViewer(bridge.targetId, guardId, { input: false, print: text => output.push(text) });
  viewers.push(viewer);
  let entry = { guardId, task, state: 'unknown', source: 'manual', wakeId: r.id(), prompt: 'past work', created: Date.now() - 30000 };
  bridge.ledger.push(entry); bridge.saveLedger();
  await viewer.submit(immediate);
  await waitForMessage('an earlier delivery needs review');
  assert.equal(received.length, 0);
  assert.equal((await inspect()).enabled, true);
  bridge.ledger = bridge.ledger.filter(item => item !== entry); bridge.saveLedger();
  suppressReceipt = true;
  await viewer.submit(immediate);
  await until(() => bridge.ledger.findLast(item => item.state === 'claimed'), Boolean, 'Unknown receipt fixture did not send');
  entry = bridge.ledger.findLast(item => item.state === 'claimed');
  entry.claimedAt = Date.now() - 16000;
  bridge.tick();
  await waitForMessage('Delivery could not be confirmed');
  assert.equal(entry.state, 'unknown');
  assert.equal(received.length, 1);
  idle = true;
  output.length = 0;
  await viewer.submit('Resume monitoring and tell the target to finish a different step.');
  await waitForMessage('an earlier delivery needs review');
  assert.equal(received.length, 1);
  viewer.close();
  await until(() => bridge.viewers.has(guardId), present => !present, 'Viewer control was not released');
  const daemonPeer = r.connect(r.credentials(def()));
  const ownerPeer = r.connect(owner);
  try {
    await until(() => daemonPeer.request('attach', { after: 0 }), response => response.writable, 'New daemon writer did not attach');
    const { controlToken } = await daemonPeer.request('attach', { after: 0 });
    await ownerPeer.request('viewer_attach', { guardToken: def().token, controlToken });
    const id = r.id();
    const request = { action: 'combined', requestId: id, text: queue };
    idle = false;
    bridge.ledger = bridge.ledger.filter(item => item !== entry); bridge.saveLedger();
    await ownerPeer.request('viewer_control', request);
    const firstPending = pending();
    await ownerPeer.request('viewer_control', request);
    assert.equal(pending(), firstPending);
    await assert.rejects(ownerPeer.request('viewer_control', { ...request, text: immediate }), { code: 'ID_CONFLICT' });
    idle = true;
    suppressReceipt = false;
    await bridge.event('settled');
    await until(() => received.length, count => count === 2, 'The duplicated request did not deliver its single instruction');
    await until(() => pending(), value => !value, 'The completed request remained pending');
    const duplicate = await ownerPeer.request('viewer_control', request);
    assert.equal(duplicate.dispatch, 'received');
    assert.equal(received.length, 2);
  } finally {
    ownerPeer.close(); daemonPeer.close();
  }
  notes.push('真实 IPC 验证只读拒绝、目标忙且无等待授权、用户取消、暂停、到期、目标任务改变、新用户输入、关闭查看端、自动派发暂缓、未知回执保护及同一请求去重。');

} catch (error) {
  if (mode?.renderer) console.error((mode.renderer.previousScreen || mode.renderer.previousLines).map(stripVTControlCharacters).slice(-32).join('\n'));
  throw error;
} finally {
  releaseSlow?.();
  for (const viewer of viewers) viewer.close();
  await runtime?.dispose();
  mode?.ui.stop({ preserveScreen: true });
  mode?.footerDataProvider.dispose();
  for (const cleanup of mode?.signalCleanupHandlers || []) cleanup();
  await bridge?.shutdown('isolated smoke finished');
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(temp, { recursive: true, force: true });
}
console.log(JSON.stringify({ sdk: sdk.VERSION, productionGuardTouched: false, projectTestsRun: false, notes }, null, 2));
