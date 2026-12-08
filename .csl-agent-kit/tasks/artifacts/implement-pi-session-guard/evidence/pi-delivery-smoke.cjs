"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { pathToFileURL } = require("node:url");
const kit = path.resolve(__dirname, "../../../../..");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "csld-"));
process.env.CSL_AGENT_KIT_HOME = temp;
process.env.PI_CODING_AGENT_DIR = path.join(temp, "agent");
const r = require(path.join(kit, "bin/guards/runtime.js"));
const sdkEntry = process.env.CSL_GUARD_SDK_ENTRY || path.join(kit, "node_modules/@earendil-works/pi-coding-agent/dist/index.js");
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const until = async (read, predicate) => { const end = Date.now() + 25000; while (Date.now() < end) { const value = read(); if (predicate(value)) return value; await delay(100); } throw new Error("Pi delivery smoke timed out"); };
async function main() {
  const server = http.createServer(async (request, response) => {
    const chunks = []; for await (const chunk of request) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const steps = [
      { name: "guard_target_status", arguments: {} },
      { name: "guard_report", arguments: { action: "continue", evidence: "当前工作会话公开回复仍说明条件未满足，没有新增产物证据。", progress: false } },
      { name: "guard_target_prompt", arguments: { prompt: "请核对当前未满足的条件，在已有授权范围内完成下一步并提供产物证据。", reason: "交付条件仍未满足" } },
    ];
    const lastUser = body.messages.findLastIndex(message => message.role === "user");
    const step = body.messages.slice(lastUser + 1).filter(message => message.role === "tool").length;
    const call = body.model === "guard-smoke" ? steps[step] : null;
    const delta = call ? { role: "assistant", tool_calls: [{ index: 0, id: `call_${r.id()}`, type: "function", function: { name: call.name, arguments: JSON.stringify(call.arguments) } }] } : { role: "assistant", content: body.model === "target-smoke" ? "目标仍有未满足条件；没有新增产物证据。" : "已记录监督观察。" };
    response.writeHead(200, { "Content-Type": "text/event-stream" });
    for (const [part, finish] of [[delta, null], [{}, call ? "tool_calls" : "stop"]]) response.write(`data: ${JSON.stringify({ id: "local-smoke", object: "chat.completion.chunk", created: 1, model: body.model, choices: [{ index: 0, delta: part, finish_reason: finish }] })}\n\n`);
    response.end("data: [DONE]\n\n");
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const sdk = await import(pathToFileURL(sdkEntry).href);
  r.write(path.join(process.env.PI_CODING_AGENT_DIR, "models.json"), { providers: { "delivery-smoke": { baseUrl: `http://127.0.0.1:${server.address().port}/v1`, api: "openai-completions", apiKey: "local-only", models: ["target-smoke", "guard-smoke"].map(id => ({ id, name: id, reasoning: false, input: ["text"], contextWindow: 32000, maxTokens: 1000, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } })) } } });
  let session;
  const errors = [];
  try {
    const settings = sdk.SettingsManager.inMemory({ packages: [], extensions: [], retry: { enabled: false }, compaction: { enabled: false } });
    const resources = new sdk.DefaultResourceLoader({ cwd: temp, agentDir: process.env.PI_CODING_AGENT_DIR, settingsManager: settings, noExtensions: true, noSkills: true, noPromptTemplates: true, noThemes: true, noContextFiles: true, additionalExtensionPaths: [path.join(kit, "pi/extensions/csl-guard.ts")] });
    await resources.reload();
    if (resources.getExtensions().errors.length) throw new Error(JSON.stringify(resources.getExtensions().errors));
    const models = await sdk.ModelRuntime.create({ authPath: path.join(process.env.PI_CODING_AGENT_DIR, "auth.json"), modelsPath: path.join(process.env.PI_CODING_AGENT_DIR, "models.json"), allowModelNetwork: false });
    ({ session } = await sdk.createAgentSession({ cwd: temp, agentDir: process.env.PI_CODING_AGENT_DIR, modelRuntime: models, model: models.getModel("delivery-smoke", "target-smoke"), thinkingLevel: "off", resourceLoader: resources, settingsManager: settings, sessionManager: sdk.SessionManager.create(temp, path.join(temp, "sessions")), tools: ["guard_manage"] }));
    await session.bindExtensions({ mode: "json", onError: error => errors.push(error.message) });
    await session.prompt(`/guard create ${JSON.stringify({ name: "真实投递检查", goal: "检查当前任务交付", completionCriteria: ["有可核查的新产物"], model: { provider: "delivery-smoke", id: "guard-smoke" }, hooks: ["target_settled"], schedule: { intervalSeconds: 60 } })}`);
    const targetFile = fs.existsSync(session.sessionFile) ? fs.realpathSync(session.sessionFile) : path.resolve(session.sessionFile);
    const targetId = r.hash(`${targetFile}\n${session.sessionId}`);
    const config = r.list(targetId)[0];
    if (!config) throw new Error("Guard command did not create its definition");
    const state = () => r.read(path.join(r.location(targetId, config.guardId), "state.json"));
    await until(state, value => ["sleeping", "watching"].includes(value?.phase));
    await session.prompt("这是隔离的交付冒烟场景，请报告目标仍未满足的状态。", { expandPromptTemplates: false });
    await until(state, value => value?.phase === "needs_attention" && value.noProgress === 2);
    await session.waitForIdle();
    const delivered = session.messages.filter(message => message.role === "user" && (typeof message.content === "string" ? message.content : message.content.filter(block => block.type === "text").map(block => block.text).join("\n")).startsWith("[CSL Guard "));
    const inbox = r.read(path.join(r.location(targetId), "inbox.json"));
    const observation = { sdkVersion: sdk.VERSION, externalModelCalls: false, actualTargetSdkSession: true, userRoleGuardMessages: delivered.length, settledLedgerEntries: inbox.entries.filter(entry => entry.state === "settled").length, noProgress: state().noProgress, automaticSupervisionStopped: !state().enabled && state().nextWakeAt === null, extensionErrors: errors };
    if (delivered.length !== 2 || observation.settledLedgerEntries !== 2 || !observation.automaticSupervisionStopped || errors.length) throw new Error(JSON.stringify(observation));
    fs.writeFileSync(path.join(__dirname, "pi-delivery-smoke-result.json"), `${JSON.stringify(observation, null, 2)}\n`);
    console.log(JSON.stringify(observation, null, 2));
  } finally {
    if (session) { await session.extensionRunner.emit({ type: "session_shutdown", reason: "quit" }).catch(() => {}); session.dispose(); }
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
    console.log(`Isolated Pi delivery storage: ${temp}`);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
