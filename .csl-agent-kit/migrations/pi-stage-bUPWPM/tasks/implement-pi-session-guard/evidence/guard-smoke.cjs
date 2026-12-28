"use strict";

// Isolated host smoke: real SDK sessions and daemons, a local deterministic model,
// and a synthetic target bridge. No real user session or external model is called.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");
const { fork, execFile } = require("node:child_process");
const exec = require("node:util").promisify(execFile);
const kit = path.resolve(__dirname, "../../../../..");
const r = require(path.join(kit, "bin/guards/runtime.js"));
const { TargetBridge } = require(path.join(kit, "bin/guards/bridge.js"));
const sdkEntry = process.env.CSL_GUARD_SDK_ENTRY || path.join(kit, "node_modules/@earendil-works/pi-coding-agent/dist/index.js");
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(read, expected, milliseconds = 20000) {
  const end = Date.now() + milliseconds;
  let value;
  while (Date.now() < end) { value = await read(); if (expected(value)) return value; await pause(100); }
  throw new Error(`Smoke observation timed out: ${JSON.stringify(value)}`);
}
async function makeBridge(temp, modelVersion) {
  const messages = [];
  let bridge;
  bridge = new TargetBridge({ cwd: temp, sessionId: r.id(), sessionFile: path.join(temp, `target-${r.id()}.jsonl`), model: { provider: "guard-smoke", id: "guard-smoke" }, thinkingLevel: "off", agentDir: path.join(temp, "agent"), sdkEntry, sdkVersion: modelVersion, targetBlock: process.env.REX_BLOCK,
    history: () => messages,
    status: () => ({ idle: true, pending: false, lastResult: "待交付条件尚未满足，无新的产物证据" }),
    sendPrompt: prompt => { messages.push({ role: "user", text: prompt }); bridge.received(prompt); setImmediate(() => void bridge.event("settled")); },
  });
  return bridge;
}
async function owner() {
  const temp = process.env.CSL_GUARD_SMOKE_ROOT;
  const sdk = await import(require("node:url").pathToFileURL(sdkEntry).href);
  const bridge = await makeBridge(temp, sdk.VERSION);
  const created = await bridge.create({ name: "crash-owner", goal: "验证所有者退出", completionCriteria: ["无外部动作"], hooks: ["timer"], schedule: { intervalSeconds: 60 } });
  const config = bridge.guard(created.guardId);
  await until(() => r.read(path.join(r.location(bridge.targetId, created.guardId), "state.json")), state => state?.phase === "sleeping");
  process.send({ targetId: bridge.targetId, guardId: created.guardId });
  setInterval(() => {}, 1000);
}
async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "cslg-"));
  process.env.CSL_AGENT_KIT_HOME = temp;
  const modelCalls = [];
  const server = http.createServer(async (request, response) => {
    const chunks = []; for await (const chunk of request) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const lastUser = body.messages.findLastIndex(message => message.role === "user");
    if (JSON.stringify(body.messages[lastUser]).includes("__hold_smoke__")) return;
    const tools = body.messages.slice(lastUser + 1).filter(message => message.role === "tool");
    const step = tools.length;
    const calls = [
      { name: "guard_target_status", arguments: {} },
      { name: "guard_report", arguments: { action: "continue", evidence: "公开目标结果表明待交付条件尚未满足，且上一轮没有新的产物证据。", progress: false } },
      { name: "guard_target_prompt", arguments: { prompt: "请核对未满足的交付条件，并在现有授权范围内完成下一项可观察结果。", reason: "仍有未完成条件" } },
    ];
    const call = calls[step];
    modelCalls.push(call?.name || "final");
    response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    const emit = delta => response.write(`data: ${JSON.stringify({ id: `smoke-${r.id()}`, object: "chat.completion.chunk", created: 1, model: "guard-smoke", choices: [{ index: 0, delta, finish_reason: null }] })}\n\n`);
    if (call) emit({ role: "assistant", tool_calls: [{ index: 0, id: `call_${r.id()}`, type: "function", function: { name: call.name, arguments: JSON.stringify(call.arguments) } }] });
    else emit({ role: "assistant", content: "已记录监督观察。" });
    response.write(`data: ${JSON.stringify({ id: "done", object: "chat.completion.chunk", created: 1, model: "guard-smoke", choices: [{ index: 0, delta: {}, finish_reason: call ? "tool_calls" : "stop" }] })}\n\n`);
    response.end("data: [DONE]\n\n");
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const agent = r.privateDir(path.join(temp, "agent"));
  r.write(path.join(agent, "models.json"), { providers: { "guard-smoke": { baseUrl: `http://127.0.0.1:${server.address().port}/v1`, api: "openai-completions", apiKey: "local-smoke-only", models: [{ id: "guard-smoke", name: "Guard smoke", reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 32000, maxTokens: 1000 }] } } });
  const sdk = await import(require("node:url").pathToFileURL(sdkEntry).href);
  const bridge = await makeBridge(temp, sdk.VERSION);
  let child, rexBlock;
  const observations = { sdkVersion: sdk.VERSION, externalModelCalls: false, modelTools: [] };
  try {
    const a = await bridge.create({ name: "progress", goal: "验证监督状态流", completionCriteria: ["目标未完成时有界干预"], schedule: { intervalSeconds: 60 } });
    const b = await bridge.create({ name: "independent", goal: "验证独立计时", completionCriteria: ["暂停不影响其他Guard"], hooks: ["timer"], schedule: { intervalSeconds: 120 } });
    const configA = bridge.guard(a.guardId), configB = bridge.guard(b.guardId);
    const stateA = () => r.read(path.join(r.location(bridge.targetId, a.guardId), "state.json"));
    const stateB = () => r.read(path.join(r.location(bridge.targetId, b.guardId), "state.json"));
    await until(stateA, state => state?.phase === "sleeping"); await until(stateB, state => state?.phase === "sleeping");
    observations.independentProcesses = stateA().process.pid !== stateB().process.pid;
    observations.independentSessions = stateA().sessionFile !== stateB().sessionFile;
    observations.scheduleSeconds = [stateA().schedule.intervalSeconds, stateB().schedule.intervalSeconds];
    const viewer = r.connect(r.credentials(configA));
    const attach = await viewer.request("attach", { after: 0 });
    const readonly = r.connect(r.credentials(configA));
    const second = await readonly.request("attach", { after: 0 });
    observations.singleWriter = attach.writable && !second.writable;
    try { await readonly.request("pause"); observations.readonlyDenied = false; } catch (error) { observations.readonlyDenied = error.code === "READ_ONLY"; }
    viewer.close(); readonly.close();
    await bridge.control(b.guardId, "pause");
    observations.pauseIsolation = stateB().phase === "paused" && stateA().enabled;
    const daemonPid = stateA().process.pid;
    observations.detachKeepsDaemon = r.alive(stateA().process) && daemonPid === stateA().process.pid;
    try { await r.request({ ...r.credentials(configA), token: "invalid" }, "inspect"); observations.invalidAuthDenied = false; } catch (error) { observations.invalidAuthDenied = error.code === "UNAUTHORIZED"; }
    bridge.waiting = 1;
    await r.request(r.credentials(configA), "wake", { reason: "target_settled" });
    await until(stateA, state => state?.phase === "waiting_user");
    observations.waitingUserDoesNotRunModel = modelCalls.length === 0;
    bridge.waiting = 0;
    const idleStatus = bridge.adapter.status;
    bridge.adapter.status = () => ({ idle: false, pending: false });
    await r.request(r.credentials(configA), "wake", { reason: "target_settled" });
    await until(stateA, state => state?.phase === "sleeping");
    observations.busyTargetDoesNotRunModel = modelCalls.length === 0;
    bridge.adapter.status = idleStatus;
    await bridge.event("settled", { aborted: true });
    observations.userAbortPausesAll = stateA().phase === "paused" && stateB().phase === "paused";
    await bridge.control(a.guardId, "resume");
    const final = await until(stateA, state => state?.phase === "needs_attention" && state.noProgress === 2, 30000);
    observations.noProgressStop = final.enabled === false && final.nextWakeAt === null;
    observations.interventions = bridge.ledger.filter(entry => entry.guardId === a.guardId && entry.state === "settled").length;
    await bridge.control(b.guardId, "schedule", { intervalSeconds: 10 });
    await bridge.control(b.guardId, "resume");
    await until(() => r.request(r.credentials(configB), "inspect"), snapshot => snapshot.events.some(event => event.kind === "run" && event.value.reason === "timer"), 15000);
    await bridge.control(b.guardId, "pause");
    observations.actualTimerWake = true;
    observations.timerDoesNotResumeOtherGuard = !stateA().enabled && stateA().noProgress === 2;
    if (process.argv.includes("--rex") && process.env.REX_BLOCK) {
      const { stdout } = await exec("rex", ["window", "new", "Guard smoke", "-s", process.env.REX_BLOCK, "--focus=false", "--shell=none", "--env", `CSL_AGENT_KIT_HOME=${temp}`, "--json", "--", process.execPath, path.join(kit, "bin/guards/client.js"), bridge.targetId, b.guardId], { timeout: 10000 });
      rexBlock = JSON.parse(stdout).block_ids[0];
      await until(() => r.request(r.credentials(configB), "inspect"), snapshot => snapshot.viewerBlock === rexBlock);
      const navigation = require(path.join(kit, "bin/guards/navigation.js"));
      const opened = await navigation.open(bridge, b.guardId);
      observations.rexOpenReusesClient = opened.reused && opened.blockId === rexBlock;
      await navigation.back(process.env.REX_BLOCK);
      observations.rexBack = true;
      await exec("rex", ["block", "close", rexBlock], { timeout: 10000 }); rexBlock = null;
      await until(() => r.request(r.credentials(configB), "inspect"), snapshot => !snapshot.viewerBlock);
      observations.rexCloseKeepsDaemon = r.alive(stateB().process);
    }
    const manualPeer = r.connect(r.credentials(configB));
    await manualPeer.request("attach", { after: 0 });
    const ledgerBeforeChat = bridge.ledger.length;
    const receipt = await manualPeer.request("chat", { text: "请只报告观察，不恢复自动监督。" });
    const inputFile = path.join(r.location(bridge.targetId, b.guardId), "inputs.json");
    await until(() => r.read(inputFile), value => value?.entries.some(entry => entry.id === receipt.inputId && entry.state === "settled"));
    observations.inputReceiptPersisted = true;
    observations.manualChatDoesNotResume = !stateB().enabled && bridge.ledger.length === ledgerBeforeChat;
    const pending = await manualPeer.request("chat", { text: "__hold_smoke__ 仅用于模拟中途退出" });
    await until(() => r.read(inputFile), value => value?.entries.some(entry => entry.id === pending.inputId && entry.state === "claimed"));
    const oldSessionFile = stateB().sessionFile;
    process.kill(stateB().process.pid, "SIGKILL");
    await until(() => stateB().process, value => r.alive(value) === false);
    manualPeer.close();
    const restart = await bridge.control(b.guardId, "resume");
    await until(stateB, state => state?.phase === "sleeping" && state.generation === bridge.guard(b.guardId).generation);
    observations.explicitCrashRecovery = restart.phase === "starting" && stateB().sessionFile === oldSessionFile;
    observations.crashInputUnknown = r.read(inputFile).entries.find(entry => entry.id === pending.inputId)?.state === "unknown";
    observations.modelTools = [...new Set(modelCalls)];
    const last = bridge.ledger.findLast(entry => entry.guardId === a.guardId && entry.state === "settled");
    const unknown = { ...last, wakeId: r.id(), state: "unknown" }; bridge.ledger.push(unknown); bridge.saveLedger();
    const before = bridge.ledger.length;
    try { await bridge.control(a.guardId, "resume"); observations.unknownBlocksResume = false; } catch (error) { observations.unknownBlocksResume = error.code === "UNKNOWN_DELIVERY"; }
    observations.unknownNotReplayed = bridge.ledger.length === before;
    await bridge.shutdown("reload");
    const reloaded = new TargetBridge(bridge.adapter);
    await reloaded.start({ reload: true });
    observations.reloadKeepsDaemon = r.alive(stateA().process) && stateA().process.pid === daemonPid;
    observations.reloadKeepsNoProgress = stateA().noProgress === 2;
    await reloaded.shutdown("quit");
    await until(stateA, state => state?.phase === "stopped"); await until(stateB, state => state?.phase === "stopped");
    observations.normalExitStopsAll = stateA().phase === "stopped" && stateB().phase === "stopped";
    child = fork(__filename, ["owner"], { env: { ...process.env, CSL_GUARD_SMOKE_ROOT: temp }, stdio: ["ignore", "ignore", "pipe", "ipc"] });
    const owned = await new Promise((resolve, reject) => { child.once("message", resolve); child.once("error", reject); child.once("exit", code => reject(new Error(`Smoke owner exited before ready: ${code}`))); setTimeout(() => reject(new Error("Crash owner startup timeout")), 20000).unref(); });
    const ownedState = () => r.read(path.join(r.location(owned.targetId, owned.guardId), "state.json"));
    const stoppedAt = Date.now(); child.kill("SIGKILL");
    await until(ownedState, state => state?.phase === "stopped" && r.alive(state.process) === false, 12000);
    observations.ownerCrashCleanupMs = Date.now() - stoppedAt;
    observations.ownerCrashStopsDaemon = r.alive(ownedState().process) === false;
    for (const [key, value] of Object.entries(observations)) if (typeof value === "boolean" && key !== "externalModelCalls" && !value) throw new Error(`Smoke scenario failed: ${key}`);
    if (observations.interventions !== 2) throw new Error(`Expected two consumed interventions, observed ${observations.interventions}`);
    console.log(JSON.stringify(observations, null, 2));
    fs.writeFileSync(path.join(__dirname, "guard-smoke-result.json"), `${JSON.stringify(observations, null, 2)}\n`);
  } finally {
    if (rexBlock) await exec("rex", ["block", "close", rexBlock], { timeout: 10000 }).catch(() => {});
    if (child && !child.killed) child.kill("SIGTERM");
    await bridge.shutdown("quit").catch(() => {});
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
    // The private temporary root is retained on failure for diagnosis. No secrets
    // from real auth configuration were copied into it.
    console.log(`Isolated smoke storage: ${temp}`);
  }
}
if (process.argv[2] === "owner") owner().catch(error => { console.error(error); process.exit(1); });
else main().catch(error => { console.error(error); process.exitCode = 1; });
