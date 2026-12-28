import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";

const kit = "/Users/caishilin/Desktop/personal/csl-agent-kit";
const sdkRoot = "/Users/caishilin/.local/share/mise/installs/node/22.22.3/lib/node_modules/@earendil-works/pi-coding-agent";
const evidence = path.dirname(new URL(import.meta.url).pathname);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "guard-preview-"));
process.env.PI_CODING_AGENT_DIR = path.join(temp, "agent");
process.env.PI_OFFLINE = "1";
const sdk = await import(`${sdkRoot}/dist/index.js`);
const { visibleWidth } = await import(`${sdkRoot}/node_modules/@earendil-works/pi-tui/dist/index.js`);
const settingsManager = sdk.SettingsManager.inMemory({ quietStartup: true, compaction: { enabled: false }, retry: { enabled: false }, tuiMode: "fullscreen" });
let runtime, mode, input, resize;
const delay = () => new Promise(resolve => setTimeout(resolve, 40));
const observations = { sdkVersion: sdk.VERSION, suiteRun: false, modelRequests: 0, realGuardActions: 0, observations: [] };
const requireObservation = (value, label) => { if (!value) throw new Error(label); observations.observations.push(label); };
try {
  const modelRuntime = await sdk.ModelRuntime.create({ authPath: path.join(temp, "auth.json"), modelsPath: null, allowModelNetwork: false, refreshOnCreate: false });
  const model = modelRuntime.getModels()[0];
  const factory = async ({ sessionManager }) => {
    const services = await sdk.createAgentSessionServices({ cwd: temp, agentDir: process.env.PI_CODING_AGENT_DIR, modelRuntime, settingsManager, resourceLoaderOptions: { noExtensions: true, noContextFiles: true, noSkills: true, noPromptTemplates: true, noThemes: true, additionalExtensionPaths: [path.join(kit, "pi/extensions/csl-guard-preview.ts")] } });
    const created = await sdk.createAgentSessionFromServices({ services, sessionManager, model, thinkingLevel: "off", tools: [] });
    return { ...created, services, diagnostics: services.diagnostics };
  };
  runtime = await sdk.createAgentSessionRuntime(factory, { cwd: temp, agentDir: process.env.PI_CODING_AGENT_DIR, sessionManager: sdk.SessionManager.inMemory(temp) });
  const terminal = { start(onInput, onResize) { input = onInput; resize = onResize; }, stop() {}, write() {}, columns: 132, rows: 46, kittyProtocolActive: true, moveBy() {}, hideCursor() {}, showCursor() {}, clearLine() {}, clearFromCursor() {}, clearScreen() {}, setTitle() {}, setProgress() {}, setProgramStatus() {} };
  mode = new sdk.InteractiveMode(runtime, { tuiMode: "fullscreen", terminal });
  await mode.init();
  const component = () => mode.ui.getFocusedComponent();
  const screen = () => { mode.ui.renderNow(true); return (mode.renderer.previousScreen || mode.renderer.previousLines).map(stripVTControlCharacters).join("\n"); };
  const send = async text => { input("\x1b[200~" + text + "\x1b[201~"); input("\r"); await delay(); screen(); };
  mode.editor.setText("Parent draft retained");
  let pending = runtime.session.prompt("/guard-preview");
  await delay();
  requireObservation(screen().includes("DESIGN PREVIEW"), "Extension command opens a real InteractiveMode overlay");
  requireObservation(screen().includes("MODEL") && screen().includes("COMPLETION"), "Top panel includes status and configuration");
  const railHeader = () => component().render(Math.floor(terminal.columns * 0.92)).slice(1, component().bodyTop - 3);
  const waitingRail = railHeader();
  requireObservation(waitingRail.every(line => stripVTControlCharacters(line).startsWith("┃")), "Signal rail spans the complete pinned header");
  requireObservation(waitingRail.filter(line => /\x1b\[48[;:]/.test(line)).length === 1, "Only the status strip has a background fill");
  const waitingRailColor = waitingRail[0];
  input("\x12"); await delay(); screen();
  requireObservation(railHeader()[0] !== waitingRailColor, "Signal rail changes color when supervision resumes");
  input("\x12"); await delay();
  await send("/pause");
  const pausedRail = railHeader()[0];
  await send("/stop");
  requireObservation(railHeader()[0] !== pausedRail, "Stopped and paused states have distinct signal colors");
  component().setPhase("waiting_user");
  const gallery = component();
  requireObservation(gallery.messages.length === 23, "Gallery contains 23 authored message samples");
  requireObservation(gallery.scroll.scrollTop === 0, "Gallery initially opens at its first message");
  const pageFrames = [];
  for (let page = 0; page < 100; page++) {
    pageFrames.push(screen());
    const offset = gallery.scroll.scrollTop;
    input("\x1b[6~");
    await delay();
    screen();
    if (gallery.scroll.scrollTop === offset) break;
  }
  const pagedText = pageFrames.join("\n");
  for (const label of ["SYSTEM", "USER", "ASSISTANT", "THINKING", "TOOL CALL", "TOOL RESULT", "MCP INVOKE", "PROGRESS", "PERMISSION", "ERROR", "RETRY", "CANCELLED", "ATTACHMENT", "SUMMARY", "RUNNING", "STREAMING", "TRUNCATED", "COMPACTED", "DELIVERED"]) {
    requireObservation(pagedText.includes(label), `Message gallery visibly renders ${label}`);
  }
  fs.writeFileSync(path.join(evidence, "gallery-pages.txt"), pagedText + "\n");
  requireObservation(pagedText.includes("sample only") && pagedText.includes("not a model's private reasoning"), "Permission and thinking samples disclose their illustrative nature");
  await send("/samples");
  requireObservation(component().messages.length === 23 && component().scroll.scrollTop === 0, "/samples restores the complete gallery at its beginning");
  fs.writeFileSync(path.join(evidence, "desktop.ansi"), component().render(120).join("\n") + "\n");
  input("\x12"); await delay();
  requireObservation(screen().includes("Watching session"), "Ctrl+R resumes the sample Guard");
  await send("/schedule 180");
  requireObservation(screen().includes("Every 180s"), "Schedule command updates the pinned configuration");
  await send("/thinking medium");
  requireObservation(screen().includes("Thinking: medium"), "Thinking command updates the configuration");
  await send("Hello from the terminal preview");
  requireObservation(screen().includes("Nothing was sent to a live Guard"), "Editor submission produces a local preview response");
  for (const width of [38, 48, 80, 120, 170]) {
    const rendered = component().render(width);
    requireObservation(rendered.every(line => visibleWidth(line) <= width), `Rendered lines fit ${width} columns`);
  }
  terminal.columns = 60; terminal.rows = 32; resize(); screen();
  const previewWidth = Math.floor(terminal.columns * 0.92);
  const before = component().render(previewWidth);
  const header = before.slice(0, component().bodyTop).map(stripVTControlCharacters);
  const scrollBefore = component().scroll.scrollTop;
  input("\x1b[5~"); await delay();
  const after = component().render(previewWidth);
  requireObservation(JSON.stringify(header) === JSON.stringify(after.slice(0, component().bodyTop).map(stripVTControlCharacters)) && component().scroll.scrollTop < scrollBefore, "PageUp scrolls messages without moving the top panel");
  input("\x1b[6~"); await delay(); screen();
  requireObservation(component().scroll.scrollTop > 0, "PageDown scrolls the bounded message viewport");
  input("\t"); await delay(); requireObservation(screen().includes("ACTIVITY · SIMULATED"), "Tab selects the activity view");
  input("\t"); await delay(); requireObservation(screen().includes("CONFIGURATION · PREVIEW ONLY") || component().tab === 2, "Tab selects the configuration view");
  input("\t"); await delay(); screen();
  const c = component();
  const screenLines = screen().split("\n");
  const checkY = screenLines.findIndex(line => line.includes("[Check]"));
  const checkX = screenLines[checkY].indexOf("[Check]");
  input(`\x1b[<0;${checkX + 3};${checkY + 1}M`);
  input(`\x1b[<0;${checkX + 3};${checkY + 1}m`);
  await delay(); requireObservation(screen().includes("Preview check complete") && c.messages.at(-1).text.includes("No instruction was dispatched"), "Mouse control invokes the simulated manual check");
  input("\x13"); await delay(); requireObservation(screen().includes("Stopped"), "Ctrl+S stops the sample supervision");
  const widths = [];
  for (const rows of [10, 20, 24, 26, 28, 30, 32, 46]) {
    terminal.rows = rows; resize();
    for (const columns of [24, 48, 80, 132]) {
      const w = Math.max(1, Math.floor(columns * 0.92));
      const lines = component().render(w);
      widths.push({ rows, width: w, outputRows: lines.length });
      requireObservation(lines.every(line => visibleWidth(line) <= w) && lines.length <= Math.max(1, rows - 2), `Resize stays bounded at ${columns}×${rows}`);
    }
  }
  observations.sizes = widths;
  terminal.columns = 60; terminal.rows = 32; resize(); screen();
  fs.writeFileSync(path.join(evidence, "narrow.ansi"), component().render(52).join("\n") + "\n");
  requireObservation(!/[\u4e00-\u9fff]/.test(screen()), "Visible prototype text is English");
  await send("/samples");
  requireObservation(component().messages.length === 23, "Gallery reset also discards temporary chat messages");
  input("\x1b"); await pending; await delay();
  requireObservation(mode.editor.getText() === "Parent draft retained" && runtime.session.messages.length === 0, "Closing restores the parent editor and leaves model context unchanged");
  mode.switchTuiMode("regular");
  pending = runtime.session.prompt("/guard-preview"); await delay();
  requireObservation(screen().includes("DESIGN PREVIEW"), "Overlay also opens in regular terminal mode");
  input("\x12"); await delay(); requireObservation(screen().includes("Watching session"), "Regular mode supports keyboard controls");
  input("\x1b"); await pending; await delay();
  observations.status = "passed";
} finally {
  await runtime?.dispose();
  mode?.ui.stop({ preserveScreen: true }); mode?.footerDataProvider.dispose();
  for (const cleanup of mode?.signalCleanupHandlers || []) cleanup();
  fs.rmSync(temp, { recursive: true, force: true });
}
fs.writeFileSync(path.join(evidence, "observations.json"), JSON.stringify(observations, null, 2) + "\n");
console.log(JSON.stringify(observations, null, 2));
