import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { execFileSync, execFile } from "node:child_process";
import { promisify } from "node:util";
const exec = promisify(execFile);

const require = createRequire(import.meta.url);
const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "cslui-"));
process.env.CSL_AGENT_KIT_HOME = temp;
process.env.PI_CODING_AGENT_DIR = path.join(temp, "agent");
const sdkEntry = process.env.CSL_GUARD_SDK_ENTRY || path.join(kit, "node_modules/@earendil-works/pi-coding-agent/dist/index.js");
const sdk = await import(pathToFileURL(sdkEntry).href);
const tui = await import(pathToFileURL(path.join(path.dirname(sdkEntry), "../node_modules/@earendil-works/pi-tui/dist/index.js")).href);
const runtime = require(path.join(kit, "bin/guards/runtime.js"));
const widgets = new Map(), errors = [], notices = [];
const theme = { fg: (_color, value) => value, bold: value => value };
const ui = new Proxy({ theme, setWidget(key, content) {
  if (content === undefined) widgets.delete(key);
  else widgets.set(key, typeof content === "function" ? content({ requestRender() {} }, theme) : new tui.Text(content.join("\n"), 0, 0));
}, notify(message, type) { notices.push({ message, type }); } }, { get(target, key) { return key in target ? target[key] : () => {}; } });
const settings = sdk.SettingsManager.inMemory({ extensions: [], packages: [], skills: [], compaction: { enabled: false }, retry: { enabled: false } });
const eventBus = sdk.createEventBus();
const resources = new sdk.DefaultResourceLoader({ cwd: temp, agentDir: process.env.PI_CODING_AGENT_DIR, settingsManager: settings, eventBus, additionalExtensionPaths: ["csl-panel", "csl-task-overlay", "csl-guard"].map(name => path.join(kit, `pi/extensions/${name}.ts`)), noExtensions: true, noContextFiles: true, noSkills: true, noPromptTemplates: true, noThemes: true });
let session, viewBlock;
const until = async (read, predicate) => { const end = Date.now() + 15000; while (Date.now() < end) { const value = await read(); if (predicate(value)) return value; await new Promise(resolve => setTimeout(resolve, 100)); } throw new Error("UI host smoke observation timeout"); };
try {
  execFileSync(process.execPath, [path.join(kit, "skills/meta/csl-tasks/shared/scripts/csl-tasks.js"), "--workspace", temp, "create", "guard-smoke", "--title", "Guard 面板冒烟", "--kind", "task", "--target", "T1: 面板可读"], { stdio: "pipe" });
  await resources.reload();
  if (resources.getExtensions().errors.length) throw new Error(JSON.stringify(resources.getExtensions().errors));
  const models = await sdk.ModelRuntime.create({ authPath: path.join(process.env.PI_CODING_AGENT_DIR, "auth.json"), modelsPath: null, allowModelNetwork: false, refreshOnCreate: false });
  const model = models.getModels()[0];
  if (!model) throw new Error("SDK static model catalogue is unavailable");
  ({ session } = await sdk.createAgentSession({ cwd: temp, agentDir: process.env.PI_CODING_AGENT_DIR, modelRuntime: models, model, thinkingLevel: "off", settingsManager: settings, resourceLoader: resources, sessionManager: sdk.SessionManager.create(temp, path.join(temp, "sessions")), tools: ["guard_manage", "task_focus"] }));
  await session.bindExtensions({ mode: "tui", uiContext: ui, onError: error => errors.push(error.message) });
  await session.prompt("/tasks");
  await session.prompt("/task-focus guard-smoke");
  await session.prompt(`/guard create ${JSON.stringify({ name: "面板监督", role: "检查展示", goal: "验证统一面板", completionCriteria: ["任务与Guard按固定顺序显示"], hooks: [], schedule: { intervalSeconds: 60 } })}`);
  const targetId = runtime.hash(`${session.sessionFile}\n${session.sessionId}`);
  const config = await until(() => runtime.list(targetId)[0], value => !!value);
  await until(() => runtime.read(path.join(runtime.location(targetId, config.guardId), "state.json")), value => ["sleeping", "watching", "stopped"].includes(value?.phase));
  await new Promise(resolve => setTimeout(resolve, 1200));
  const panel = widgets.get("csl-panel");
  if (!panel) throw new Error("Unified panel was not registered");
  const lines = panel.render(100);
  const plain = lines.map(line => line.replace(/\x1b\][^\x1b]*(?:\x1b\\|\x07)/g, "").replace(/\x1b\[[0-9;]*m/g, "")).join("\n");
  const snapshot = await runtime.request(runtime.credentials(config), "inspect");
  const observations = { sdkVersion: sdk.VERSION, extensionLoadErrors: errors, commands: session.extensionRunner.getRegisteredCommands().map(command => command.name), widgetKeys: [...widgets.keys()], taskBeforeGuard: plain.indexOf("This Session") >= 0 && plain.indexOf("This Session") < plain.indexOf("Guards"), guardVisible: plain.includes("面板监督"), focusedTaskRetainedAfterGuardRefresh: plain.includes("This Session"), fiveSupervisionTools: snapshot.toolNames.length === 5 && snapshot.toolNames.every(name => name.startsWith("guard_")), widths: {} };
  for (const width of [1, 2, 10, 40, 80]) observations.widths[width] = panel.render(width).every(line => tui.visibleWidth(line) <= width);
  eventBus.emit("csl:panel:section", { id: "tasks", content: undefined });
  observations.guardWithoutTasks = !panel.render(100).join("\n").includes("This Session") && panel.render(100).join("\n").includes("面板监督");
  eventBus.emit("csl:panel:ready", {});
  if (process.argv.includes("--rex") && process.env.REX_BLOCK) {
    const rendered = panel.render(100);
    const row = rendered.findIndex(line => line.includes("面板监督"));
    const result = panel.handleMouse({ type: "click", button: "left", x: 3, y: row, screenX: 3, screenY: row, width: 100, height: rendered.length, shift: false, alt: false, ctrl: false, clickCount: 1 });
    observations.fullscreenMouseDispatch = result?.handled === true;
    const attached = await until(() => runtime.request(runtime.credentials(config), "inspect"), value => !!value.viewerBlock);
    viewBlock = attached.viewerBlock;
    await session.prompt(`/guard back ${config.guardId}`);
    await exec("rex", ["block", "close", viewBlock], { timeout: 10000 }); viewBlock = null;
    observations.mouseOpensRexClient = true;
  }
  await session.prompt("/guard list");
  await session.prompt(`/guard pause ${config.guardId}`);
  const state = runtime.read(path.join(runtime.location(targetId, config.guardId), "state.json"));
  observations.pauseCommand = state.phase === "paused";
  await session.prompt(`/guard configure ${config.guardId} {"role":"更新后的监督职责"}`);
  const changed = await runtime.request(runtime.credentials(config), "inspect");
  observations.configureCommand = changed.role === "更新后的监督职责";
  await session.extensionRunner.emit({ type: "session_shutdown", reason: "quit" });
  await until(() => runtime.read(path.join(runtime.location(targetId, config.guardId), "state.json")), value => value?.phase === "stopped");
  observations.shutdownStopsGuard = true;
  observations.noModelPrompt = session.messages.filter(message => message.role === "assistant").length === 0;
  if (errors.length || Object.values(observations).some(value => typeof value === "boolean" && !value) || Object.values(observations.widths).some(value => !value)) throw new Error(JSON.stringify({ observations, notices, plain }, null, 2));
  const output = path.join(path.dirname(fileURLToPath(import.meta.url)), "pi-sdk-smoke-result.json");
  fs.writeFileSync(output, `${JSON.stringify(observations, null, 2)}\n`);
  console.log(JSON.stringify(observations, null, 2));
} finally {
  if (viewBlock) await exec("rex", ["block", "close", viewBlock], { timeout: 10000 }).catch(() => {});
  if (session) { await session.extensionRunner.emit({ type: "session_shutdown", reason: "quit" }).catch(() => {}); session.dispose(); }
  console.log(`Isolated UI smoke storage: ${temp}`);
}
