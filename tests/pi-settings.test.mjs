import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import test from "node:test";
import { getKeybindings, visibleWidth } from "@earendil-works/pi-tui";
import { ModelRuntime } from "@earendil-works/pi-coding-agent";
import { limits, setOverride } from "../pi/lib/csl-settings.ts";
import { retention } from "../pi/lib/subagent-inventory.ts";
import guard from "../bin/guards/model-settings.js";
import cslSettings from "../pi/extensions/csl-settings.ts";
import { loadReviewSettings, validateResolvedReview, resolveReviewSettings, saveReviewSettings, resolveTaskMode } from "../pi/lib/csl-settings.ts";

const PARENT = { provider: "example", id: "parent", reasoning: true, thinkingLevelMap: { max: "max" } };
const OTHER = { provider: "other", id: "review", reasoning: true, thinkingLevelMap: { high: null } };

function fixture(initial) {
  const root = mkdtempSync(join(tmpdir(), "csl-settings-"));
  const path = join(root, "settings.json");
  if (initial !== undefined) writeFileSync(path, JSON.stringify(initial));
  const previous = process.env.CSL_AGENT_KIT_HOME;
  process.env.CSL_AGENT_KIT_HOME = root;
  const commands = new Map();
  const tools = new Map();
  const handlers = new Map();
  const statuses = new Map([["unrelated-status", "keep me"]]);
  const notifications = [];
  const choices = [];
  let thinking = "medium";
  cslSettings({
    events: { emit() {} },
    on: (event, handler) => handlers.set(event, handler),
    registerCommand: (name, command) => commands.set(name, command),
    registerTool: (tool) => tools.set(tool.name, tool),
    getThinkingLevel: () => thinking,
  });
  const ctx = {
    cwd: root,
    sessionManager: { getSessionId: () => "settings-session" },
    mode: "tui",
    model: PARENT,
    modelRegistry: { getAvailable: () => [PARENT, OTHER] },
    ui: {
      theme: { fg: (_, s) => s, bold: s => s },
      setStatus: (key, text) => text === undefined ? statuses.delete(key) : statuses.set(key, text),
      notify: (...args) => notifications.push(args),
      select: async (title, items) => {
        const choice = choices.shift();
        return typeof choice === "function" ? choice(title, items) : choice;
      },
    },
  };
  return {
    path, ctx, choices, notifications, handlers, statuses,
    modeCommand: commands.get("task-mode"),
    command: commands.get("csl-settings"),
    tools,
    setThinking: (value) => { thinking = value; },
    read: async () => ({details: validateResolvedReview(loadReviewSettings(path), ctx, thinking)}),
    cleanup() {
      if (previous === undefined) delete process.env.CSL_AGENT_KIT_HOME;
      else process.env.CSL_AGENT_KIT_HOME = previous;
      rmSync(root, { recursive: true, force: true });
    },
  };
}

const selection = ({model, thinking}) => `${model}:${thinking}`;
const row = (index) => (_title, items) => items[index];

test("absent settings are read-only and inherit the live parent, not a carrier default", async () => {
  const f = fixture();
  try {
    assert.deepEqual(loadReviewSettings(f.path), {});
    assert.equal(selection((await f.read()).details), "example/parent:medium");
    f.ctx.model = OTHER;
    f.setThinking("low");
    assert.equal(selection((await f.read()).details), "other/review:low");
    assert.equal(existsSync(f.path), false);
    assert.equal(f.tools.size, 0);
  } finally { f.cleanup(); }
});

test("model and thinking resolve independently; off is not inherit", async () => {
  const f = fixture({ review: { model: "other/review" } });
  try {
    assert.equal(selection((await f.read()).details), "other/review:medium");
    saveReviewSettings({ thinking: "off" }, f.path);
    const result = (await f.read()).details;
    assert.equal(selection(result), "example/parent:off");
    assert.deepEqual(result.sources, { model: "parent", thinking: "configured" });
    saveReviewSettings({ model: "other/review", thinking: "low" }, f.path);
    assert.equal(selection((await f.read()).details), "other/review:low");
    saveReviewSettings({}, f.path);
    assert.equal(selection((await f.read()).details), "example/parent:medium");
  } finally { f.cleanup(); }
});

test("saving preserves unrelated fields; clearing removes only review overrides", () => {
  const f = fixture({ future: { enabled: true }, review: { future: "kept", model: "other/review" } });
  try {
    saveReviewSettings({ thinking: "low" }, f.path);
    assert.deepEqual(JSON.parse(readFileSync(f.path, "utf8")), {
      future: { enabled: true }, review: { future: "kept", thinking: "low" },
    });
    saveReviewSettings({}, f.path);
    assert.deepEqual(JSON.parse(readFileSync(f.path, "utf8")), {
      future: { enabled: true }, review: { future: "kept" },
    });
  } finally { f.cleanup(); }
});

test("English panel applies each selection before returning, without save or cancel buttons", async () => {
  const f = fixture();
  try {
    assert.equal(f.command.description, "CSL Agent Kit settings");
    f.choices.push((title, items) => {
      assert.equal(title, "CSL Agent Kit Settings (changes apply automatically)");
      assert.deepEqual(items, ["Review · Model: Inherit from parent", "Review · Thinking level: Inherit from parent", "Task · Confirmation mode: confirm (default)"]);
      return items[0];
    }, (title, items) => {
      assert.equal(title, "Review model");
      assert.equal(items[0], "Inherit from parent");
      return "other/review";
    }, (_title, items) => {
      assert.deepEqual(loadReviewSettings(f.path), { model: "other/review" });
      assert.equal(items[0], "Review · Model: other/review");
      return items[1];
    }, (title) => {
      assert.equal(title, "Review thinking level (off disables thinking)");
      return "low";
    }, (_title, items) => {
      assert.deepEqual(loadReviewSettings(f.path), { model: "other/review", thinking: "low" });
      assert.equal(items[1], "Review · Thinking level: low");
      return undefined;
    });
    await f.command.handler("", f.ctx);
    f.choices.push(row(0), "Inherit from parent", row(1), "Inherit from parent");
    await f.command.handler("", f.ctx);
    assert.deepEqual(loadReviewSettings(f.path), {});
    assert.equal(selection((await f.read()).details), "example/parent:medium");
    assert.deepEqual(f.notifications, []);
  } finally { f.cleanup(); }
});

test("exit retains applied changes; submenu escape does not write; non-TUI does not open the panel", async () => {
  const f = fixture({ review: { thinking: "low" } });
  try {
    f.choices.push(row(1), "high", undefined);
    await f.command.handler("", f.ctx);
    assert.deepEqual(loadReviewSettings(f.path), { thinking: "high" });
    const before = readFileSync(f.path, "utf8");
    f.choices.push(row(0), undefined, undefined);
    await f.command.handler("", f.ctx);
    assert.equal(readFileSync(f.path, "utf8"), before);
    for (const mode of ["rpc", "json", "print"]) {
      f.ctx.mode = mode;
      f.ctx.ui.select = () => { throw new Error("Must not open a TUI"); };
      await f.command.handler("", f.ctx);
      assert.equal(f.notifications.at(-1)[1], "warning");
      assert.equal((await f.read()).details.thinking, "high");
    }
  } finally { f.cleanup(); }
});

test("bad documents and invalid settings fail closed without overwriting the file", async () => {
  const f = fixture();
  try {
    for (const value of ["{", "[]", '{"review":[]}', '{"review":{"thinking":"ultra"}}', '{"review":{"model":"bare-id"}}', '{"review":{"model":"other/review:high"}}']) {
      writeFileSync(f.path, value);
      await assert.rejects(f.read());
      await f.command.handler("", f.ctx);
      assert.equal(readFileSync(f.path, "utf8"), value);
      assert.equal(f.notifications.at(-1)[1], "error");
    }
    writeFileSync(f.path, '{"review":{"model":"","thinking":null}}');
    assert.deepEqual(loadReviewSettings(f.path), {});
  } finally { f.cleanup(); }
});

test("missing models and unsupported effort do not silently fall back or clamp", async () => {
  const f = fixture();
  try {
    for (const settings of [
      { model: "other/missing" },
      { model: "other/review", thinking: "high" },
      { model: "other/review", thinking: "max" },
    ]) {
      saveReviewSettings(settings, f.path);
      await assert.rejects(f.read());
    }
    saveReviewSettings({}, f.path);
    f.ctx.model = undefined;
    await assert.rejects(f.read(), /No parent model/);
    assert.equal(selection(resolveReviewSettings({ model: "other/review" }, { thinking: "low" })), "other/review:low");
  } finally { f.cleanup(); }
});

test("failed validation retains applied values; clearing works with unavailable parent", async () => {
  const f = fixture();
  try {
    f.choices.push(row(0), "other/review", row(1), "high", (_title, items) => {
      assert.deepEqual(loadReviewSettings(f.path), { model: "other/review" });
      assert.equal(items[1], "Review · Thinking level: Inherit from parent");
      return items[1];
    }, "low");
    await f.command.handler("", f.ctx);
    assert.equal(f.notifications.length, 1);
    assert.equal(f.notifications[0][1], "error");
    assert.match(f.notifications[0][0], /does not support high/);
    assert.equal(selection((await f.read()).details), "other/review:low");
    f.ctx.modelRegistry.getAvailable = () => [];
    f.choices.push(row(0), "Inherit from parent", row(1), "Inherit from parent");
    await f.command.handler("", f.ctx);
    assert.deepEqual(loadReviewSettings(f.path), {});
    assert.equal(f.notifications.length, 1);
  } finally { f.cleanup(); }
});

function panel(f) {
  let view;
  const terminal = { rows: 32 };
  f.ctx.ui.custom = (factory, options) => new Promise(done => {
    assert.equal(options.overlay, true);
    assert.equal(options.overlayOptions.width, "92%");
    view = factory({ terminal, requestRender() {} }, f.ctx.ui.theme, getKeybindings(), done);
  });
  const closed = f.command.handler("", f.ctx);
  const show = (width = 84) => {
    const lines = view.render(width);
    assert.ok(lines.every(s => visibleWidth(s) <= width));
    assert.ok(lines.length <= terminal.rows);
    return lines.join("\n");
  };
  const press = (...keys) => {
    for (const key of keys) { view.handleInput(key); show(); }
    return show();
  };
  return { terminal, closed, press, show };
}
const down = "\x1b[B", enter = "\r", esc = "\x1b", tab = "\t", clear = "\x15";

test("overlay uses real TUI keys, persists scoped settings, resizes and reopens", async () => {
  const f = fixture({ unrelated: 42 });
  try {
    const p = panel(f);
    assert.match(p.show(), /\[General\]/);
    assert.match(p.press(tab), /Effective mode/);
    assert.match(p.press(down, enter, down, down, enter), /solo/);
    assert.match(p.press(tab), /New Guards/);
    assert.match(p.press(down, down, enter, down, enter), /scheduled/);
    p.press(down, enter, enter, clear, "4", "5", enter, down, enter, down, enter);
    assert.deepEqual(guard.creationPolicy({}), { goalMode: "scheduled", schedule: { intervalSeconds: 45 }, dispatchHooks: [] });
    assert.deepEqual(guard.creationPolicy({ goalMode: "single", schedule: { intervalSeconds: 60 }, dispatchHooks: ["timer"] }), { goalMode: "single", schedule: { intervalSeconds: 60 }, dispatchHooks: ["timer"] });
    assert.match(p.press(tab, enter, down, down, enter, clear, "3", "1", enter), /1–30/);
    assert.equal(limits("analysis").maxTurns, 10);
    p.press(clear, "8", enter, down, enter, clear, "4", "2", enter, down, enter, "9", "9", enter);
    assert.deepEqual(limits("analysis"), { maxTurns: 8, timeoutMs: 42000, maxTokens: 99 });
    p.press("r", esc, down, down, down, down, down, enter, clear, "6", "0", enter);
    assert.equal(limits("analysis").maxTokens, Number.MAX_SAFE_INTEGER);
    assert.equal(retention(), 60);
    p.press(tab, enter, ..."other", enter);
    assert.equal(loadReviewSettings().model, "other/review");
    p.terminal.rows = 15;
    for (let i = 0; i < 4; i++) { p.press(tab); p.show(29); }
    p.press(esc);
    await p.closed;
    const again = panel(f);
    assert.match(again.press(tab, tab), /Observe only/);
    assert.match(again.press(tab), /8 turns · 42 s/);
    again.press(esc);
    await again.closed;
    assert.equal(JSON.parse(readFileSync(f.path)).unrelated, 42);
    assert.deepEqual(f.notifications, []);
  } finally { f.cleanup(); }
});

test("panel language persists across views and resets without changing status visibility", async () => {
  const f = fixture({ panel: { showStatusText: true } });
  try {
    const p = panel(f);
    assert.match(p.press(enter, down, enter), /\[通用\]/);
    assert.match(p.press(tab), /当前模式/);
    p.press(esc);
    await p.closed;
    const again = panel(f);
    assert.match(again.show(32), /简体中文/);
    assert.match(again.press("r"), /\[General\]/);
    assert.deepEqual(JSON.parse(readFileSync(f.path)).panel, { showStatusText: true, language: "en" });
    again.press(esc);
    await again.closed;
  } finally { f.cleanup(); }
});

test("Guard catalogue, pair cancellation, commit and reset", async t => {
  const f = fixture();
  try {
    let models = [];
    t.mock.method(ModelRuntime, "create", async () => ({ getError: () => null, getAvailableSnapshot: () => models }));
    const p = panel(f);
    const tick = () => new Promise(resolve => setImmediate(resolve));
    p.press(tab, tab, enter);
    await tick();
    assert.match(p.show(), /No authenticated/);
    models = [OTHER];
    p.press(enter);
    await tick();
    assert.match(p.press(enter), /Guard thinking/);
    p.press(esc);
    assert.equal(guard.loadDefaults(), null);
    p.press(enter);
    await tick();
    p.press(enter, enter);
    assert.equal(guard.loadDefaults().model.id, "review");
    p.press("r", esc);
    await p.closed;
    assert.equal(guard.loadDefaults(), null);
  } finally { f.cleanup(); }
});

test("Guard creation snapshots the configured defaults before worker launch", async t => {
  const f = fixture();
  const short = mkdtempSync("/tmp/csl-panel-");
  try {
    process.env.CSL_AGENT_KIT_HOME = short;
    const require = createRequire(import.meta.url);
    const r = require("../bin/guards/runtime.js");
    const { TargetBridge } = require("../bin/guards/bridge.js");
    const bridge = Object.assign(Object.create(TargetBridge.prototype), {
      start: async () => {}, targetId: r.id(), owner: {}, adapter: { sdkEntry: process.execPath, model: PARENT },
    });
    const configs = [];
    t.mock.method(r, "write", (file, data) => {
      if (file.endsWith("config.json")) { configs.push(data); throw new Error("stop before launch"); }
    });
    setOverride("guard", "goalMode", "scheduled");
    setOverride("guard", "dispatchHooks", []);
    setOverride("guard", "schedule", { intervalSeconds: 75 });
    await assert.rejects(bridge.create({ name: "first" }, { setupRequired: true }), /stop before launch/);
    setOverride("guard", "goalMode", "single");
    await assert.rejects(bridge.create({ name: "second", dispatchHooks: ["timer"], schedule: { intervalSeconds: 90 } }, { setupRequired: true }), /stop before launch/);
    assert.deepEqual(configs.map(c => [c.goalMode, c.schedule.intervalSeconds, c.dispatchHooks]), [["scheduled", 75, []], ["single", 90, ["timer"]]]);
  } finally { f.cleanup(); rmSync(short, { recursive: true, force: true }); }
});

test("Guard cron and event validation preserve the previous policy", () => {
  const f = fixture();
  try {
    const schedule = { cron: "*/10 9-18 * * 1-5", timeZone: "Asia/Shanghai" };
    setOverride("guard", "schedule", schedule);
    setOverride("guard", "dispatchHooks", ["target_error"]);
    assert.throws(() => setOverride("guard", "schedule", { intervalSeconds: 1 }));
    assert.throws(() => setOverride("guard", "dispatchHooks", ["unknown"]));
    assert.deepEqual(guard.creationPolicy({ hooks: ["timer"] }).dispatchHooks, []);
    assert.deepEqual(guard.creationPolicy({}).schedule, schedule);
  } finally { f.cleanup(); }
});

function checkMode(f, text, source) {
  assert.equal(f.statuses.get("csl-task-mode"), text);
  assert.equal(resolveTaskMode({ workspace: f.ctx.cwd, host: "pi", sessionId: f.ctx.sessionManager.getSessionId() }).source, source);
}

test("native status follows effective source, refreshes lifecycle and preserves other keys", async () => {
  const f = fixture();
  try {
    await f.handlers.get("session_start")({}, f.ctx);
    checkMode(f, "✋ CONFIRM", "default");
    assert.equal(existsSync(f.path), false, "rendering must not create settings");
    await f.modeCommand.handler("project solo", f.ctx);
    checkMode(f, "⚡ SOLO", "project");
    await f.modeCommand.handler("session confirm", f.ctx);
    checkMode(f, "✋ CONFIRM", "session");
    f.statuses.set("csl-task-mode", "overwritten");
    await f.handlers.get("session_tree")({}, f.ctx);
    checkMode(f, "✋ CONFIRM", "session");
    f.ctx.sessionManager.getSessionId = () => "new-session";
    await f.handlers.get("session_start")({}, f.ctx);
    checkMode(f, "⚡ SOLO", "project");
    assert.equal(f.statuses.get("unrelated-status"), "keep me");
    await f.handlers.get("session_shutdown")({}, f.ctx);
    assert.equal(f.statuses.has("csl-task-mode"), false);
    assert.equal(f.statuses.get("unrelated-status"), "keep me");
  } finally { f.cleanup(); }
});

test("status fails closed on invalid config and recovers at agent boundaries", async () => {
  const f = fixture({ task: { mode: "solo" } });
  try {
    await f.handlers.get("before_agent_start")({}, f.ctx);
    checkMode(f, "⚡ SOLO", "global");
    writeFileSync(f.path, "{");
    await f.handlers.get("agent_end")({}, f.ctx);
    assert.equal(f.statuses.get("csl-task-mode"), "✋ CONFIRM · config error");
    assert.equal(readFileSync(f.path, "utf8"), "{");
    writeFileSync(f.path, "{}");
    await f.handlers.get("before_agent_start")({}, f.ctx);
    checkMode(f, "✋ CONFIRM", "default");
    f.choices.push(row(2), "project", "solo", undefined);
    await f.command.handler("", f.ctx);
    checkMode(f, "⚡ SOLO", "project");
  } finally { f.cleanup(); }
});

test("non-TUI lifecycle does not write a footer status", async () => {
  const f = fixture();
  try {
    for (const mode of ["rpc", "json", "print"]) {
      f.ctx.mode = mode;
      f.ctx.ui.setStatus = () => { throw new Error("No TUI status expected"); };
      for (const handler of f.handlers.values()) await handler({}, f.ctx);
      await f.modeCommand.handler("show", f.ctx);
    }
    assert.equal(existsSync(f.path), false);
  } finally { f.cleanup(); }
});

test("reloading the settings helper evicts only its stale native task-mode dependency", async () => {
  const f = fixture();
  const require = createRequire(import.meta.url);
  const sharedPath = require.resolve("../skills/meta/task-core-lib/shared/lib/task-mode.js");
  const previous = require.cache[sharedPath];
  const unrelatedPath = require.resolve("../skills/meta/task-core-lib/shared/lib/task-core.js");
  require(unrelatedPath);
  const unrelated = require.cache[unrelatedPath];
  try {
    require.cache[sharedPath] = {
      ...previous,
      exports: { ...previous.exports, saveTaskMode() { throw new Error("Mode must be confirm, autonomous, or inherit"); } },
    };
    const reloaded = await import("../pi/lib/csl-settings.ts?task-mode-reload");
    const options = { workspace: f.ctx.cwd, host: "pi", sessionId: "settings-session" };
    reloaded.saveTaskMode("project", "solo", options);
    assert.equal(reloaded.resolveTaskMode(options).mode, "solo");
    assert.equal(require.cache[unrelatedPath], unrelated);
    assert.deepEqual(loadReviewSettings(f.path), {});
  } finally {
    require.cache[sharedPath] = previous;
    f.cleanup();
  }
});

test("task settings panel persists scopes; command distinguishes confirm from inherit", async () => {
  const f = fixture({ review: { thinking: "low" } });
  const options = { workspace: f.ctx.cwd, host: "pi", sessionId: "settings-session" };
  try {
    f.choices.push(row(2), "global", "solo", undefined);
    await f.command.handler("", f.ctx);
    assert.equal(resolveTaskMode(options).source, "global");
    await f.modeCommand.handler("project confirm", f.ctx);
    assert.equal(resolveTaskMode(options).mode, "confirm");
    await f.modeCommand.handler("session solo", f.ctx);
    assert.equal(resolveTaskMode(options).source, "session");
    assert.equal(resolveTaskMode({ ...options, sessionId: "new" }).source, "project");
    await f.modeCommand.handler("session inherit", f.ctx);
    assert.equal(resolveTaskMode(options).source, "project");
    await f.modeCommand.handler("global invalid", f.ctx);
    assert.equal(f.notifications.at(-1)[1], "error");
    assert.deepEqual(loadReviewSettings(f.path), { thinking: "low" });
    f.choices.push(row(2), undefined, undefined);
    const before = resolveTaskMode(options);
    await f.command.handler("", f.ctx);
    assert.deepEqual(resolveTaskMode(options), before);
  } finally { f.cleanup(); }
});
