"use strict";

// 有界产品集成冒烟：真实 Guard 执行进程、SDK、IPC 和原生查看客户端。
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { spawn } = require("node:child_process");
const { pathToFileURL } = require("node:url");
const kit = path.resolve(__dirname, "../../../../..");
const r = require(path.join(kit, "bin/guards/runtime.js"));
const { TargetBridge } = require(path.join(kit, "bin/guards/bridge.js"));
const baseline = process.argv.includes("--baseline");
const traceFile = path.join(__dirname, "lifecycle-trace.jsonl");
fs.writeFileSync(traceFile, "");
const trace = (stage, details = {}) => {
  const entry = { at: new Date().toISOString(), stage, ...details };
  fs.appendFileSync(traceFile, JSON.stringify(entry) + "\n");
  console.log(JSON.stringify(entry));
};
process.on("uncaughtExceptionMonitor", error => trace("uncaught", { error: error.stack }));
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(read, accept, ms = 20000) {
  const deadline = Date.now() + ms;
  let value;
  while (Date.now() < deadline) { value = await read(); if (accept(value)) return value; await pause(50); }
  throw new Error("等待观察超时：" + JSON.stringify(value));
}
function check(value, message) { if (!value) throw new Error(message); }
async function main() {
  const temp = fs.mkdtempSync("/tmp/gctrl-");
  process.env.CSL_AGENT_KIT_HOME = temp;
  const sdkEntry = "/Users/caishilin/.local/share/mise/installs/node/22.22.3/lib/node_modules/@earendil-works/pi-coding-agent/dist/index.js";
  const sdk = await import(pathToFileURL(sdkEntry).href);
  let heldRequests = 0;
  const server = http.createServer(async (request, response) => {
    const chunks = []; for await (const chunk of request) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (JSON.stringify(body.messages.findLast(message => message.role === "user")).includes("__hold_control__")) { heldRequests++; return; }
    response.writeHead(200, { "Content-Type": "text/event-stream" });
    response.write(`data: ${JSON.stringify({ id: r.id(), object: "chat.completion.chunk", created: 1, model: "guard-control", choices: [{ index: 0, delta: { role: "assistant", content: "隔离模型观察完成。" }, finish_reason: null }] })}\n\n`);
    response.write(`data: ${JSON.stringify({ id: r.id(), object: "chat.completion.chunk", created: 1, model: "guard-control", choices: [{ index: 0, delta: {}, finish_reason: "stop" }] })}\n\n`);
    response.end("data: [DONE]\n\n");
  });
  let bridge, client, created, readonly, deniedOwner, manager, managerOwner, businessPrompts = 0;
  let output = "";
  const launchClient = () => {
    output = "";
    client = spawn(process.execPath, [path.join(kit, "bin/guards/client.js"), bridge.targetId, created.guardId], { env: { ...process.env }, stdio: ["pipe", "pipe", "pipe"] });
    client.stdout.on("data", value => { output += value.toString(); });
    client.stderr.on("data", value => { output += value.toString(); });
  };
  const observations = { mode: baseline ? "baseline" : "fixed", sdkVersion: sdk.VERSION, externalModelCalls: false };
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    const agentDir = r.privateDir(path.join(temp, "agent"));
    r.write(path.join(agentDir, "models.json"), { providers: { "guard-control": { baseUrl: `http://127.0.0.1:${server.address().port}/v1`, api: "openai-completions", apiKey: "local-only", models: [{ id: "guard-control", name: "Lifecycle smoke", reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 32000, maxTokens: 1000 }] } } });
    bridge = new TargetBridge({ cwd: temp, sessionId: r.id(), sessionFile: path.join(temp, "synthetic.jsonl"), agentDir, sdkEntry, sdkVersion: sdk.VERSION, model: { provider: "guard-control", id: "guard-control" }, thinkingLevel: "off", history: () => [], status: () => ({ idle: true, pending: false, lastResult: "合成目标" }), sendPrompt: () => { businessPrompts++; throw new Error("不得投递业务提示"); } });
    trace("create");
    created = await bridge.create({ name: "生命周期冒烟", goal: "验证控制", responsibilities: ["保留的职责"], completionCriteria: ["仅隔离观察"], hooks: ["timer"], schedule: { intervalSeconds: 300 } });
    const config = () => bridge.guard(created.guardId);
    const state = () => r.read(path.join(r.location(bridge.targetId, created.guardId), "state.json"));
    await until(state, value => value?.phase === "sleeping");
    if (!baseline) await bridge.control(created.guardId, "schedule", { intervalSeconds: 600 });
    const original = { pid: state().process.pid, generation: config().generation, sessionFile: state().sessionFile, responsibilities: config().responsibilities };
    trace("initial-viewer");
    launchClient();
    await until(() => output, value => value.includes("可输入消息"));
    if (!baseline) {
      client.stdin.write("__hold_control__ 仅验证生命周期不等待模型\n");
      await until(() => heldRequests, value => value > 0);
    }
    client.stdin.write(baseline ? "/pause\n" : "please pause this guard\n");
    await until(state, value => value.phase === "paused");
    observations.pauseKeepsExecutor = state().process.pid === original.pid && !state().enabled && state().nextWakeAt === null;
    if (baseline) {
      client.stdin.write("/resume\n");
      await until(() => output, value => value.includes("Use /guard resume from the target session"));
      observations.resumeRejectedInViewer = true;
      client.stdin.write("/stop\n");
      await until(state, value => value.phase === "stopped" && r.alive(value.process) === false);
      client.stdin.write("/restart\n");
      await until(() => output, value => value.includes("Current client is read-only or disconnected"));
      observations.restartUnavailableAfterStop = true;
    } else {
      await until(() => r.read(path.join(r.location(bridge.targetId, created.guardId), "inputs.json")), value => value.entries.some(input => input.text.includes("__hold_control__") && input.state === "unknown"));
      observations.pauseAbortsPendingModel = heldRequests > 0;
      client.stdin.write("恢复Guard\n");
      await until(state, value => value.enabled && value.phase === "sleeping");
      observations.resumeKeepsExecutor = state().process.pid === original.pid;
      trace("stop-restart");
      client.stdin.write("停止Guard\n");
      await until(state, value => value.phase === "stopped" && r.alive(value.process) === false);
      observations.stopConfirmsExit = true;
      client.stdin.write("重启Guard\n");
      await until(state, value => value.phase === "sleeping" && value.process.pid !== original.pid);
      await until(() => output, value => value.includes("可输入消息") && value.includes("重启"));
      const restarted = config();
      observations.restartKeepsIdentityAndHistory = restarted.guardId === created.guardId && state().sessionFile === original.sessionFile && JSON.stringify(restarted.responsibilities) === JSON.stringify(original.responsibilities);
      observations.restartChangesGeneration = restarted.generation !== original.generation;
      observations.restartPreservesSchedule = state().schedule.intervalSeconds === 600;
      client.stdin.write("请报告当前状态\n");
      await until(() => r.read(path.join(r.location(bridge.targetId, created.guardId), "inputs.json")), value => value?.entries.some(input => input.text === "请报告当前状态" && input.state === "settled"));
      observations.chatWorksAfterRestart = true;
      const chatPid = state().process.pid;
      client.stdin.write("不要停止Guard\n");
      await until(() => r.read(path.join(r.location(bridge.targetId, created.guardId), "inputs.json")), value => value?.entries.some(input => input.text === "不要停止Guard" && input.state === "settled"));
      observations.nonControlTextRemainsChat = state().process.pid === chatPid && state().enabled;
      trace("active-restart");
      const delayedSdk = path.join(temp, "delayed-sdk.mjs");
      fs.writeFileSync(delayedSdk, `export * from ${JSON.stringify(pathToFileURL(sdkEntry).href)};\nawait new Promise(resolve => setTimeout(resolve, 500));\n`);
      bridge.adapter.sdkEntry = delayedSdk;
      const beforeActiveRestart = state().process;
      client.stdin.write("重启Guard\n暂停Guard\n");
      await until(state, value => value.process?.pid !== beforeActiveRestart.pid && value.phase === "paused");
      const bootPaused = await until(() => r.request(r.credentials(config()), "inspect"), value => value.toolNames.length === 5 && value.phase === "paused");
      observations.activeRestartWaitsForExit = r.alive(beforeActiveRestart) === false;
      observations.pauseSurvivesInitialization = !bootPaused.enabled && bootPaused.nextWakeAt === null;
      client.stdin.write("恢复Guard\n");
      await until(state, value => value.enabled && value.phase === "sleeping");
      trace("main-reload");
      await bridge.shutdown("reload");
      bridge = new TargetBridge(bridge.adapter);
      await bridge.start({ reload: true });
      await until(() => output, value => value.includes("主会话控制连接已断开"));
      const reloadPid = state().process.pid;
      client.stdin.write("暂停Guard\n");
      await until(state, value => value.phase === "paused");
      observations.viewerControlRecoversAfterMainReload = state().process.pid === reloadPid;
      client.stdin.write("恢复Guard\n停止Guard\n");
      await until(state, value => value.phase === "stopped" && r.alive(value.process) === false);
      client.stdin.end(); client.kill("SIGTERM");
      await until(() => bridge.viewers.has(created.guardId), value => !value);
      trace("reopen-stopped");
      launchClient();
      await until(() => output, value => value.includes("控制：暂停 / 恢复 / 停止 / 重启"));
      observations.reopenStoppedDoesNotStartExecutor = r.alive(state().process) === false;
      client.stdin.write("重启Guard\n");
      await until(state, value => value.enabled && value.phase === "sleeping");
      observations.reopenedViewerCanRestart = state().sessionFile === original.sessionFile;
      await until(() => output, value => value.includes("可输入消息"));
      trace("readonly");
      readonly = r.connect(r.credentials(config()));
      const attached = await readonly.request("attach", { after: 0 });
      observations.readonlyHasNoControlToken = !attached.writable && !attached.controlToken;
      const auth = r.credentials(config(), "target");
      auth.identity.guardId = created.guardId; auth.identity.generation = config().generation;
      deniedOwner = r.connect(auth);
      try { await deniedOwner.request("viewer_attach", { guardToken: config().token, controlToken: "invalid" }); observations.readonlyDenied = false; }
      catch (error) { observations.readonlyDenied = error.code === "READ_ONLY"; }
      client.stdin.end(); client.kill("SIGTERM");
      await until(() => bridge.viewers.has(created.guardId), value => !value);
      manager = r.connect(r.credentials(config()));
      const writableManager = await manager.request("attach", { after: 0 });
      const managerAuth = r.credentials(config(), "target");
      managerAuth.identity.guardId = created.guardId; managerAuth.identity.generation = config().generation;
      managerOwner = r.connect(managerAuth);
      await managerOwner.request("viewer_attach", { guardToken: config().token, controlToken: writableManager.controlToken });
      trace("accepted-close");
      const detachGeneration = config().generation;
      const detachIdentity = state().process;
      let detachedDuringRestart = false;
      bridge.adapter.changed = rows => {
        if (!detachedDuringRestart && rows.some(row => row.guardId === created.guardId && row.phase === "stopped")) {
          detachedDuringRestart = true; managerOwner.close(); manager.close();
        }
      };
      const detachedRequest = managerOwner.request("viewer_control", { action: "restart" }, 20000).catch(() => null);
      await until(state, value => value.phase === "sleeping" && value.generation !== detachGeneration);
      await detachedRequest;
      observations.acceptedRestartSurvivesViewerClose = detachedDuringRestart && r.alive(detachIdentity) === false;
      delete bridge.adapter.changed;
      manager = r.connect(r.credentials(config()));
      const newManager = await manager.request("attach", { after: 0 });
      const newAuth = r.credentials(config(), "target"); newAuth.identity.guardId = created.guardId; newAuth.identity.generation = config().generation;
      managerOwner = r.connect(newAuth);
      await managerOwner.request("viewer_attach", { guardToken: config().token, controlToken: newManager.controlToken });
      trace("foreign-stale");
      const other = await bridge.create({ name: "其他Guard", goal: "隔离绑定", completionCriteria: ["无业务动作"], hooks: ["timer"], schedule: { intervalSeconds: 300 } });
      const otherState = () => r.read(path.join(r.location(bridge.targetId, other.guardId), "state.json"));
      await until(otherState, value => value?.phase === "sleeping");
      await bridge.control(other.guardId, "stop");
      const foreignConfig = bridge.guard(other.guardId);
      newAuth.identity.guardId = foreignConfig.guardId; newAuth.identity.generation = foreignConfig.generation;
      try { await managerOwner.request("viewer_attach", { guardToken: foreignConfig.token }); observations.foreignGuardBindingDenied = false; }
      catch (error) { observations.foreignGuardBindingDenied = error.code === "IDENTITY_MISMATCH" && r.alive(otherState().process) === false; }
      newAuth.identity.guardId = created.guardId; newAuth.identity.generation = config().generation;
      const oldGeneration = config().generation;
      await bridge.control(created.guardId, "restart");
      await until(state, value => value.phase === "sleeping" && value.generation !== oldGeneration);
      const currentPid = state().process.pid;
      try { await managerOwner.request("viewer_control", { action: "stop" }); observations.staleViewerDenied = false; }
      catch (error) { observations.staleViewerDenied = error.code === "IDENTITY_MISMATCH" && state().process.pid === currentPid; }
      manager.close(); managerOwner.close();
      launchClient();
      await until(() => output, value => value.includes("可输入消息"));
      trace("holds");
      const pidBeforeHold = state().process.pid;
      await bridge.event("settled", { aborted: true });
      client.stdin.write("重启Guard\n");
      await until(() => output, value => value.includes("TARGET_HELD") || value.includes("Target") && value.includes("held"));
      observations.userAbortNotCleared = bridge.stopped && state().process.pid === pidBeforeHold;
      await bridge.event("input");
      const pending = { guardId: created.guardId, wakeId: r.id(), state: "claimed", claimedAt: Date.now(), generation: config().generation };
      bridge.ledger.push(pending); bridge.saveLedger();
      client.stdin.write("重启Guard\n");
      await until(() => output, value => value.includes("PENDING_DELIVERY"));
      observations.pendingDeliveryNotInterrupted = state().process.pid === pidBeforeHold && pending.state === "claimed";
      bridge.received(`[CSL Guard 隔离 | guard=${created.guardId} | wake=${pending.wakeId}]`);
      await bridge.event("settled");
      bridge.ledger.push({ guardId: created.guardId, wakeId: r.id(), state: "unknown", reason: "隔离未知投递" }); bridge.saveLedger();
      client.stdin.write("重启Guard\n");
      await until(() => output, value => value.includes("UNKNOWN_DELIVERY") || value.includes("unknown"));
      observations.unknownDeliveryNotBypassed = state().process.pid === pidBeforeHold && bridge.ledger.some(entry => entry.state === "unknown");
      observations.noBusinessInterventions = businessPrompts === 0;
      trace("owner-exit");
      const generationBeforeOwnerExit = config().generation;
      await bridge.shutdown("quit");
      await until(state, value => value.phase === "stopped" && r.alive(value.process) === false);
      client.stdin.write("重启Guard\n");
      await until(() => output, value => value.includes("Guard IPC disconnected"));
      observations.mainExitPreventsRestart = config().generation === generationBeforeOwnerExit && r.alive(state().process) === false;
      for (const [key, value] of Object.entries(observations)) if (typeof value === "boolean" && key !== "externalModelCalls") check(value, "观察失败：" + key);
    }
    const result = path.join(__dirname, baseline ? "lifecycle-baseline.json" : "lifecycle-smoke-result.json");
    fs.writeFileSync(result, JSON.stringify(observations, null, 2) + "\n");
    console.log(JSON.stringify(observations, null, 2));
  } finally {
    trace("cleanup");
    readonly?.close(); deniedOwner?.close(); manager?.close(); managerOwner?.close();
    if (client) { client.stdin.end(); client.kill("SIGTERM"); }
    if (bridge) {
      await bridge.shutdown("quit");
      for (const config of bridge.configs()) {
        const state = () => r.read(path.join(r.location(bridge.targetId, config.guardId), "state.json"));
        await until(state, value => value?.spawnFailed || value?.process && r.alive(value.process) === false, 10000);
      }
    }
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
    fs.rmSync(temp, { recursive: true, force: true });
    trace("cleaned");
  }
}
main().catch(error => { trace("failed", { error: error.stack }); console.error(error.stack); process.exitCode = 1; });
