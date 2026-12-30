import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { Run } from "../pi/lib/subagent-executor.ts";
import { Messenger } from "../pi/lib/subagent-messenger.ts";
import { ParentChannel } from "../pi/lib/subagent-parent.ts";
import { archiveScopes } from "../pi/lib/subagent-archive-scopes.ts";
import { sessionStore } from "../pi/lib/subagent-store.ts";
import { contextTransform } from "../pi/lib/subagent-compaction.ts";
import { builtins, AgentRegistry } from "../pi/lib/subagent-registry.ts";
import { store } from "../pi/lib/task-store.ts";
import { SubagentRuntime } from "./fixtures/registered-runtime.mjs";
import { fauxRegistry } from "../evals/faux-registry.mjs";
import { fauxAssistantMessage as answer, fauxToolCall } from "@earendil-works/pi-ai";
import { assessWithSubagent } from "../pi/lib/guard-subagent.ts";
import { Evaluator } from "../pi/guard-v2/evaluator.mjs";
function env(t, id = "one") {
  const cwd = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), "sa-check-")));
  const old = process.env.CSL_AGENT_KIT_HOME;
  process.env.CSL_AGENT_KIT_HOME = join(cwd, "home");
  t.after(() => {
    if (old) process.env.CSL_AGENT_KIT_HOME = old;
    else delete process.env.CSL_AGENT_KIT_HOME;
    fs.rmSync(cwd, { force: true, recursive: true });
  });
  const modelRegistry = fauxRegistry();
  return {
    cwd,
    sessionManager: { getSessionId: () => id, getSessionFile: () => join(cwd, id + ".jsonl") },
    model: modelRegistry.getModel(),
    modelRegistry,
  };
}
test("Guard sees dormant business checkpoints before consumer reconnection", (t) => {
  const ctx = env(t);
  const partition = archiveScopes(sessionStore(ctx));
  const main = partition();
  main.load();
  for (const key of ["task", "guard"]) {
    partition(key, key === "task").save({
      runs: [], conversations: [],
      communication: [{ runId: key, taskId: "sample", role: "reviewer", status: "running", history: [] }],
    });
  }
  main.close();
  const owner = new SubagentRuntime(undefined, undefined, sessionStore(ctx));
  t.after(() => owner.shutdown());
  for (const action of ['spawn', 'wait', 'cancel', 'reply', 'list']) {
    assert.equal(action in owner, false, `Coordinator must not expose ${action}`);
    assert.equal(typeof owner.main[action], 'function');
  }
  assert.equal('client' in owner.main, false);
  assert.equal('businessActivity' in owner.main, false);
  const expected = [{ runId: "task", taskId: "sample", reason: "interrupted" }];
  assert.deepEqual(owner.businessActivity("sample").attention.needsAttention, expected);
  assert.deepEqual(owner.businessActivity("other").attention.needsAttention, []);
  owner.client(ctx, "off", { ...policy("task"), roles: ["reviewer"], observeBusiness: true });
  assert.deepEqual(owner.businessActivity("sample").attention.needsAttention, expected);
  assert.deepEqual(owner.main.list(), []);
});

const policy = (consumer) => ({
  consumer,
  authority: Symbol(consumer),
  roles: ["analysis"],
  authorize: (r) => !r.files?.length,
});

test("Direct clients isolate messages, cancellation and references across archive reopen", async (t) => {
  const ctx = env(t),
    main = [],
    p = policy("alpha"),
    q = policy("beta");
  let owner = new SubagentRuntime(undefined, { idle: () => true, send: (batch) => main.push(batch) }, sessionStore(ctx));
  t.after(() => owner.shutdown());
  const a = owner.client(ctx, "off", p),
    b = owner.client(ctx, "off", q);
  assert.throws(() => owner.client(ctx, "off", policy("alpha")), /already bound/);
  assert.throws(() => a.spawn({ role: "worker", task: "write" }), /Unauthorized/);
  const stable = { type: "case", id: "42" },
    specific = { type: "phase", id: "one" };
  ctx.modelRegistry.setResponses([
    answer([fauxToolCall("ask_parent", { message: "confirm?" })], { stopReason: "toolUse" }),
    answer("private"),
  ]);
  let changes = 0;
  const unsubscribe = a.subscribe(() => changes++);
  const job = await a.spawn({ task: "ask" }, { conversationRefs: [stable], references: [specific] });
  const question = await a.wait(job.runId);
  assert.equal(question.status, "waiting_for_reply");
  assert.equal(a.messages(job.runId).request.requestId, question.request.requestId);
  assert.throws(() => b.cancel(job.runId));
  assert.throws(() => owner.main.inspect(job.runId));
  assert.deepEqual(owner.main.list(), []);
  assert.deepEqual(b.list(), []);
  await a.reply(job.runId, { requestId: question.request.requestId, decision: "answer", message: "yes" });
  await t.waitFor(() => assert.equal(a.inspect(job.runId).status, "completed"));
  await delay(90);
  assert.deepEqual(main, []);
  assert.ok(changes > 0);
  unsubscribe();
  assert.equal((await a.wait(job.runId)).output, "private");
  ctx.modelRegistry.setResponses([answer("public")]);
  const other = await owner.main.spawn(ctx, "off", { task: "public" });
  await owner.main.wait(other.runId);
  owner.shutdown();
  assert.throws(() => a.list(), /Detached/);
  owner = new SubagentRuntime(undefined, undefined, sessionStore(ctx));
  const restored = owner.client(ctx, "off", p);
  assert.deepEqual(
    owner.main.list().map((r) => r.runId),
    [other.runId],
  );
  assert.equal(restored.sessions([stable])[0].agentId, job.agentId);
  assert.equal(restored.list([stable, specific])[0].runId, job.runId);
  ctx.modelRegistry.setResponses([answer("continued")]);
  const next = await restored.followUp(job.agentId, "continue");
  await restored.wait(next.runId);
  assert.equal(restored.list([stable]).length, 2);
  assert.equal(restored.list([specific]).length, 1);
});

test("Aggregate Guard assessment waits privately without contributing business activity", async (t) => {
  const ctx = env(t),
    owner = new SubagentRuntime();
  t.after(() => owner.shutdown());
  const pi = {
    events: {
      emit(name, r) {
        assert.equal(name, "csl:subagent-client");
        r.client = owner.client(r.ctx, "off", r.policy);
      },
    },
  };
  ctx.modelRegistry.setResponses([
    () => {
      assert.deepEqual(owner.businessActivity("sample").rows, []);
      return answer('["met"]');
    },
  ]);
  const result = await assessWithSubagent(
    pi,
    ctx,
    "mission",
    { criteria: ["proof"], evidence: [{ task: "sample", results: ["proof"] }] },
    new AbortController().signal,
  );
  assert.deepEqual(result.value, ["met"]);
  assert.deepEqual(owner.main.attention().needsAttention, []);
  const gate = new Evaluator(() => assert.fail());
  const p = { parent: "p" },
    f = { parent: "p", authorized: true, idle: true };
  assert.equal(gate.gate(p, { ...f, pendingResults: true }), "wait");
  assert.equal(gate.gate(p, { ...f, needsOwner: true }), "pause");
});

const role = (extra = "") => `---\nname: audit\ndescription: Check\nextends: analysis\n${extra}\n---\nCheck the input`;
test("Role: reserved IDs, malformed fields, privilege expansion and unknown bases fail closed", (t) => {
  const ctx = env(t),
    roles = new AgentRegistry().register(builtins.get("analysis"));
  for (const def of [
    role("tools: [write]"),
    role("resumable: true"),
    role("maxTurns: 99"),
    role("invalidField: true"),
    role().replace("analysis", "nonexistent"),
  ])
    assert.throws(() => roles.registerDefinition("audit", def));
  assert.throws(() => roles.registerDefinition("analysis", role()));
  assert.throws(() => roles.resolve({ role: "missing", task: "a" }, ctx, "off"));
});
test("Role: reject changed user instructions between resolve and prepare", async (t) => {
  const ctx = env(t),
    dir = join(process.env.CSL_AGENT_KIT_HOME, "agents");
  fs.mkdirSync(dir, { recursive: true });
  const path = join(dir, "audit.md");
  fs.writeFileSync(path, role());
  const request = builtins.resolve({ task: "analyze", role: "audit" }, ctx, "off");
  fs.appendFileSync(path, " changed");
  await assert.rejects(request.plan.prepare({}), /changed during preparation/);
});
test("Session: abort inside compaction before publishing checkpoint", async () => {
  const controller = new AbortController(),
    conversation = {};
  let attempts = 0,
    commits = 0;
  const transform = contextTransform({
    conversation,
    model: { ...fauxRegistry().getModel(), contextWindow: 500 },
    settings: { enabled: true, reserveTokens: 100, keepRecentTokens: 10 },
    signal: controller.signal,
    sessionId: "s",
    stream: async () => {
      attempts++;
      controller.abort();
      throw Error("interrupted");
    },
    charge: () => 0,
    exhausted: () => false,
    commit: () => commits++,
    failed: () => {},
  });
  const messages = [
    { role: "system", content: "hello", timestamp: 1 },
    ...Array.from({ length: 10 }, (_, i) => ({ role: "user", content: "x".repeat(1200) + i, timestamp: i + 1 })),
  ];
  const original = structuredClone(messages);
  await assert.rejects(transform(messages), /abort/i);
  assert.deepEqual([attempts, commits, conversation.compaction], [1, 0, undefined]);
  assert.deepEqual(messages, original);
});
test("Session: original model identity required after reopening", async (t) => {
  const ctx = env(t);
  let rt = new SubagentRuntime(undefined, undefined, sessionStore(ctx)).main;
  t.after(() => rt.shutdown());
  ctx.modelRegistry.setResponses([answer("ok")]);
  const job = await rt.spawn(ctx, "off", { task: "hello" });
  await rt.wait(job.runId);
  rt.shutdown();
  rt = new SubagentRuntime(undefined, undefined, sessionStore(ctx)).main;
  await assert.rejects(
    rt.send({ ...ctx, model: { ...ctx.model, id: "drift" } }, job.agentId, "again"),
    /original|changed/i,
  );
});
for (const [kind, want] of [
  ["error", "failed"],
  ["length", "limit_reached"],
  ["empty", "failed"],
  ["stream", "failed"],
  ["tool", "failed"],
  ["timeout", "timed_out"],
  ["budget", "limit_reached"],
])
  test(`Executor: ${kind} produces one terminal transition and detaches`, async () => {
    let disposed = 0,
      terminal = 0,
      unsubscribed = 0;
    const run = new Run("analysis", "stub", (r) => {
      if (!r.active) terminal++;
    });
    run.begin(kind === "timeout" ? 10 : 1000);
    const message = answer(kind === "empty" ? "" : "unfinished", {
      stopReason: ["length", "error"].includes(kind) ? kind : "stop",
    });
    const agent = {
      state: { messages: [message] },
      subscribe(fn) {
        if (kind === "tool") fn({ type: "tool_execution_start", toolName: "read" });
        return () => unsubscribed++;
      },
      abort() {},
      waitForIdle: async () => {},
      hasQueuedMessages: () => false,
    };
    const session = {
      dispose() {
        disposed++;
      },
      async prompt() {
        if (kind === "timeout") await delay(30);
        if (kind === "stream" || kind === "tool") throw Error(kind);
      },
    };
    await run
      .execute(agent, "input", 5, kind === "budget" ? 0 : 50, undefined, session)
      .catch((e) => run.finish("failed", e.message));
    run.stop("cancelled");
    assert.deepEqual([run.status, disposed, terminal, unsubscribed], [want, 1, 1, 1]);
    if (kind === "tool") assert.equal(run.toolCalls, 1);
  });
test("Permission: approval cannot cross a request or survive revocation during read", async () => {
  const controller = new AbortController(),
    a = new ParentChannel(controller.signal, () => {}),
    b = new ParentChannel(new AbortController().signal, () => {});
  const pending = a.ask("read?", "input.txt");
  const denied = assert.rejects(pending);
  const approval = { requestId: a.request.requestId, decision: "approve" };
  await assert.rejects(
    b.reply(approval, () => assert.fail()),
    /Unknown/,
  );
  await assert.rejects(
    a.reply(approval, async () => {
      controller.abort();
      return "secret";
    }),
  );
  await denied;
  assert.throws(() => b.ask("escape", "../outside"));
});
function mail(t, runs, send, idle = () => true) {
  const m = new Messenger({ runs: () => runs, send, idle, save() {}, result: (r) => r, wake() {} });
  t.after(() => m.close());
  return m;
}
test("Messenger: parent busy, out-of-order batches, duplicate and post-claim receipts", async (t) => {
  const runs = [{ delivery: "pending" }],
    ids = [];
  let idle = false;
  const m = mail(
    t,
    runs,
    (id) => ids.push(id),
    () => idle,
  );
  m.scheduleDelivery();
  await delay(90);
  assert.equal(ids.length, 0);
  idle = true;
  m.scheduleDelivery();
  await t.waitFor(() => assert.equal(ids.length, 1));
  runs.push({ delivery: "pending" });
  m.scheduleDelivery();
  await t.waitFor(() => assert.equal(ids.length, 2));
  m.receipt(ids[1]);
  m.receipt(ids[1], false);
  runs[0].delivery = "collected";
  m.receipt(ids[0]);
  assert.deepEqual(
    runs.map((r) => r.delivery),
    ["collected", "delivered"],
  );
});
test("Messenger: failed send is recoverable without automatic duplicate", async (t) => {
  let sends = 0;
  const runs = [{ delivery: "pending" }];
  const m = mail(t, runs, () => {
    sends++;
    throw Error("delivery");
  });
  m.scheduleDelivery();
  await t.waitFor(() => assert.equal(runs[0].delivery, "failed"));
  m.scheduleDelivery();
  await delay(85);
  assert.equal(sends, 1);
});
test("Store: writer exclusion, corruption detection and lock reacquisition", (t) => {
  const ctx = env(t),
    a = sessionStore(ctx);
  a.save({ runs: [] });
  const b = sessionStore(ctx);
  assert.ok(b.readOnly);
  assert.throws(() => b.save({ runs: [] }));
  b.close();
  a.close();
  const file = join(process.env.CSL_AGENT_KIT_HOME, "sessions/pi-subagents", a.key + ".json");
  const original = fs.readFileSync(file);
  fs.writeFileSync(file, "{");
  assert.throws(() => sessionStore(ctx));
  fs.writeFileSync(file, original);
  const c = sessionStore(ctx);
  assert.ok(!c.readOnly);
  c.close();
});
test("Session: cancelled queued continuation never starts or contaminates the next prompt", async (t) => {
  const ctx = env(t),
    rt = new SubagentRuntime().main;
  let release;
  const gate = new Promise((r) => (release = r));
  t.after(() => {
    release();
    rt.shutdown();
  });
  let prompt;
  ctx.modelRegistry.setResponses([
    async () => {
      await gate;
      return answer("first");
    },
    (c) => {
      prompt = JSON.stringify(c.messages);
      return answer("last");
    },
  ]);
  const a = await rt.spawn(ctx, "off", { task: "original" });
  const b = await rt.send(ctx, a.agentId, "forbidden-marker");
  const c = await rt.send(ctx, a.agentId, "tail");
  assert.equal(b.status, "queued");
  rt.cancel(b.runId);
  assert.equal((await rt.wait(b.runId)).status, "cancelled");
  release();
  assert.equal((await rt.wait(a.runId)).output, "first");
  assert.equal((await rt.wait(c.runId)).output, "last");
  assert.match(prompt, /tail/);
  assert.doesNotMatch(prompt, /forbidden-marker/);
});
test("Store: simultaneous parents share a workspace but not execution authority", async (t) => {
  const a = env(t),
    b = {
      ...a,
      modelRegistry: fauxRegistry(),
      sessionManager: { getSessionId: () => "other", getSessionFile: () => join(a.cwd, "other.jsonl") },
    };
  const left = new SubagentRuntime(undefined, undefined, sessionStore(a)).main,
    right = new SubagentRuntime(undefined, undefined, sessionStore(b)).main;
  let release;
  const gate = new Promise((r) => (release = r));
  let entered = 0;
  t.after(() => {
    release();
    left.shutdown();
    right.shutdown();
  });
  for (const ctx of [a, b])
    ctx.modelRegistry.setResponses([
      async () => {
        entered++;
        await gate;
        return answer(ctx.sessionManager.getSessionId());
      },
    ]);
  const [x, y] = await Promise.all([left.spawn(a, "off", { task: "A" }), right.spawn(b, "off", { task: "B" })]);
  await t.waitFor(() => assert.equal(entered, 2));
  await assert.rejects(right.wait(x.runId));
  await assert.rejects(left.send(a, y.agentId, "wrong"));
  left.cancel(x.runId);
  release();
  assert.equal((await left.wait(x.runId)).status, "cancelled");
  assert.equal((await right.wait(y.runId)).output, "other");
});
test("Executor: 512 sequential runs close sessions and reclaim collected records", async (t) => {
  const ctx = env(t),
    rt = new SubagentRuntime().main;
  t.after(() => rt.shutdown());
  ctx.modelRegistry.setResponses(Array.from({ length: 512 }, () => answer("ok")));
  for (let i = 0; i < 512; i++) {
    const run = await rt.spawn(ctx, "off", { task: `probe ${i}` });
    assert.equal((await rt.wait(run.runId)).output, "ok");
    rt.close(run.agentId);
  }
  const m = rt.metrics();
  assert.equal(m.retained + m.reclaimed, 512);
  assert.ok(m.retained <= m.maxRecords);
  assert.equal(m.running + m.queued, 0);
  assert.equal(rt.sessions().length, 0);
});
test("Role: Evaluator cannot accept caller assertions without a Task snapshot", async (t) => {
  const ctx = env(t),
    rt = new SubagentRuntime().main;
  t.after(() => rt.shutdown());
  let calls = 0;
  ctx.modelRegistry.setResponses([
    () => {
      calls++;
      return answer("met");
    },
  ]);
  const input = {
    schemaVersion: 1,
    missionId: "m",
    taskId: "absent",
    taskVersion: 1,
    progressSeq: 0,
    evaluationId: "e",
    phase: "final",
    goal: "test",
    criteria: ["proof"],
    open: [],
    nextGap: 1,
  };
  await assert.rejects(rt.spawn(ctx, "off", { role: "evaluator", task: "evaluate", input }), /Expected task-storage/);
  assert.equal(calls, 0);
  assert.ok(!fs.existsSync(join(ctx.cwd, ".csl-agent-kit/tasks")));
});
test("Role: isolated Evaluator fixture accepts a pending milestone and rejects a fabricated source", async (t) => {
  const ctx = env(t),
    rt = new SubagentRuntime().main;
  t.after(() => rt.shutdown());
  store(ctx.cwd, "init");
  store(ctx.cwd, "create", "task", "sample", {
    title: "Check",
    scope: "Local",
    targets: [{ id: "t", description: "Proof" }],
    steps: [],
    atomicReason: "One observation",
  });
  const identity = {
    schemaVersion: 1,
    missionId: "m",
    taskId: "sample",
    taskVersion: 1,
    progressSeq: 0,
    evaluationId: "e",
    phase: "milestone",
  };
  const input = { ...identity, goal: "test", criteria: ["proof"], open: [], nextGap: 1 };
  for (const source of ["targets", "results"]) {
    const report = {
      ...identity,
      verdict: "unverified",
      summary: "pending",
      criteria: [{ criterionId: "C1", status: "pending", gapIds: [], evidence: [{ source, observation: "pending" }] }],
      gaps: [],
      resolved: [],
    };
    ctx.modelRegistry.setResponses([answer(JSON.stringify(report))]);
    const job = await rt.spawn(ctx, "off", { role: "evaluator", task: "evaluate", input });
    const result = await rt.wait(job.runId);
    if (source === "targets") assert.deepEqual(JSON.parse(result.output).report, report);
    else assert.match(result.error, /Unverified evidence source/);
  }
});
test("Store: restore 160 records after repeated restarts without replay", (t) => {
  const ctx = env(t);
  const data = {
    runs: Array.from({ length: 160 }, (_, i) => ({
      runId: `r${i}`,
      role: "analysis",
      agentId: `a${i}`,
      status: "running",
      model: "mock",
      createdAt: 1,
      delivery: "pending",
      usage: { input: 0, output: 0, total: 0 },
    })),
    conversations: [],
    communication: [],
    changes: [],
  };
  const store = sessionStore(ctx);
  store.save(data);
  store.close();
  for (let i = 0; i < 3; i++) {
    const rt = new SubagentRuntime(undefined, undefined, sessionStore(ctx)).main;
    try {
      assert.equal(rt.list().length, 160);
      assert.ok(rt.list().every((r) => r.status === "interrupted"));
    } finally {
      rt.shutdown();
    }
  }
});
