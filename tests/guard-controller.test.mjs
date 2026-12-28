import { readFileSync, writeFileSync, mkdtempSync, rmSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GuardRuntime } from "../pi/lib/guard-runtime.ts";
import { store } from "../pi/lib/task-store.ts";
function fixture(t, extra = {}) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "guard-control-"))),
    old = process.env.CSL_AGENT_KIT_HOME;
  process.env.CSL_AGENT_KIT_HOME = root;
  const sent = [],
    engines = [];
  function open() {
    const e = new GuardRuntime(join(root, "session"), "main", root, {
      idle: () => true,
      focus: () => undefined,
      changed() {},
      error: assert.fail,
      send(d, text) {
        sent.push([d, text]);
      },
      ...extra,
    });
    engines.push(e);
    return e;
  }
  t.after(() => {
    engines.forEach((e) => e.dispose());
    if (old === undefined) delete process.env.CSL_AGENT_KIT_HOME;
    else process.env.CSL_AGENT_KIT_HOME = old;
    rmSync(root, { recursive: true, force: true });
  });
  return { root, sent, open };
}
import test from "node:test";
import assert from "node:assert/strict";
function assessment(request, rows) {
  const { goal, criteria: labels, open, nextGap, ...identity } = request;
  let next = nextGap;
  const gaps = [];
  const criteria = rows.map(({ status, evidence: observation }, i) => {
    const criterionId = `C${i + 1}`,
      gapIds = [],
      evidence = [{ source: "sync.txt", observation }];
    if (!["passed", "pending"].includes(status)) {
      const id = open.find((g) => g.criterionIds.includes(criterionId))?.id ?? `G${next++}`;
      gapIds.push(id);
      gaps.push({
        id,
        criterionIds: [criterionId],
        category: "incorrect_behavior",
        expected: labels[i],
        actual: observation,
        reason: observation,
        remediation: `Repair ${labels[i]}`,
        evidence,
      });
    }
    return { criterionId, status, evidence, gapIds };
  });
  const resolved = open
    .filter((g) => !gaps.some((x) => x.id === g.id))
    .map((g) => ({ id: g.id, evidence: criteria[0].evidence }));
  return {
    ...identity,
    criteria,
    gaps,
    resolved,
    summary: "Sync checks",
    verdict: gaps.length ? "unmet" : rows.some((x) => x.status === "pending") ? "unverified" : "achieved",
  };
}
function syncFixture(t, assess, tracking, focus = () => "sync") {
  const f = fixture(t, {
    focus,
    assess: async (input) => ({
      report: assessment(input, await assess(input)),
      observations: [],
      runId: "fixture",
      model: "fixture",
    }),
  });
  const { root } = f;
  store(root, "init");
  writeFileSync(join(root, "sync.txt"), "A uploaded");
  store(root, "create", "task", "sync", {
    title: "Sync",
    required: true,
    targets: [{ id: "sync", description: "Sync" }],
    steps: [{ id: "upload", description: "Upload progress", tracking: tracking ?? { mode: "none" } }],
  });
  const change = (action, input = {}) =>
    store(root, action, "task", "sync", { expected: store(root, "context", "task", "sync").version, ...input });
  change("start");
  function complete() {
    change("result", { targetId: "sync", evidence: "A uploaded" });
    change("note", { kind: "summary", text: "A uploaded" });
    const { review } = change("assess", { required: true, reason: "Fixture review", files: ["sync.txt"] });
    const runId = "fixture-" + Math.random();
    change("feedback", {
      report: {
        runId,
        taskId: "sync",
        mode: "independent subagent",
        snapshot: review.snapshot,
        fingerprint: review.fingerprint,
        files: ["sync.txt"],
        model: "fixture",
        checks: "fixture",
        authorEvidence: "fixture",
        limits: "simulated",
        findings: [],
        risks: [],
        previous: [],
        workspaceEvidence: [],
        outcome: "no blocking findings",
      },
    });
    change("report", { runId, evidence: "fixture" });
    change("complete");
  }
  const e = f.open(),
    g = e.manage("create", {
      instructions: "Verify sync",
      name: "Reader",
      mode: "goal",
      taskId: "sync",
      goal: "Sync progress",
      criteria: ["Upload", "Restore"],
    });
  return { ...f, e, g, change, complete };
}
import guardExtension from "../pi/extensions/csl-guard.ts";
import { evaluate } from "../pi/lib/guard-goal.ts";
test("Evaluator rejects incomplete, stale and contradictory final reports", () => {
  const input = {
    open: [],
    nextGap: 1,
    progressSeq: 0,
    schemaVersion: 1,
    taskId: "sync",
    missionId: "guard",
    evaluationId: "run",
    taskVersion: 3,
    phase: "final",
    goal: "Sync",
    criteria: ["Upload", "Restore"],
  };
  const report = assessment(input, [
    { status: "passed", evidence: "A" },
    { status: "unmet", evidence: "B" },
  ]);
  const retry = { ...input, open: report.gaps, nextGap: 2 };
  const incomplete = assessment(retry, Array(2).fill({ status: "passed", evidence: "A" }));
  incomplete.resolved = [];
  assert.throws(() => evaluate(retry, incomplete), /Unaccounted/);
  for (const mutate of [
    (r) => r.criteria.pop(),
    (r) => r.taskVersion++,
    (r) => (r.evaluationId = "old"),
    (r) => (r.criteria[0].evidence = []),
    (r) => (r.verdict = "achieved"),
    (r) => (r.gaps = []),
    (r) => (r.criteria[1].criterionId = "C1"),
    (r) => (r.criteria[1].status = "pending"),
    (r) => (r.gaps[0].criterionIds = ["C1"]),
    (r) => r.gaps.push(r.gaps[0]),
    (r) => (r.gaps[0].reason = " "),
  ]) {
    const copy = structuredClone(report);
    mutate(copy);
    assert.throws(() => evaluate(input, copy));
  }
});

test("E2E Goal waits for focus and drops a superseded assessment without using retries", async (t) => {
  let release,
    focus = "sync";
  const pending = Array(2).fill({ status: "pending", evidence: "In progress" });
  const { root, e, sent, change } = syncFixture(
    t,
    () =>
      release
        ? pending
        : new Promise((resolve) => {
            release = resolve;
          }),
    { mode: "count", unit: "items", total: 10 },
    () => focus,
  );
  change("node", { nodeId: "upload", status: "in_progress" });
  const advance = (completed) => {
    const t = store(root, "context", "task", "sync");
    return store(root, "progress", "task", "sync", {
      nodeId: "upload",
      completed,
      attempt: t.nodes[0].attempt,
      generation: t.progressGeneration,
      planRevision: t.planRevision,
    });
  };
  focus = "other";
  e.tick();
  assert.equal(e.active.status, "pending");
  assert.equal(sent.length, 0);
  focus = "sync";
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  advance(1);
  e.tick();
  await flush();
  advance(2);
  release(pending);
  await flush();
  assert.equal(e.active.evaluation.count, 0);
  release = undefined;
  e.tick();
  await flush();
  change("note", { kind: "progress", text: "Changed during evaluation" });
  release(pending);
  await flush();
  assert.equal(e.active.status, "pending");
  assert.equal(e.active.evaluation.count, 0);
  for (let i = 3; i <= 6; i++) {
    e.tick();
    await flush();
    e.tick();
    assert.ok(e.receive(...sent.at(-1), true));
    advance(i);
    e.settled(sent.at(-1)[0], false, false);
  }
  e.tick();
  await flush();
  assert.equal(e.active.evaluation.count, 5);
  assert.equal(e.active.noProgressCount, 0);
  assert.equal(e.active.status, "pending");
});

test("E2E Pi Goal dispatches fresh read-only Evaluators, repairs gaps across restart and persists all decisions", async (t) => {
  const { fauxRegistry } = await import("../evals/faux-registry.mjs");
  const { fauxAssistantMessage: answer, fauxToolCall: call } = await import("@earendil-works/pi-ai");
  const { root, e, change, complete } = syncFixture(t);
  e.dispose();
  change("node", { nodeId: "upload", status: "in_progress" });
  change("node", { nodeId: "upload", status: "completed", result: "Ready" });
  complete();
  const hooks = {},
    tools = {},
    provider = fauxRegistry(),
    requests = [],
    seen = [],
    wakes = [];
  const ctx = {
    mode: "rpc",
    cwd: root,
    model: provider.getModel(),
    modelRegistry: provider,
    tools: [{ name: "read" }],
    sessionManager: {
      getSessionFile: () => join(root, "eval-session"),
      getSessionId: () => "eval",
      getBranch: () => [{ type: "custom", customType: "csl-task-focus", data: { taskId: "sync" } }],
    },
    isIdle: () => true,
    hasPendingMessages: () => false,
    abort: assert.fail,
    async executeTool(name, { path }) {
      assert.equal(name, "read");
      assert.equal(path, join(root, "sync.txt"));
      return { result: { content: [{ type: "text", text: readFileSync(path, "utf8") }] } };
    },
  };
  const pi = {
    registerCommand() {},
    registerTool(tool) {
      tools[tool.name] = tool;
    },
    on(k, fn) {
      hooks[k] = fn;
    },
    events: {
      on() {
        return () => {};
      },
      emit() {},
    },
    getThinkingLevel: () => "off",
    sendMessage(m) {
      wakes.push({ role: "custom", ...m });
    },
  };
  provider.setResponses([
    (context) => {
      const request = JSON.parse(context.messages.at(-1).content[0].text).request;
      return answer(
        JSON.stringify(assessment(request, Array(2).fill({ status: "passed", evidence: "Never read this file" }))),
      );
    },
    ...[0, 1, 2].flatMap((stage) => [
      (context) => {
        const messages = context.messages.filter((m) => m.role !== "system");
        assert.deepEqual(
          messages.map((m) => m.role),
          ["user"],
        );
        assert.deepEqual(
          context.messages
            .flatMap((m) => m.toolsAdded ?? [])
            .map((x) => x.name)
            .sort(),
          ["find", "git_diff", "git_status", "ls", "read", "search"],
        );
        assert.ok(context.messages.some((m) => m.sections?.preamble?.includes("Check ALL criteria")));
        requests.push(JSON.parse(messages[0].content[0].text).request);
        return answer([call("read", { file: "sync.txt" })], { stopReason: "toolUse" });
      },
      (context) => {
        const text = context.messages.at(-1).content[0].text;
        seen.push(text);
        const request = requests.at(-1);
        const report = assessment(request, [
          { status: "passed", evidence: text },
          { status: stage === 2 ? "passed" : "unmet", evidence: stage === 2 ? text : "restore missing" },
        ]);
        if (stage === 0) {
          report.gaps.push({ ...report.gaps[0], id: "G2", reason: "restore conflict", expected: "Resolve conflicts" });
          report.criteria[1].gapIds.push("G2");
        }
        return answer(JSON.stringify(report));
      },
    ]),
  ]);
  guardExtension(pi);
  hooks.session_start({}, ctx);
  t.after(() => hooks.session_shutdown());
  hooks.input({ source: "user" }, ctx);
  const manage = async (params) =>
    JSON.parse((await tools.guard_manage.execute("id", params, undefined, undefined, ctx)).content[0].text);
  const { missionId } = await manage({
    action: "create",
    config: JSON.stringify({
      name: "Reader",
      instructions: "Verify sync",
      mode: "goal",
      taskId: "sync",
      goal: "Sync",
      criteria: ["Upload", "Restore"],
    }),
  });
  const inspect = async () => {
    const { readdirSync } = await import("node:fs");
    const base = join(root, "guards", "sessions");
    for (const dir of readdirSync(base)) {
      const path = join(base, dir);
      const state = JSON.parse(readFileSync(join(path, "runtime.json")));
      if (state.active?.missionId === missionId) return state.active;
      if (state.archived) return JSON.parse(readFileSync(join(path, missionId, "mission.json")));
    }
    throw Error("Missing mission");
  };
  async function waitFor(status) {
    hooks.agent_settled({ aborted: false }, ctx);
    for (let i = 0; i < 500; i++) {
      const g = await inspect();
      if (g.status === status && (status !== "running" || g.attempt)) return g;
      if (g.status === "blocked") assert.fail(g.issue.message);
      await new Promise((r) => setTimeout(r, 20));
    }
    assert.fail(JSON.stringify(await inspect()));
  }
  const blocked = await waitFor("blocked");
  assert.match(blocked.issue.message, /Unverified evidence source/);
  assert.equal(blocked.evaluation.count, 0);
  assert.equal(wakes.length, 0);
  hooks.input({ source: "user" }, ctx);
  await manage({ action: "resume", config: JSON.stringify({ missionId, revision: blocked.revision }) });
  await waitFor("running");
  assert.equal(wakes.length, 1);
  const message = wakes[0];
  assert.match(message.content, /restore conflict/);
  assert.match(message.content, /restore missing/);
  hooks.before_agent_start({ messageType: "custom", message }, ctx);
  hooks.message_start({ message }, ctx);
  assert.equal(hooks.tool_call({ toolName: "guard_manage" }, ctx).block, true);
  await assert.rejects(manage({ action: "stop" }), /Direct user/);
  writeFileSync(join(root, "sync.txt"), "Conflicts fixed");
  complete();
  hooks.agent_settled({ aborted: false }, ctx);
  hooks.session_shutdown();
  guardExtension(pi);
  hooks.session_start({}, ctx);
  hooks.input({ source: "user" }, ctx);
  await manage({ action: "current" });
  await waitFor("running");
  assert.equal(wakes.length, 2);
  assert.deepEqual(
    requests[1].open.map((g) => g.id),
    ["G1", "G2"],
  );
  assert.match(wakes[1].content, /restore missing/);
  assert.doesNotMatch(wakes[1].content, /restore conflict/);
  hooks.before_agent_start({ messageType: "custom", message: wakes[1] }, ctx);
  hooks.message_start({ message: wakes[1] }, ctx);
  writeFileSync(join(root, "sync.txt"), "Upload and restore verified");
  complete();
  hooks.agent_settled({ aborted: false }, ctx);
  const done = await waitFor("completed");
  assert.equal(done.evaluation.count, 3);
  assert.equal(wakes.length, 2);
  assert.equal(new Set(requests.map((r) => r.evaluationId)).size, 3);
  assert.match(seen[0], /A uploaded/);
  assert.match(seen[2], /Upload and restore verified/);
  hooks.session_shutdown();
  guardExtension(pi);
  hooks.session_start({}, ctx);
  hooks.input({ source: "user" }, ctx);
  const records = await Promise.all(
    [1, 2, 3].map((evaluation) => manage({ action: "inspect", config: JSON.stringify({ missionId, evaluation }) })),
  );
  assert.deepEqual(
    records.map((x) => x.report.verdict),
    ["unmet", "unmet", "achieved"],
  );
  assert.deepEqual(
    records.map((x) => x.report.resolved.map((g) => g.id)),
    [[], ["G2"], ["G1"]],
  );
  assert.notEqual(records[0].runId, records[1].runId);
  assert.equal(records[0].report.gaps.length, 2);
});
