import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { stripVTControlCharacters } from "node:util";
const kit = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../../../../..");
const temp = fs.mkdtempSync("/tmp/gnative-");
const agentDir = path.join(temp, "agent"); fs.mkdirSync(agentDir);
process.env.CSL_AGENT_KIT_HOME = temp; process.env.PI_CODING_AGENT_DIR = agentDir; process.env.PI_OFFLINE = "1";
const require = createRequire(import.meta.url);
const sdk = await import("/Users/caishilin/.local/share/mise/installs/node/22.22.3/lib/node_modules/@earendil-works/pi-coding-agent/dist/index.js");
let runtime, mode;
try {
  fs.writeFileSync(path.join(agentDir, "models.json"), JSON.stringify({ providers: { "guard-native": { baseUrl: "http://127.0.0.1:1/v1", api: "openai-completions", apiKey: "unused", models: [{ id: "guard-native", name: "Native UI probe", reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 32000, maxTokens: 1000 }] } } }));
  const modelRuntime = await sdk.ModelRuntime.create({ authPath: path.join(agentDir, "auth.json"), modelsPath: path.join(agentDir, "models.json"), allowModelNetwork: false });
  const settingsManager = sdk.SettingsManager.inMemory({ quietStartup: true, compaction: { enabled: false }, retry: { enabled: false }, tuiMode: "fullscreen" });
  const factory = async ({ sessionManager }) => {
    const services = await sdk.createAgentSessionServices({ cwd: temp, agentDir, modelRuntime, settingsManager, resourceLoaderOptions: { noExtensions: true, noContextFiles: true, noSkills: true, noPromptTemplates: true, noThemes: true, additionalExtensionPaths: [path.join(kit, "pi/extensions/csl-guard.ts")] } });
    const created = await sdk.createAgentSessionFromServices({ services, sessionManager, model: modelRuntime.getModel("guard-native", "guard-native"), thinkingLevel: "off", tools: ["guard_manage"] });
    return { ...created, services, diagnostics: services.diagnostics };
  };
  runtime = await sdk.createAgentSessionRuntime(factory, { cwd: temp, agentDir, sessionManager: sdk.SessionManager.create(temp, path.join(temp, "sessions")) });
  let onInput, opens = 0;
  const terminal = { start(input) { onInput = input; }, stop() {}, write() {}, columns: 136, rows: 40, kittyProtocolActive: true, moveBy() {}, hideCursor() {}, showCursor() {}, clearLine() {}, clearFromCursor() {}, clearScreen() {}, setTitle() {}, setProgress() {}, setProgramStatus() {} };
  mode = new sdk.InteractiveMode(runtime, { tuiMode: "fullscreen", terminal });
  const nav = require(path.join(kit, "bin/guards/navigation.js"));
  nav.openDeployment = async () => { opens++; return { observed: true }; };
  await mode.init();
  mode.ui.renderNow(true);
  const screen = mode.renderer.previousScreen.map(stripVTControlCharacters);
  const y = screen.findIndex(line => line.includes("🛡 Guard"));
  const x = y >= 0 ? screen[y].indexOf("🛡 Guard") : -1;
  if (x >= 0) {
    onInput(`\x1b[<0;${x + 1};${y + 1}M`); onInput(`\x1b[<0;${x + 1};${y + 1}m`);
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  const beforeReloadOpens = opens;
  await runtime.session.reload();
  require(path.join(kit, "bin/guards/navigation.js")).openDeployment = async () => { opens++; return { observed: true }; };
  mode.ui.renderNow(true);
  const reloadedScreen = mode.renderer.previousScreen.map(stripVTControlCharacters);
  const reloadY = reloadedScreen.findIndex(line => line.includes("🛡 Guard"));
  onInput(`\x1b[<0;1;${reloadY + 1}M`); onInput(`\x1b[<0;1;${reloadY + 1}m`);
  await new Promise(resolve => setTimeout(resolve, 50));
  const afterReloadOpened = opens > beforeReloadOpens;
  mode.switchTuiMode("regular"); mode.switchTuiMode("fullscreen"); mode.ui.renderNow(true);
  const switchedScreen = mode.renderer.previousScreen.map(stripVTControlCharacters);
  const switchY = switchedScreen.findIndex(line => line.includes("🛡 Guard"));
  const beforeSwitchOpens = opens;
  onInput(`\x1b[<0;1;${switchY + 1}M`); onInput(`\x1b[<0;1;${switchY + 1}m`);
  await new Promise(resolve => setTimeout(resolve, 50));
  const observed = { sdkVersion: sdk.VERSION, realInteractiveMode: true, statusVisible: y >= 0, mouseOpenedEntry: beforeReloadOpens > 0, afterReloadOpened, afterModeSwitchOpened: opens > beforeSwitchOpens, footerMouseName: mode.footerContainer.handleMouse.name, footerRenderName: mode.footerContainer.render.name, widgetExists: mode.extensionWidgetsBelow.has("csl-guard-status"), testsRun: false, modelCalls: 0 };
  fs.writeFileSync(new URL("./native-host-result.json", import.meta.url), JSON.stringify(observed, null, 2) + "\n");
  console.log(JSON.stringify(observed, null, 2));
} finally {
  await runtime?.dispose();
  mode?.ui.stop({ preserveScreen: true }); mode?.footerDataProvider.dispose();
  for (const cleanup of mode?.signalCleanupHandlers || []) cleanup();
  fs.rmSync(temp, { recursive: true, force: true });
}
