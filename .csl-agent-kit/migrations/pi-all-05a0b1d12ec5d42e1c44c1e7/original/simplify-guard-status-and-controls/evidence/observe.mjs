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
const counters = { main: 0, guard: 0, prompts: 0, heldChecks: 0 };
const checkpointText = '样例断点：记录一完成，记录二仍未处理。';
let guardMode = 'wait', recoveryId, releaseSlow, autoTargetMessages = 0;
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
    const Name = names.includes('guard_target_prompt');
    if (!Name) counters.heldChecks++;
    const responseTo = messages.findLast(message => message.role === 'assistant' && message.tool_calls?.length)?.tool_calls[0].function.name;
    if (last.role !== 'tool') tool = ['guard_target_status', {}];
    else if (responseTo === 'guard_target_status') {
      if (guardMode === 'recover' && names.includes('guard_recovery_checkpoint')) tool = ['guard_recovery_checkpoint', { wakeId: recoveryId, messageId: 'checkpoint', excerpt: checkpointText }];
      else if (guardMode === 'complete') tool = ['guard_report', { action: 'complete', evidence: '隔离样例有结果。', progress: true }];
      else if (guardMode === 'no-progress') tool = ['guard_report', { action: 'blocked', evidence: '样例等待进一步信息。', progress: false }];
      else if (guardMode === 'send' && Name && counters.prompts < 1) tool = ['guard_report', { action: 'continue', evidence: '还需处理隔离样例。' }];
      else text = '已观察公开状态。';
    } else if (responseTo === 'guard_recovery_checkpoint') tool = ['guard_report', { action: 'continue', evidence: checkpointText, progress: true }];
    else if (responseTo === 'guard_report' && Name && (guardMode === 'recover' || guardMode === 'send' && counters.prompts < 1)) {
      counters.prompts++;
      tool = ['guard_target_prompt', guardMode === 'recover'
        ? { prompt: '从记录二继续处理隔离样例。', reason: checkpointText, checkpointMessageId: 'checkpoint', checkpointExcerpt: checkpointText }
        : { prompt: '执行隔离样例的下一步。', reason: '继续隔离样例。' }];
    } else text = '已记录本轮观察。';
  } else {
    counters.main++;
    const content = typeof last.content === 'string' ? last.content : last.content?.map(part => part.text || '').join('\n') || '';
    if (content.includes('自动触发')) autoTargetMessages++;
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
  const mainDraft = '保留原主会话草稿';
  mode.editor.setText(mainDraft);
  const overlay = command('/guard create');
  await until(screen, value => value.includes('创建后需设置'), 'Name prompt did not open');
  submit('Guard smoke');
  await until(focused, value => value?.viewer && value.state.controller, 'Pi guard viewer did not connect');
  const chat = focused();
  const original = r.list(targetId)[0];
  const inspect = () => r.request(r.credentials(r.list(targetId)[0]), 'inspect');
  const state = () => r.read(path.join(r.location(targetId, original.guardId), 'state.json'));
  assert.match(screen(), /configuring/);
  await until(target, value => value?.phase === 'idle', 'Opening the overlay held the target');
  await chat.viewer.submit(`/configure ${JSON.stringify(configFields)}`);
  await until(screen, value => value.includes('✓ idle'), 'Ready icon absent');
  await chat.viewer.submit('/schedule {"intervalSeconds":10}');
  guardMode = 'send';
  await chat.viewer.submit('继续监督');
  await until(screen, value => value.includes('monitoring'), 'Monitoring absent');
  const main = runtime.session.sendUserMessage('slow-main');
  await until(() => releaseSlow, Boolean, 'Main agent could not run with the overlay open');
  await until(target, value => value?.phase === 'running', 'Target did not enter running');
  assert.equal(focused(), chat);
  const heldBefore = counters.heldChecks;
  await until(() => counters.heldChecks, value => value > heldBefore, 'No real timer check during target work and open overlay');
  assert.equal(autoTargetMessages, 0);
  releaseSlow(); releaseSlow = undefined;
  await main;
  await until(() => autoTargetMessages, value => value === 1, 'Authorized automatic prompt did not reach the target with chat open');
  assert.equal(focused(), chat);
  await until(target, value => value?.phase === 'idle', 'Automatic work turn did not settle');
  const confirm = command('/observe-confirm');
  await until(target, value => value?.phase === 'waiting_user', 'Genuine Pi confirmation was hidden by Guard view');
  const afterConfirmation = counters.heldChecks;
  await r.request(r.credentials(original), 'wake', { reason: 'target_settled' });
  await until(() => counters.heldChecks, value => value > afterConfirmation, 'Guard could not observe during a real confirmation');
  assert.equal(autoTargetMessages, 1);
  await until(inspect, value => value.detail === '目标会话正在等待用户确认', 'Guard did not show the genuine hold');
  assert.equal((await inspect()).status, 'monitoring');
  const ownerCredentials = r.credentials(original, 'target');
  Object.assign(ownerCredentials.identity, { guardId: original.guardId, generation: original.generation });
  await assert.rejects(r.request(ownerCredentials, 'propose', { wakeId: r.id(), prompt: '隔离夹具不可派发', reason: '核对真实弹窗约束', observedRevision: target().revision }), { code: 'TARGET_HELD' });
  input('\x1b');
  await confirm;
  await until(focused, value => value === chat, 'Guard chat did not remain open after target confirmation');
  notes.push('实际 Pi 浮窗打开时，目标继续运行，10 秒计时检查和符合条件的自动派发均发生；真实 Pi 确认仍进入 waiting_user，只读观察继续。');

  await chat.viewer.submit('/pause');
  await until(screen, value => value.includes('✓ idle'), 'Pause did not display ready idle');
  await chat.viewer.submit('立即检查');
  assert.equal((await inspect()).enabled, false);
  await chat.viewer.submit('/stop');
  assert.equal(state().phase, 'stopped');
  await until(screen, value => value.includes('✓ idle'), 'Stop did not display ready idle');
  guardMode = 'wait';
  await chat.viewer.submit('继续监督');
  await until(state, value => value?.enabled && value.generation !== original.generation, 'Continue did not start the stopped Guard');
  assert.equal(r.list(targetId)[0].guardId, original.guardId);
  assert.equal(focused(), chat);
  guardMode = 'complete';
  await r.request(r.credentials(r.list(targetId)[0]), 'wake', { reason: 'target_settled' });
  await until(screen, value => value.includes('completed'), 'Completed status did not render');
  await assert.rejects(chat.viewer.submit('继续监督'), { code: 'ROUND_COMPLETED' });
  guardMode = 'wait';
  await chat.viewer.submit('开始新一轮');
  const newRound = await inspect();
  assert.ok(newRound.supervisionStartedAt > 0);
  assert.equal(newRound.status, 'monitoring');
  input('\x1b');
  await overlay;
  assert.equal(mode.editor.getText(), mainDraft);
  mode.switchTuiMode('regular');
  const alreadyRunning = runtime.session.sendUserMessage('slow-main before opening chat');
  await until(() => releaseSlow, Boolean, 'Main agent did not start before reopening chat');
  const regularOverlay = command(`/guard chat ${original.guardId}`);
  const regularChat = await until(focused, value => value?.viewer && value.state.controller, 'Regular-mode chat did not open while work was running');
  assert.equal(target().phase, 'running');
  await regularChat.viewer.submit('立即检查');
  releaseSlow(); releaseSlow = undefined;
  await alreadyRunning;
  assert.equal(focused(), regularChat);
  input('\x1b');
  await regularOverlay;
  await command(`/guard stop ${original.guardId}`);
  notes.push('实际界面验证配置缺项、✓ idle、首次继续、暂停、停止后同实例继续、completed 需明确新一轮及主草稿保留。Regular 模式在目标已开始执行后打开浮窗，目标保持运行并在浮窗内可检查。');

  let task = 'sample-work', idle = true;
  const history = [], received = [];
  bridge = new TargetBridge({ sessionId: 'recovery-sample', sessionFile: path.join(temp, 'recovery.jsonl'), cwd: temp, model, agentDir, sdkEntry, sdkVersion: sdk.VERSION, thinkingLevel: 'off',
    history: () => history, deliveryHistory: () => history, status: () => ({ idle, pending: false, task }), sendPrompt: prompt => { received.push(prompt); idle = false; bridge.received(prompt); } });
  async function makeGuard(name) {
    const { guardId } = await bridge.create({ name, ...configFields, hooks: [] });
    const definition = () => bridge.guard(guardId);
    await until(() => r.request(r.credentials(definition()), 'inspect').catch(() => null), value => value?.sessionFile && value.enabled, 'Recovery Guard did not initialize');
    const lines = [];
    const viewer = await openViewer(bridge.targetId, guardId, { input: false, print: text => lines.push(text) });
    viewers.push(viewer);
    return { guardId, definition, viewer, lines, current: () => r.request(r.credentials(definition()), 'inspect') };
  }
  function unknown(guard, prompt, withResult = false) {
    const wakeId = r.id(), created = Date.now() - 20000;
    bridge.ledger.push({ guardId: guard.guardId, generation: guard.definition().generation, task, wakeId, created, state: 'unknown', reason: 'missing receipt', prompt });
    history.push({ id: r.id(), at: created + 10, role: 'user', text: `[CSL Guard smoke | guard=${guard.guardId} | wake=${wakeId}]\n${prompt}` });
    history.push({ id: r.id(), at: created + 20, role: withResult ? 'assistant' : 'toolResult', stopReason: withResult ? 'stop' : undefined, text: withResult ? '历史结束回执。' : '读取样例中的第一个文件。' });
    bridge.saveLedger();
    return wakeId;
  }
  const old = await makeGuard('Restart recovery');
  const settledId = unknown(old, '已结算样例', true);
  const unresolvedId = unknown(old, '结果未知样例');
  await old.viewer.submit('/restart');
  const record = id => bridge.ledger.find(entry => entry.wakeId === id);
  assert.equal(record(settledId).recovery.mode, 'history');
  assert.equal(record(unresolvedId).state, 'unknown');
  assert.match(old.lines.join(''), /忽略旧投递.*继续处理旧投递/);
  assert.equal((await old.current()).status, 'monitoring');
  await old.viewer.submit('/check');
  assert.match(old.lines.join(''), /可能重复的派发暂缓/);
  await assert.rejects(old.viewer.submit('/send 同范围的新动作'), { code: 'UNKNOWN_DELIVERY' });
  task = 'different-work';
  await old.viewer.submit('/send 另一项独立的样例');
  idle = true; await bridge.event('settled');
  task = 'sample-work';
  idle = false;
  await old.viewer.submit('忽略旧投递');
  idle = true;
  assert.equal(record(unresolvedId).recovery.mode, 'ignore');
  assert.equal(record(unresolvedId).state, 'acknowledged');
  await assert.rejects(old.viewer.submit('/send 结果未知样例'), { code: 'REPLAY_HELD' });
  assert.equal((await old.current()).enabled, true);
  notes.push('真实 daemon 重启后，旧投递有明确结束证据的自动结算，证据不足的提示选择；检查可用，同范围派发暂缓，独立任务可派发，忽略后保留旧记录并拒绝原文重发。');

  const follow = await makeGuard('Checkpoint recovery');
  recoveryId = unknown(follow, '旧要求：处理整个隔离样例');
  history.push({ id: 'checkpoint', at: Date.now(), role: 'assistant', stopReason: 'toolUse', text: checkpointText });
  await follow.viewer.submit('核对旧投递');
  const beforeRecovery = received.length;
  guardMode = 'recover';
  await follow.viewer.submit('继续处理旧投递');
  await until(() => received.length, value => value > beforeRecovery, 'Model recovery did not dispatch from the verified checkpoint');
  assert.equal(record(recoveryId).recovery.mode, 'continue');
  assert.equal(record(recoveryId).recovery.checkpointId, 'checkpoint');
  assert.ok((await follow.current()).events.some(event => event.kind === 'report' && event.value.action === 'checkpoint' && event.value.evidence.includes(checkpointText)));
  assert.match(received.at(-1), /从记录二继续处理隔离样例/);
  assert.ok(!received.at(-1).includes('旧要求：处理整个隔离样例'));
  notes.push('明确选择继续处理后，模型引用当前分支的断点并走真实恢复工具及派发入口，原消息未重放。');
  idle = true;
  await bridge.event('settled');
  await until(follow.current, state => !['thinking', 'tool_running'].includes(state.phase), 'Recovery round did not finish');
  await follow.viewer.submit('/configure {"noProgressLimit":1}');
  guardMode = 'no-progress';
  await r.request(r.credentials(follow.definition()), 'wake', { reason: 'delivery_review' });
  const capped = await until(follow.current, state => state.noProgress === 1, 'Guard did not record the no-progress report');
  assert.equal(capped.status, 'monitoring');
  assert.throws(() => bridge.propose(follow.definition(), { wakeId: r.id(), observedRevision: bridge.revision, prompt: '重复检查样例', reason: '回归验证' }), { code: 'NO_PROGRESS' });
  guardMode = 'wait';
  await follow.viewer.submit('继续监督');
  assert.equal((await follow.current()).noProgress, 0);
  const configuring = await bridge.create({ name: 'Stop before first start', hooks: [] }, { setupRequired: true });
  const setupDefinition = () => bridge.guard(configuring.guardId);
  const setupState = () => r.request(r.credentials(setupDefinition()), 'inspect').catch(() => null);
  await until(setupState, state => state?.status === 'configuring', 'Setup Guard did not initialize');
  const setupViewer = await openViewer(bridge.targetId, configuring.guardId, { input: false, print() {} });
  viewers.push(setupViewer);
  await setupViewer.submit(`/configure ${JSON.stringify(configFields)}`);
  await setupViewer.submit('/stop');
  await setupViewer.submit('继续监督');
  await until(setupState, state => state?.status === 'monitoring', 'Stopped Guard ready for first activation did not start');
  notes.push('首次就绪后先停止的 Guard 也能用同一句「继续监督」从原配置开启，未重新创建 Guard。');
  const failing = await bridge.create({ name: 'Unavailable model', ...configFields, hooks: [], model: { provider: model.provider, id: 'missing-isolated-model' } });
  await until(() => bridge.summaries().find(row => row.guardId === failing.guardId), row => row?.status === 'need_attention' && row.error, 'Guard model failure did not expose need_attention');
  notes.push('守护进程达到无进展上限后仍显示 monitoring，禁止自动派发；明确继续可重设计数。真实隔离 SDK 模型加载失败显示 need_attention。');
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
