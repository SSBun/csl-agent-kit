import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

const workspace = process.cwd();
const sdkRoot = process.argv[2];
const temp = fs.mkdtempSync('/tmp/gs-');
process.env.CSL_AGENT_KIT_HOME = temp;
process.env.PI_CODING_AGENT_DIR = path.join(temp, 'agent');
process.env.PI_OFFLINE = '1';
delete process.env.REX_BLOCK;
const require = createRequire(import.meta.url);
const r = require(path.join(workspace, 'bin/guards/runtime.js'));
const { main: openViewer } = require(path.join(workspace, 'bin/guards/client.js'));
const { TargetBridge } = require(path.join(workspace, 'bin/guards/bridge.js'));
const sdkEntry = path.join(sdkRoot, 'dist/index.js');
const sdk = await import(pathToFileURL(sdkEntry));
const settings = { goal: '观察隔离示例', responsibilities: ['检查已有证据'], completionCriteria: ['收集示例结果'] };
const observed = [];
let modelCalls = 0;
const server = http.createServer(async (req, res) => {
  for await (const chunk of req) { /* Consume the request from the isolated Pi SDK. */ }
  modelCalls++;
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  for (const [delta, finish_reason] of [[{ role: 'assistant', content: '隔离模型收到普通对话。' }, null], [{}, 'stop']]) {
    res.write(`data: ${JSON.stringify({ id: 'observation', object: 'chat.completion.chunk', created: 1, model: 'guard-local', choices: [{ index: 0, delta, finish_reason }] })}\n\n`);
  }
  res.end('data: [DONE]\n\n');
});

async function until(read, matches, message) {
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    const result = await read();
    if (matches(result)) return result;
    await sleep(35);
  }
  throw new Error(message);
}

let bridge, mode, runtime;
const viewers = new Set();
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const agentDir = r.privateDir(process.env.PI_CODING_AGENT_DIR);
  const model = { provider: 'observation', id: 'guard-local' };
  r.write(path.join(agentDir, 'models.json'), { providers: { observation: {
    baseUrl: `http://127.0.0.1:${server.address().port}/v1`, api: 'openai-completions', apiKey: 'local-only',
    models: [{ id: model.id, name: 'Isolated Guard', reasoning: false, input: ['text'], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 32000, maxTokens: 500 }],
  } } });
  const adapter = { sessionId: 'activation-sample', sessionFile: path.join(temp, 'bridge.jsonl'), cwd: temp, agentDir, sdkEntry, sdkVersion: sdk.VERSION, model, thinkingLevel: 'off' };
  let targetIdle = true;
  const delivered = [];
  bridge = new TargetBridge({ ...adapter, history: () => [], status: () => ({ idle: targetIdle, pending: false }), sendPrompt: text => {
    delivered.push(text);
    targetIdle = false;
    bridge.received(text);
  } });

  const snapshot = config => r.request(r.credentials(config), 'inspect');
  async function guard(name, intervalSeconds = 600) {
    const { guardId } = await bridge.create({ name, hooks: ['timer'], schedule: { intervalSeconds } }, { setupRequired: true });
    const config = bridge.guard(guardId);
    const state = () => r.read(path.join(r.location(bridge.targetId, guardId), 'state.json'));
    await until(state, value => value?.phase === 'configuring', 'Guard did not enter setup');
    const messages = [];
    const viewer = await openViewer(bridge.targetId, guardId, { input: false, print: text => messages.push(text) });
    viewers.add(viewer);
    return { config, state, messages, viewer, submit: text => viewer.submit(text), inspect: () => snapshot(config) };
  }
  async function configure(sample) {
    await sample.submit(`/configure ${JSON.stringify(settings)}`);
    await until(sample.inspect, state => state.phase === 'ready', 'Ready state did not appear');
  }
  async function settle() {
    targetIdle = true;
    await bridge.event('settled');
  }

  const initial = await guard('Direct chat', 10);
  assert.match(initial.messages.join(''), /还需设置监督目标、职责、完成条件/);
  await initial.submit(`/configure ${JSON.stringify({ goal: settings.goal })}`);
  await assert.rejects(initial.submit('请开始持续监听'), { code: 'SETUP_INCOMPLETE', message: '请先在对话里设置职责、完成条件。' });
  assert.equal((await initial.inspect()).nextWakeAt, null);
  await configure(initial);
  const unavailable = await openViewer(bridge.targetId, initial.config.guardId, { input: false, print() {} });
  viewers.add(unavailable);
  await assert.rejects(unavailable.submit('请开始持续监听'), { code: 'READ_ONLY' });
  const beforeChat = modelCalls;
  for (const message of ['「请开始持续监听」', '请开始持续监听吗？', '不要开始持续监听']) {
    await initial.submit(message);
    await until(initial.inspect, state => state.inputReceipts.at(-1)?.state === 'settled', 'Ordinary chat did not finish');
    assert.equal((await initial.inspect()).enabled, false);
  }
  assert.equal(modelCalls, beforeChat + 3);
  await initial.submit('请现在开始持续监听目标会话吧！');
  const direct = await initial.inspect();
  assert.equal(direct.phase, 'sleeping');
  assert.equal(direct.setupRequired, false);
  assert.ok(direct.nextWakeAt > Date.now());
  assert.match(initial.messages.join(''), /监督已开启/);
  assert.equal(modelCalls, beforeChat + 3);
  observed.push('缺项提示仅报告未保存的必填项，齐备后进入 ready。只读端、引用、问题和否定消息无法启动。明确中文消息经可写端启动计时且无需模型。');

  const queued = await guard('Delivery in progress');
  await configure(queued);
  await queued.submit('/send 读取隔离示例');
  assert.equal(delivered.length, 1);
  assert.equal((await queued.inspect()).enabled, false);
  assert.equal(bridge.ledger.at(-1).state, 'observed');
  await queued.submit('Please start monitoring now.');
  assert.equal((await queued.inspect()).startPending, 'delivery');
  assert.match(queued.messages.join(''), /投递结束且目标空闲后将自动开启监督/);
  assert.equal((await queued.inspect()).nextWakeAt, null);
  bridge.waiting++;
  await settle();
  await sleep(2300);
  assert.equal((await queued.inspect()).phase, 'start_pending');
  assert.equal((await queued.inspect()).enabled, false);
  bridge.waiting--;
  await until(queued.inspect, state => state.enabled, 'Queue did not arm when delivery settled and target became idle');
  assert.equal(delivered.length, 1);
  assert.equal(bridge.ledger.at(-1).state, 'settled');
  assert.match(queued.messages.join(''), /监督已开启/);
  observed.push('手动发送得到接收回执，但保持监督关闭。启动消息变为等待投递。目标等待用户时即使投递已结束也保持关闭。目标空闲后自动启动，原指令只投递一次。');

  const fromOwner = await guard('Resume while pending');
  await configure(fromOwner);
  await fromOwner.submit('/send 另一个隔离示例');
  const accepted = await bridge.control(fromOwner.config.guardId, 'resume');
  assert.equal(accepted.startPending, 'delivery');
  await settle();
  await until(fromOwner.inspect, state => state.enabled, 'Owner start did not resume after delivery');
  observed.push('主会话的首次 resume 请求遇到当前投递时进入等待，随后启用。');

  const paused = await guard('Paused before delivery end');
  await configure(paused);
  await paused.submit('/send 暂停时的隔离示例');
  await paused.submit('开始监听');
  await paused.submit('/pause');
  await settle();
  await paused.submit('请查看当前配置');
  await until(paused.inspect, state => state.inputReceipts.at(-1)?.state === 'settled', 'Paused Guard cannot answer ordinary chat');
  await sleep(2300);
  assert.equal((await paused.inspect()).phase, 'paused');
  assert.equal((await paused.inspect()).startPending, null);
  assert.equal((await paused.inspect()).nextWakeAt, null);
  observed.push('用户暂停取消待启动，结算投递后监督仍暂停。');

  const stopped = await guard('Stopped before delivery end');
  await configure(stopped);
  await stopped.submit('/send 停止时的隔离示例');
  await stopped.submit('启动监督');
  await stopped.submit('/stop');
  await settle();
  assert.equal(stopped.state().phase, 'stopped');
  assert.equal(stopped.state().startPending, null);
  await stopped.submit('/restart');
  await until(stopped.state, state => state?.phase === 'ready', 'Restart did not return to ready');
  assert.equal(stopped.state().enabled, false);
  observed.push('停止清除等待。重启同一 Guard 后配置完整并回到 ready。');

  const timerWake = await until(initial.inspect, state => state.events.some(event => event.kind === 'run' && event.value.reason === 'timer'), 'Initial start armed no real timer wake');
  assert.ok(timerWake.enabled);
  assert.ok(timerWake.nextWakeAt > direct.nextWakeAt);
  observed.push('首次启动后的 10 秒计划实际触发自动轮次并安排下一次检查。');

  const aborted = await guard('Target abort');
  await configure(aborted);
  await aborted.submit('/send 目标中止时的隔离示例');
  await aborted.submit('请开始持续监听');
  targetIdle = true;
  await bridge.event('settled', { aborted: true });
  assert.equal((await aborted.inspect()).phase, 'paused');
  assert.equal((await aborted.inspect()).startPending, null);
  await assert.rejects(aborted.submit('启动监督'), { code: 'TARGET_HELD' });
  await bridge.event('input');
  observed.push('目标中止取消等待并拒绝此后的新启动请求。');

  const alias = await guard('Command alias');
  await configure(alias);
  await alias.submit('/start');
  assert.equal((await alias.inspect()).enabled, true);
  observed.push('现有 /start 别名仍可开启监督。');

  const unknown = await guard('Unknown delivery');
  await configure(unknown);
  await unknown.submit('/send 结果未知的隔离示例');
  await unknown.submit('请开始持续监听');
  const entry = bridge.ledger.at(-1);
  entry.state = 'unknown';
  bridge.saveLedger();
  targetIdle = true;
  const cancelled = await until(unknown.inspect, state => !state.startPending, 'Unknown delivery did not cancel pending activation');
  assert.equal(cancelled.enabled, false);
  assert.equal(cancelled.phase, 'ready');
  assert.match(cancelled.error, /未确认的投递/);
  await assert.rejects(unknown.submit('启动监督'), { code: 'UNKNOWN_DELIVERY' });
  assert.equal(entry.state, 'unknown');
  assert.equal(delivered.length, 6);
  observed.push('投递变为 unknown 时取消待启动，保留账本，拒绝重新启动，未重发原指令。');

  const modelRuntime = await sdk.ModelRuntime.create({ authPath: path.join(agentDir, 'auth.json'), modelsPath: path.join(agentDir, 'models.json'), allowModelNetwork: false });
  const settingsManager = sdk.SettingsManager.inMemory({ quietStartup: true, compaction: { enabled: false }, retry: { enabled: false }, tuiMode: 'fullscreen' });
  const createSession = async ({ sessionManager }) => {
    const services = await sdk.createAgentSessionServices({ cwd: temp, agentDir, modelRuntime, settingsManager, resourceLoaderOptions: {
      noExtensions: true, noContextFiles: true, noSkills: true, noPromptTemplates: true, noThemes: true,
      additionalExtensionPaths: [path.join(workspace, 'pi/extensions/csl-guard.ts')],
    } });
    const created = await sdk.createAgentSessionFromServices({ services, sessionManager, model: modelRuntime.getModel(model.provider, model.id), thinkingLevel: 'off', tools: ['guard_manage'] });
    return { ...created, services, diagnostics: services.diagnostics };
  };
  runtime = await sdk.createAgentSessionRuntime(createSession, { cwd: temp, agentDir, sessionManager: sdk.SessionManager.create(temp, path.join(temp, 'sessions')) });
  let input;
  const terminal = { start(onInput) { input = onInput; }, stop() {}, write() {}, columns: 144, rows: 46, kittyProtocolActive: true, moveBy() {}, hideCursor() {}, showCursor() {}, clearLine() {}, clearFromCursor() {}, clearScreen() {}, setTitle() {}, setProgress() {}, setProgramStatus() {} };
  mode = new sdk.InteractiveMode(runtime, { tuiMode: 'fullscreen', terminal });
  await mode.init();
  const screen = () => {
    mode.ui.renderNow(true);
    return (mode.renderer.previousScreen || mode.renderer.previousLines).map(stripVTControlCharacters).join('\n');
  };
  const submitUi = text => { input(`\x1b[200~${text}\x1b[201~`); input('\r'); };
  const create = runtime.session.prompt('/guard create');
  await until(screen, text => text.includes('创建后需设置监督目标、职责和完成条件'), 'Name prompt did not show required setup fields before creation');
  const uiTarget = r.hash(`${runtime.session.sessionFile}\n${runtime.session.sessionId}`);
  assert.equal(r.list(uiTarget).length, 0);
  submitUi('TUI observation');
  await until(screen, text => text.includes('Setting up') && text.includes('还需设置监督目标、职责、完成条件'), 'Real overlay did not show missing fields');
  await until(() => mode.ui.getFocusedComponent()?.viewer, Boolean, 'Real Guard chat input not connected');
  submitUi(`/configure ${JSON.stringify(settings)}`);
  await until(screen, text => text.includes('Ready to start') && text.includes('请开始持续监听'), 'Real overlay did not show readiness');
  submitUi('请开始持续监听');
  await until(screen, text => text.includes('监督已开启'), 'Real overlay did not show start result');
  const uiConfig = r.list(uiTarget)[0];
  assert.equal((await snapshot(uiConfig)).enabled, true);
  input('\x1b');
  await create;
  observed.push('实际 Pi TUI 在创建前先提示必填项和默认间隔，创建后显示缺项、就绪与启动回执。');
} finally {
  for (const viewer of viewers) viewer.close();
  await runtime?.dispose();
  mode?.ui.stop({ preserveScreen: true });
  mode?.footerDataProvider.dispose();
  for (const cleanup of mode?.signalCleanupHandlers || []) cleanup();
  await bridge?.shutdown('isolated observation finished');
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(temp, { recursive: true, force: true });
}
console.log(JSON.stringify({ sdk: sdk.VERSION, projectTestsRun: false, productionGuardTouched: false, observed }, null, 2));
