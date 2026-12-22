"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { spawn } = require("node:child_process");
const { pathToFileURL } = require("node:url");
const kit = path.resolve(__dirname, "../../../../..");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "cslrr-"));
process.env.CSL_AGENT_KIT_HOME = temp;
const r = require(path.join(kit, "bin/guards/runtime.js"));
const { TargetBridge } = require(path.join(kit, "bin/guards/bridge.js"));
const sdkEntry = process.env.CSL_GUARD_SDK_ENTRY || path.join(kit, "node_modules/@earendil-works/pi-coding-agent/dist/index.js");
const beforeFix = process.argv.includes("--observe-before-fix");
const marker = "历史补齐专用回复：已保存的公开内容。";
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(read, predicate, timeout = 15000) {
  const end = Date.now() + timeout;
  let value;
  while (Date.now() < end) { value = await read(); if (predicate(value)) return value; await delay(100); }
  throw new Error(`Review smoke timed out: ${JSON.stringify(value)}`);
}
async function main() {
  const server = http.createServer(async (request, response) => {
    const chunks = []; for await (const chunk of request) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const user = body.messages.findLastIndex(message => message.role === "user");
    const invalid = JSON.stringify(body.messages[user]).includes("__invalid_schedule__");
    const call = invalid && !body.messages.slice(user + 1).some(message => message.role === "tool");
    const delta = call ? { role: "assistant", tool_calls: [{ index: 0, id: `call_${r.id()}`, type: "function", function: { name: "guard_schedule", arguments: JSON.stringify({ cron: "0 0 31 2 *", timeZone: "UTC" }) } }] } : { role: "assistant", content: invalid ? "计划修改请求已处理。" : marker };
    response.writeHead(200, { "Content-Type": "text/event-stream" });
    for (const [part, finish] of [[delta, null], [{}, call ? "tool_calls" : "stop"]]) response.write(`data: ${JSON.stringify({ id: "review-smoke", object: "chat.completion.chunk", created: 1, model: body.model, choices: [{ index: 0, delta: part, finish_reason: finish }] })}\n\n`);
    response.end("data: [DONE]\n\n");
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const agentDir = r.privateDir(path.join(temp, "agent"));
  r.write(path.join(agentDir, "models.json"), { providers: { "review-smoke": { baseUrl: `http://127.0.0.1:${server.address().port}/v1`, api: "openai-completions", apiKey: "local-only", models: [{ id: "review-smoke", name: "Review smoke", reasoning: false, input: ["text"], contextWindow: 32000, maxTokens: 1000, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } }] } } });
  const sdk = await import(pathToFileURL(sdkEntry).href);
  const bridge = new TargetBridge({ cwd: temp, sessionId: r.id(), sessionFile: path.join(temp, "target.jsonl"), model: { provider: "review-smoke", id: "review-smoke" }, thinkingLevel: "off", agentDir, sdkEntry, sdkVersion: sdk.VERSION, history: () => [], status: () => ({ idle: false, pending: false }), sendPrompt() { throw new Error("This smoke must not submit target interventions"); } });
  let viewer;
  const peers = [];
  const observations = { sdkVersion: sdk.VERSION, beforeFix, externalModelCalls: false };
  try {
    const create = async (name, hooks) => {
      const created = await bridge.create({ name, goal: "验证审查发现", completionCriteria: ["失败操作保留原状态，恢复可见公开历史"], hooks, schedule: { intervalSeconds: 10 } });
      const state = () => r.read(path.join(r.location(bridge.targetId, created.guardId), "state.json"));
      await until(state, value => ["sleeping", "watching"].includes(value?.phase));
      return { guardId: created.guardId, config: bridge.guard(created.guardId), state };
    };
    const control = await create("control-plan", ["timer"]);
    const oldControl = control.state();
    try { await bridge.control(control.guardId, "schedule", { cron: "0 0 31 2 *", timeZone: "UTC" }); observations.invalidControlRejected = false; }
    catch (error) { observations.invalidControlRejected = error.code === "INVALID_CRON"; }
    const controlSnapshot = await r.request(r.credentials(control.config), "inspect");
    observations.controlPlanUnchanged = JSON.stringify(controlSnapshot.schedule) === JSON.stringify(oldControl.schedule);
    observations.controlDeadlineUnchanged = controlSnapshot.nextWakeAt === oldControl.nextWakeAt;
    if (!observations.controlPlanUnchanged) await bridge.control(control.guardId, "pause");

    const tool = await create("tool-plan", ["timer"]);
    const oldTool = tool.state();
    const toolPeer = r.connect(r.credentials(tool.config)); peers.push(toolPeer);
    await toolPeer.request("attach", { after: 0 });
    const input = await toolPeer.request("chat", { text: "__invalid_schedule__ 请通过 guard_schedule 请求这个无效日期。" });
    await until(() => r.read(path.join(r.location(bridge.targetId, tool.guardId), "inputs.json")), value => value?.entries.some(entry => entry.id === input.inputId && entry.state === "settled"));
    const toolSnapshot = await toolPeer.request("inspect");
    observations.toolPlanUnchanged = JSON.stringify(toolSnapshot.schedule) === JSON.stringify(oldTool.schedule);
    observations.toolDeadlineUnchanged = toolSnapshot.nextWakeAt === oldTool.nextWakeAt;
    if (!observations.toolPlanUnchanged) await bridge.control(tool.guardId, "pause");

    const restored = await create("restored-history", []);
    const historyPeer = r.connect(r.credentials(restored.config)); peers.push(historyPeer);
    await historyPeer.request("attach", { after: 0 });
    const historyInput = await historyPeer.request("chat", { text: "请产生一条可恢复的公开回复。" });
    await until(() => r.read(path.join(r.location(bridge.targetId, restored.guardId), "inputs.json")), value => value?.entries.some(entry => entry.id === historyInput.inputId && entry.state === "settled"));
    const oldSessionFile = restored.state().sessionFile;
    process.kill(restored.state().process.pid, "SIGKILL");
    await until(() => restored.state().process, value => r.alive(value) === false);
    historyPeer.close();
    await bridge.control(restored.guardId, "resume");
    const config = bridge.guard(restored.guardId);
    await until(restored.state, value => value?.generation === config.generation && value.phase === "watching");
    const probe = r.connect(r.credentials(config)); peers.push(probe);
    const attached = await probe.request("attach", { after: 0 });
    observations.restoredSameSession = attached.snapshot.sessionFile === oldSessionFile;
    observations.snapshotHasPublicHistory = attached.snapshot.history.some(item => item.role === "assistant" && item.text === marker);
    observations.emptyEventCacheSignalsGap = attached.gap;
    probe.close();
    let output = "";
    viewer = spawn(process.execPath, [path.join(kit, "bin/guards/client.js"), bridge.targetId, restored.guardId], { cwd: temp, env: process.env, stdio: ["pipe", "pipe", "pipe"] });
    viewer.stdout.on("data", chunk => { output = (output + chunk.toString("utf8")).slice(-128000); });
    viewer.stderr.on("data", chunk => { output = (output + chunk.toString("utf8")).slice(-128000); });
    await until(() => output, value => /可输入消息|只读客户端/.test(value));
    observations.clientShowsRestoredHistory = output.includes(marker);
    observations.historyNotDuplicatedWithReplay = (output.match(new RegExp(marker, "g")) || []).length === 1;
    viewer.stdin.end("/detach\n");
    await until(() => viewer.exitCode, value => value !== null);

    if (observations.controlPlanUnchanged && observations.toolPlanUnchanged) {
      await until(control.state, value => value?.nextWakeAt > oldControl.nextWakeAt);
      await until(tool.state, value => value?.nextWakeAt > oldTool.nextWakeAt);
      observations.originalTimersContinue = r.alive(control.state().process) === true && r.alive(tool.state().process) === true;
    } else observations.originalTimersContinue = false;
    const file = beforeFix ? "review-regression-before.json" : "review-regression-result.json";
    fs.writeFileSync(path.join(__dirname, file), `${JSON.stringify(observations, null, 2)}\n`);
    console.log(JSON.stringify(observations, null, 2));
    if (Object.entries(observations).some(([key, value]) => !["beforeFix", "externalModelCalls"].includes(key) && value === false)) process.exitCode = 1;
  } finally {
    viewer?.kill("SIGTERM"); for (const peer of peers) peer.close();
    await bridge.shutdown("quit");
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
    console.log(`Isolated review smoke storage: ${temp}`);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
