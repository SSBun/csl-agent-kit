import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import cslContextHooks, {
  buildTitleContext,
  formatTriggerContext,
  isDesignFetchTool,
} from "../pi/extensions/csl-context-hooks.ts";

function createFixture() {
  const root = mkdtempSync(join(tmpdir(), "csl-pi-context-"));
  mkdirSync(join(root, "sops"), { recursive: true });
  writeSessionPrompt(root, "directive-output", "Prefer concise reports.");
  writeFileSync(join(root, "sops", "deploy-production.md"), `---
name: deploy-production
description: Deploy the frobnicator production service.
when_to_use: Use when deploying frobnicator production services.
---

# Deploy Production
`);
  return root;
}

function writeSessionPrompt(root, name, body) {
  const hooks = join(root, "hooks");
  mkdirSync(hooks, { recursive: true });
  writeFileSync(join(hooks, `${name}.md`), `---\nschema: agent-hooks/v1\nevent: session-start\naction: inject-prompt\nenabled: true\n---\n${body}\n`);
}

function writeCaptureRule(root, event = "after-tool") {
  const hooks = join(root, "hooks");
  const scripts = join(root, "hooks", "scripts");
  mkdirSync(hooks, { recursive: true });
  mkdirSync(scripts, { recursive: true });
  writeFileSync(join(hooks, `capture-${event}.md`), `---
schema: agent-hooks/v1
event: ${event}
action: run-script
enabled: true
script: capture.js
---
`);
  writeFileSync(join(scripts, "capture.js"), `#!/usr/bin/env node
const fs = require("node:fs");
const payload = fs.readFileSync(0, "utf8");
fs.appendFileSync(process.env.AGENT_HOOKS_CAPTURE_PATH, payload);
`, { mode: 0o700 });
}

function capturedPayloads(file) {
  return readFileSync(file, "utf8").trim().split("\n").map(JSON.parse);
}

function fakePi() {
  const handlers = new Map();
  const commands = new Map();
  const tools = new Map();
  return {
    handlers,
    commands,
    tools,
    api: {
      on: (name, handler) => handlers.set(name, handler),
      registerCommand: (name, command) => commands.set(name, command),
      registerTool: (tool) => tools.set(tool.name, tool),
    },
  };
}

function userTurn(prompt) {
  return { type: "before_agent_start", messageType: "user", prompt, systemPrompt: "base prompt", systemPromptOptions: { sections: {} } };
}

function fakeContext(cwd, entries = []) {
  return {
    cwd,
    sessionManager: { buildContextEntries: () => entries, getBranch: () => entries, getSessionId: () => "context-hooks-session" },
    ui: { notify() {} },
  };
}

test("builds bounded recent title context from user and assistant text only", () => {
  const context = buildTitleContext([
    { type: "message", message: { role: "user", content: `old-start ${"x".repeat(12_000)}` }, id: "old", parentId: null, timestamp: "" },
    {
      type: "message",
      message: {
        role: "assistant",
        content: [
          { type: "text", text: "Working on the authentication cache." },
          { type: "toolCall", name: "read", arguments: { path: "secret.txt" } },
        ],
      },
      id: "assistant",
      parentId: "old",
      timestamp: "",
    },
    {
      type: "message",
      message: { role: "toolResult", content: [{ type: "text", text: "private tool output" }] },
      id: "tool",
      parentId: "assistant",
      timestamp: "",
    },
    {
      type: "message",
      message: { role: "user", content: "Fix cache invalidation" },
      id: "latest",
      parentId: "tool",
      timestamp: "",
    },
  ], "commit these changes");

  assert.ok(Array.from(context).length <= 12_000);
  assert.match(context, /^\[older conversation omitted\]/);
  assert.match(context, /Assistant: Working on the authentication cache/);
  assert.match(context, /User: Fix cache invalidation/);
  assert.match(context, /User: commit these changes/);
  assert.doesNotMatch(context, /old-start|secret\.txt|private tool output|Tool:/);
});

test("reports manual title dispatch failures without starting timeout polling", async () => {
  const root = createFixture();
  mkdirSync(join(root, "triggerify"), { recursive: true });
  writeFileSync(join(root, "triggerify", "legacy.md"), "legacy\n");
  const previousHome = process.env.CSL_AGENT_KIT_HOME;
  const previousSetTimeout = globalThis.setTimeout;
  const notifications = [];
  let timeoutStarted = false;
  process.env.CSL_AGENT_KIT_HOME = root;
  globalThis.setTimeout = () => {
    timeoutStarted = true;
    return 0;
  };
  const { api, commands } = fakePi();
  const context = {
    ...fakeContext(root),
    ui: { notify: (message, level) => notifications.push({ message, level }) },
  };

  try {
    cslContextHooks(api);
    await commands.get("title").handler("", context);
    assert.equal(timeoutStarted, false);
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].level, "error");
    assert.match(
      notifications[0].message,
      /^Tab title refresh failed: cannot migrate Agent Hooks: both .*triggerify and .*hooks contain data$/,
    );
  } finally {
    globalThis.setTimeout = previousSetTimeout;
    if (previousHome === undefined) delete process.env.CSL_AGENT_KIT_HOME;
    else process.env.CSL_AGENT_KIT_HOME = previousHome;
    rmSync(root, { recursive: true, force: true });
  }
});

test("formats Agent Hooks session prompts into Pi context", () => {
  const context = formatTriggerContext(
    [{ id: "global:directive-output", content: "Prefer concise reports." }],
    [],
  );
  assert.match(context, /Agent Hooks global:directive-output/);
  assert.match(context, /Prefer concise reports/);
});

test("loads startup rules once and dispatches prompt rules for each delivered user message", async () => {
  const root = createFixture();
  const capture = join(root, "captured.jsonl");
  writeCaptureRule(root, "session-start");
  writeCaptureRule(root, "prompt-submit");
  writeFileSync(join(root, "hooks", "submission.md"), `---
schema: agent-hooks/v1
event: prompt-submit
action: inject-prompt
when:
  path: /prompt
  op: eq
  value: queued request
---
Queued request guidance.
`);
  writeFileSync(join(root, "hooks", "config.json"), JSON.stringify({
    schema: "agent-hooks.config/v1", disabledHooks: ["inner:refresh-tab-title"],
  }));
  writeFileSync(join(root, "agent-rules.md"), "- User Agent Rule.\n");
  mkdirSync(join(root, ".csl-agent-kit"), { recursive: true });
  writeFileSync(join(root, ".csl-agent-kit", "agent-rules.md"), "- Project Agent Rule.\n");
  const previous = process.env.CSL_AGENT_KIT_HOME;
  const previousCapture = process.env.AGENT_HOOKS_CAPTURE_PATH;
  process.env.CSL_AGENT_KIT_HOME = root;
  process.env.AGENT_HOOKS_CAPTURE_PATH = capture;
  const { api, handlers } = fakePi();
  const context = fakeContext(root);
  const deliverUser = (content) => handlers.get("message_start")({ message: { role: "user", content } }, context);
  try {
    cslContextHooks(api);
    for (const event of ["session_start", "session_compact", "before_agent_start", "message_start", "context_with_system", "tool_call", "tool_execution_start", "tool_result"]) {
      assert.equal(typeof handlers.get(event), "function", `missing ${event} handler`);
    }
    await handlers.get("session_start")({ reason: "startup" }, context);
    await handlers.get("session_compact")({}, context);
    const builtInRule = "as Markdown links with absolute file:/// URLs";
    const first = userTurn("deploy frobnicator production");
    await handlers.get("before_agent_start")(first, context);
    deliverUser(first.prompt);
    const firstSections = first.systemPromptOptions.sections;
    assert.match(firstSections.csl_session_context, /Prefer concise reports/);
    assert.ok(firstSections.csl_session_context.includes(builtInRule));
    assert.ok(firstSections.csl_session_context.indexOf(builtInRule) < firstSections.csl_session_context.indexOf("User Agent Rule"));
    assert.ok(firstSections.csl_session_context.indexOf("User Agent Rule") < firstSections.csl_session_context.indexOf("Project Agent Rule"));
    assert.match(firstSections.csl_prompt_context, /deploy-production/);
    assert.match(firstSections.csl_session_context, /CSL AGENT KIT CONTRACT ACTIVE/);
    assert.match(firstSections.csl_session_context, /Use Task workflows automatically for every eligible request/);
    assert.match(firstSections.csl_session_context, /Use the `task` Skill for each concrete outcome/);
    assert.match(firstSections.csl_session_context, /follow the \[shared memory protocol\]/);
    assert.doesNotMatch(firstSections.csl_session_context, /Task Target Alignment Protocol|Effective mode:/);
    assert.match(firstSections.csl_task_mode, /Effective mode: confirm/);

    deliverUser("queued request");
    const messages = [{ role: "system", content: "base prompt", timestamp: 1 }];
    const withQueued = await handlers.get("context_with_system")({ messages }, context);
    assert.match(withQueued.messages.at(-1).sections.csl_prompt_context, /Queued request guidance/);
    await handlers.get("context_with_system")({ messages }, context);

    writeSessionPrompt(root, "directive-output", "Show absolute paths.");
    writeFileSync(join(root, "settings.json"), JSON.stringify({ task: { mode: "solo" } }));
    const second = userTurn("show a path");
    await handlers.get("before_agent_start")(second, context);
    deliverUser(second.prompt);
    const secondSections = second.systemPromptOptions.sections;
    assert.equal(secondSections.csl_session_context, firstSections.csl_session_context);
    assert.match(secondSections.csl_task_mode, /Effective mode: solo; source: global/);
    assert.equal(await handlers.get("context_with_system")({ messages }, context), undefined);

    const submitted = capturedPayloads(capture);
    assert.deepEqual(submitted.map(({ event, prompt }) => [event, prompt]), [
      ["session-start", null],
      ["prompt-submit", first.prompt],
      ["prompt-submit", "queued request"],
      ["prompt-submit", second.prompt],
    ]);
    assert.equal(submitted[0].native.event, "session_start");
    assert.equal(submitted[0].native.payload.source, "startup");
    assert.ok(submitted.every(({ session }) => session.id === "context-hooks-session"));

    await handlers.get("session_start")({ reason: "reload" }, context);
    const reloaded = userTurn("continue");
    await handlers.get("before_agent_start")(reloaded, context);
    assert.match(reloaded.systemPromptOptions.sections.csl_session_context, /Show absolute paths/);
    assert.doesNotMatch(reloaded.systemPromptOptions.sections.csl_session_context, /Prefer concise reports/);
  } finally {
    if (previous === undefined) delete process.env.CSL_AGENT_KIT_HOME;
    else process.env.CSL_AGENT_KIT_HOME = previous;
    if (previousCapture === undefined) delete process.env.AGENT_HOOKS_CAPTURE_PATH;
    else process.env.AGENT_HOOKS_CAPTURE_PATH = previousCapture;
    rmSync(root, { recursive: true, force: true });
  }
});

test("routes project SOP candidates and tool reminders through the built-in hook", async () => {
  const root = createFixture();
  const workspace = join(root, "workspace");
  const projectSops = join(workspace, ".csl-agent-kit", "sops");
  mkdirSync(projectSops, { recursive: true });
  writeFileSync(join(projectSops, "verify-project.md"), `---
name: verify-project
description: Verify this project.
when_to_use: Use when verifying deployment readiness for this project.
---
`);
  writeFileSync(join(projectSops, "swift-decoder.md"), `---
name: swift-decoder
description: Decode Swift models.
when_to_use: Use when implementing MonitoredDecoder models.
globs: ["**/*.swift"]
---
`);

  writeFileSync(join(projectSops, "xcode-launch.md"), `---
name: xcode-launch
description: Diagnose app startup failures.
when_to_use: Use when diagnosing Xcode macOS app launching and startup failures.
---
`);
  const { store } = createRequire(import.meta.url)("../bin/tasks/store.js");
  store(workspace, "init");
  store(workspace, "create", "task", "launch", { title: "Fix Xcode macOS app launching and startup failures", scope: "Xcode", targets: [{id:"start", description:"App launches"}], steps: [], atomicReason: "Launch once" });
  store(workspace, "start", "task", "launch", {expected:1});

  const previous = process.env.CSL_AGENT_KIT_HOME;
  process.env.CSL_AGENT_KIT_HOME = root;
  const { api, handlers, tools } = fakePi();
  const notifications = [];
  const branch = [];
  const context = { ...fakeContext(workspace, branch), ui: { notify: (message) => notifications.push(message) } };
  const hookConfig = join(root, "hooks", "config.json");
  const configure = (disabledHooks) => writeFileSync(hookConfig, JSON.stringify({
    schema: "agent-hooks.config/v1", disabledHooks: ["inner:refresh-tab-title", ...disabledHooks],
  }));
  configure([]);
  try {
    cslContextHooks(api);
    await handlers.get("session_start")({ reason: "startup" }, context);
    const event = userTurn("verify deployment readiness for this project");
    await handlers.get("before_agent_start")(event, context);
    const { csl_prompt_context: candidates } = event.systemPromptOptions.sections;
    assert.match(candidates, /Likely SOP Candidates For This Prompt\n- verify-project:/);
    assert.equal(event.systemPromptOptions.sections.csl_sops, undefined);

    const toolCall = { toolName: "edit", input: { path: "example.md" } };
    await handlers.get("tool_call")(toolCall, context);
    await handlers.get("tool_call")(toolCall, context);
    assert.deepEqual(notifications, ["SOP reminder: verify-project"]);

    configure(["inner:sop-candidates"]);
    const disabled = userTurn(event.prompt);
    disabled.systemPromptOptions.sections.csl_sops = "legacy table";
    await handlers.get("before_agent_start")(disabled, context);
    assert.equal(disabled.systemPromptOptions.sections.csl_prompt_context, undefined);
    assert.equal(disabled.systemPromptOptions.sections.csl_sops, undefined);
    const legacy = { role: "system", content: "base", sections: { csl_sops: "legacy table", keep: "other section" }, timestamp: 1 };
    const request = await handlers.get("context_with_system")({ messages: [legacy] }, context);
    assert.deepEqual(request.messages[0].sections, { keep: "other section" });
    assert.equal(legacy.sections.csl_sops, "legacy table");
    const exact = await tools.get("sop_search").execute("search", { query: "verify-project" }, undefined, undefined, context);
    assert.match(exact.content[0].text, /verify-project\.md/);
    await handlers.get("tool_call")(toolCall, context);
    assert.equal(notifications.length, 1);

    const read = { toolCallId: "read", toolName: "read", input: { path: "Sources/User.swift" }, isError: false,
      content: [{ type: "text", text: "let decoder = MonitoredDecoder()" }] };
    assert.equal(await handlers.get("tool_result")(read, context), undefined);

    configure([]);
    await handlers.get("session_tree")({}, context);
    const run = userTurn("continue");
    await handlers.get("before_agent_start")(run, context);
    const deliverUser = (content) => handlers.get("message_start")({ message: { role: "user", content } }, context);
    deliverUser(run.prompt);
    deliverUser(event.prompt);
    const messages = [{ role: "system", content: "base prompt", timestamp: 1 }];
    const queued = await handlers.get("context_with_system")({ messages }, context);
    assert.equal(queued.messages.at(-1).sections.csl_prompt_context, candidates);
    await handlers.get("tool_call")(toolCall, context);
    assert.deepEqual(notifications, ["SOP reminder: verify-project", "SOP reminder: verify-project"]);
    const fileResult = await handlers.get("tool_result")(read, context);
    assert.match(fileResult.content.at(-1).text, /swift-decoder[\s\S]*file uses MonitoredDecoder/);
    assert.equal(await handlers.get("tool_result")(read, context), undefined);

    branch.push({ type: "custom", customType: "csl-task-focus", data: { taskId: "launch" } });
    const search = tools.get("sop_search");
    const fromTask = await search.execute("search-task", { useTask: true, onlyNew: true }, undefined, undefined, context);
    assert.match(fromTask.content[0].text, /xcode-launch/);
    const duplicate = await search.execute("search-task-again", { useTask: true, onlyNew: true }, undefined, undefined, context);
    assert.equal(duplicate.content[0].text, "No new matching SOPs.");
  } finally {
    if (previous === undefined) delete process.env.CSL_AGENT_KIT_HOME;
    else process.env.CSL_AGENT_KIT_HOME = previous;
    rmSync(root, { recursive: true, force: true });
  }
});

test("finds SOPs by name tokens, description phrases, and aliases in explicit searches", async () => {
  const root = createFixture();
  const workspace = join(root, "workspace");
  const projectSops = join(workspace, ".csl-agent-kit", "sops");
  mkdirSync(projectSops, { recursive: true });
  writeFileSync(join(projectSops, "x-mvp-user-discovery.md"), `---
name: x-mvp-user-discovery
description: Find and record high-follower X accounts.
when_to_use: Use when maintaining the target account list.
aliases:
  - popular accounts
  - 高影响力账号
---
`);

  const previous = process.env.CSL_AGENT_KIT_HOME;
  process.env.CSL_AGENT_KIT_HOME = root;
  const { api, tools } = fakePi();
  const context = fakeContext(workspace);
  try {
    cslContextHooks(api);
    const search = tools.get("sop_search");
    for (const query of ["mvp", "Mvp", "MVP", "x-mvp-user-discovery", "high-follower", "Popular Accounts", "查找高影响力账号"]) {
      const result = await search.execute("search", { query }, undefined, undefined, context);
      assert.match(result.content[0].text, /^- x-mvp-user-discovery:/, query);
    }
    const partial = await search.execute("search", { query: "vp" }, undefined, undefined, context);
    assert.equal(partial.details.matches, 0);
  } finally {
    if (previous === undefined) delete process.env.CSL_AGENT_KIT_HOME;
    else process.env.CSL_AGENT_KIT_HOME = previous;
    rmSync(root, { recursive: true, force: true });
  }
});

test("maps Pi file tool results to Agent Hooks changed_files", async () => {
  const root = createFixture();
  const workspace = join(root, "workspace");
  const capture = join(root, "captured.jsonl");
  const existing = join(workspace, "tasks", "tasks.md");
  const created = join(workspace, "tasks", "tasks", "new.md");
  const outside = join(root, "outside.md");
  mkdirSync(join(workspace, "tasks", "tasks"), { recursive: true });
  writeFileSync(existing, "existing\n");
  writeCaptureRule(root);

  const previousHome = process.env.CSL_AGENT_KIT_HOME;
  const previousCapture = process.env.AGENT_HOOKS_CAPTURE_PATH;
  process.env.CSL_AGENT_KIT_HOME = root;
  process.env.AGENT_HOOKS_CAPTURE_PATH = capture;
  const { api, handlers } = fakePi();
  const context = fakeContext(workspace);

  try {
    cslContextHooks(api);
    await handlers.get("tool_execution_start")({ toolCallId: "write", toolName: "write", args: { path: "tasks/tasks/new.md" } }, context);
    await handlers.get("tool_execution_start")({ toolCallId: "edit", toolName: "edit", args: { path: existing } }, context);
    writeFileSync(created, "new\n");

    await handlers.get("tool_result")({ toolCallId: "edit", toolName: "edit", input: { path: existing }, content: [], isError: false }, context);
    await handlers.get("tool_result")({ toolCallId: "write", toolName: "write", input: { path: "tasks/tasks/new.md" }, content: [], isError: false }, context);
    await handlers.get("tool_execution_start")({ toolCallId: "failed", toolName: "write", args: { path: "failed.md" } }, context);
    await handlers.get("tool_result")({ toolCallId: "failed", toolName: "write", input: { path: "failed.md" }, content: [], isError: true }, context);
    await handlers.get("tool_result")({ toolCallId: "bash", toolName: "bash", input: { command: "true" }, content: [], isError: false }, context);
    await handlers.get("tool_execution_start")({ toolCallId: "outside", toolName: "write", args: { path: outside } }, context);
    writeFileSync(outside, "outside\n");
    await handlers.get("tool_result")({ toolCallId: "outside", toolName: "write", input: { path: outside }, content: [], isError: false }, context);

    const payloads = capturedPayloads(capture);
    assert.deepEqual(payloads.map((payload) => payload.changed_files), [
      [{ path: "tasks/tasks.md", operation: "modified" }],
      [{ path: "tasks/tasks/new.md", operation: "created" }],
      [],
      null,
      [],
    ]);
    assert.deepEqual(payloads.map((payload) => payload.tool.success), [true, true, false, true, true]);
  } finally {
    if (previousHome === undefined) delete process.env.CSL_AGENT_KIT_HOME;
    else process.env.CSL_AGENT_KIT_HOME = previousHome;
    if (previousCapture === undefined) delete process.env.AGENT_HOOKS_CAPTURE_PATH;
    else process.env.AGENT_HOOKS_CAPTURE_PATH = previousCapture;
    rmSync(root, { recursive: true, force: true });
  }
});

test("adds figma-describe guidance only to successful matching Pi tool results", async () => {
  assert.equal(isDesignFetchTool("mcp__figma__get_design_context"), true);
  assert.equal(isDesignFetchTool("read"), false);
  const { api, handlers } = fakePi();
  const context = fakeContext(process.cwd());
  cslContextHooks(api);
  const patched = await handlers.get("tool_result")({
    toolCallId: "figma-success",
    toolName: "mcp__figma__get_design_context",
    input: {},
    content: [{ type: "text", text: "design payload" }],
    isError: false,
  }, context);
  const failed = await handlers.get("tool_result")({
    toolCallId: "figma-failure",
    toolName: "mcp__figma__get_design_context",
    input: {},
    content: [{ type: "text", text: "request failed" }],
    isError: true,
  }, context);
  assert.equal(patched.content.length, 2);
  assert.match(patched.content[1].text, /figma-describe/);
  assert.equal(failed, undefined);
});
