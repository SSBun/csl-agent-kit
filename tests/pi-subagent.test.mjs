import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
let skip = false;
try {
  import.meta.resolve("@earendil-works/pi-agent-core");
  import.meta.resolve("@earendil-works/pi-ai");
  import.meta.resolve("@earendil-works/pi-coding-agent");
} catch (error) {
  if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
  skip = "Optional Pi runtime unavailable";
}

async function setup(observer, host) {
  const { SessionRuns } = await import("../pi/lib/subagent-runtime.ts");
  const { fauxAssistantMessage } = await import("@earendil-works/pi-ai");
  const { fauxRegistry } = await import('../evals/faux-registry.mjs');
  const provider = fauxRegistry();
  const runs = new SessionRuns(observer, host);
  const ctx = { cwd: process.cwd(), model: provider.getModel(), modelRegistry: provider };
  return { runs, ctx, provider, fauxAssistantMessage };
}

test("role tools read only on demand, track pagination and invalidate changed evidence", { skip }, async t => {
  const { rolePrompt } = await import("../pi/lib/subagent-roles.ts");
  const { workspaceTools, evidence } = await import("../pi/lib/subagent-workspace.ts");
  assert.match(rolePrompt("reviewer"), /read-only pass/);
  assert.match(rolePrompt("explorer"), /Search/);
  assert.throws(() => rolePrompt("../editor"), /Unknown/);
  const cwd = mkdtempSync(join(tmpdir(), "csl-access-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const rows = Array(1201).fill("needle".repeat(16));
  const files = Array.from({ length: 10 }, (_, i) => `file-${i}`);
  for (const file of files) writeFileSync(join(cwd, file), rows.join("\n"));
  symlinkSync("file-1", join(cwd, "link"));
  let reads = 0;
  const ctx = { cwd, tools: [{ name: "read" }], sessionManager: { getSessionId: () => "parent" }, async executeTool(name, { offset, limit }) {
    assert.equal(name, "read");
    reads++;
    const next = offset + limit;
    const notice = next <= rows.length ? `\n\n[${rows.length - next + 1} more lines in file. Use offset=${next} to continue.]` : "";
    return { result: { content: [{ type: "text", text: rows.slice(offset - 1, next - 1).join("\n") + notice }] } };
  } };
  const { tools, inspected, observed } = await workspaceTools(ctx, files, ["."], new AbortController().signal, true);
  assert.equal(reads, 0);
  assert.deepEqual(tools.map(t => t.name).sort(), ["find", "git_diff", "git_status", "ls", "read", "search"]);
  const read = tools.find(t => t.name === "read");
  const search = tools.find(t => t.name === "search");
  for (const file of ["../a", "link", "/etc/hosts", ".git/config"]) await assert.rejects(read.execute("1", { file }), /Scoped/);
  assert.equal(reads, 0);
  const file = files[0];
  assert.match((await search.execute("2", { path: file, query: "needle" })).content[0].text, /file-0:1:/);
  assert.equal(inspected.size, 0);
  for (let start = 1; start <= rows.length; start += 120) await read.execute("3", { file, start });
  assert.equal(inspected.has(file), true);
  evidence.verifyAccess(cwd, [...observed.values()]);
  writeFileSync(join(cwd, file), "changed");
  assert.throws(() => evidence.verifyAccess(cwd, [...observed.values()]), /changed/);
});

test("partial review records limits while an unchecked report has no verdict", { skip }, async () => {
  const { reviewReport } = await import("../pi/lib/subagent-roles.ts");
  const registrations = [];
  const scope = { taskId: "example", files: ["a"], snapshot: "original", check() { return []; }, register(report) { registrations.push(report); }, ledger: null };
  const feedback = JSON.stringify({ snapshot: "forged", outcome: "no blocking findings", findings: [], previous: [], risks: [], checks: "a:1", authorEvidence: "none", limits: "only a" });
  const inspected = new Set(["a"]);
  const limited = JSON.parse(reviewReport(scope, new Set(), "partial", JSON.stringify({
    outcome: "no blocking findings", findings: [], previous: [], risks: [], authorEvidence: "none", limits: "page one",
    evidence: [{ requirement: "identity", location: "a:1", observed: "read" }],
  }), new Set(["a"])));
  assert.equal(limited.outcome, "no blocking findings");
  assert.match(limited.limits, /Files not fully read: a/);
  assert.equal(limited.structured.limits, limited.limits);
  assert.throws(() => reviewReport(scope, inspected, "id", "{}"), /Invalid reviewer report/);
  const { snapshot, checks, ...base } = JSON.parse(feedback);
  const structured = { ...base, evidence: [{ requirement: "identity", location: "a:1", observed: "read" }] };
  assert.throws(() => reviewReport(scope, inspected, "id", JSON.stringify({ ...structured, snapshot })), /Invalid reviewer report/);
  assert.throws(() => reviewReport(scope, inspected, "id", JSON.stringify({ ...structured, outcome: "incomplete" })), /Invalid reviewer report/);
  assert.throws(() => reviewReport(scope, new Set(), "id", JSON.stringify(structured)), /No review material/);
  assert.throws(() => reviewReport(scope, inspected, "id", JSON.stringify({ ...structured, evidence: [] })), /Inconsistent/);
  assert.equal(registrations.length, 1);
  assert.equal(JSON.parse(reviewReport(scope, inspected, "id", JSON.stringify(structured))).snapshot, "original");
  scope.check = () => { throw new Error("drift"); };
  assert.throws(() => reviewReport(scope, inspected, "id", feedback), /drift/);
  assert.deepEqual(registrations.map(report => report.snapshot), ["original", "original"]);
});

test("Explorer questions interrupt waits and replies are scoped to a pending request", { skip }, async () => {
  const { runs, ctx, provider, fauxAssistantMessage } = await setup();
  const { fauxToolCall } = await import("@earendil-works/pi-ai");
  ctx.sessionManager = { getSessionId: () => "parent" };
  ctx.tools = [{ name: "read" }];
  provider.setResponses([
    fauxAssistantMessage([fauxToolCall("ask_parent", { message: "Which module?" })], { stopReason: "toolUse" }),
    context => fauxAssistantMessage(JSON.stringify(context.messages).includes("area-marker") ? "received" : "missing"),
  ]);
  try {
    const run = await runs.spawn(ctx, "off", { task: "inspect", role: "explorer", files: ["package.json"], timeoutMs: 5000 });
    const question = await runs.wait(run.runId);
    assert.equal(question.status, "waiting_for_reply");
    assert.equal(runs.list()[0].request.requestId, question.request.requestId);
    const reply = { requestId: question.request.requestId, decision: "answer", message: "area-marker" };
    await assert.rejects(runs.reply(ctx, run.runId, { ...reply, requestId: "wrong" }));
    await runs.reply(ctx, run.runId, reply);
    await assert.rejects(runs.reply(ctx, run.runId, reply));
    assert.equal((await runs.wait(run.runId)).output, "received");
  } finally { runs.shutdown(); }
});

test("repeated questions and progress share no quota and cancellation leaves no reusable approval", { skip }, async () => {
  const { ParentChannel } = await import("../pi/lib/subagent-parent.ts");
  const controller = new AbortController();
  const channel = new ParentChannel(controller.signal, () => {});
  const [notify, , request] = channel.tools();
  await assert.rejects(request.execute("x", { file: "../secret", message: "no" }));
  for (let i = 0; i < 5; i++) await notify.execute("n", { message: `update ${i}` });
  await notify.execute("n", { message: "update 4" });
  for (let i = 0; i < 9; i++) {
    const answer = channel.ask("Same question?");
    await channel.reply({ requestId: channel.request.requestId, decision: "answer", message: "yes" }, () => assert.fail());
    assert.equal(await answer, "yes");
  }
  const pending = request.execute("r", { file: "package.json", message: "inspect" });
  const requestId = channel.request.requestId;
  await notify.execute("n", { message: "last" });
  controller.abort();
  await assert.rejects(pending, /cancelled/);
  await assert.rejects(channel.reply({ requestId, decision: "approve" }, () => assert.fail()));
});

test("parent receipts isolate batches, preserve findings and allow late acknowledgement", { skip }, async () => {
  const { ParentChannel } = await import("../pi/lib/subagent-parent.ts");
  const channel = new ParentChannel(new AbortController().signal, () => {});
  const [notify] = channel.tools();
  await notify.execute("1", { type: "finding", message: "evidence" });
  channel.stage("a");
  await notify.execute("2", { type: "warning", message: "risk" });
  const answer = channel.ask("Proceed?");
  channel.receipt("a", "delivered");
  assert.equal(channel.urgent, true);
  assert.equal(channel.requestDelivery, "pending");
  channel.stage("b");
  channel.receipt("b", "failed");
  assert.equal(channel.ready, true);
  channel.stage("c");
  channel.receipt("c", "unknown");
  assert.equal(channel.requestDelivery, "unknown");
  channel.receipt("c", "delivered");
  assert.deepEqual(channel.updates.map(item => item.delivery), ["delivered", "delivered"]);
  assert.equal(channel.requestDelivery, "delivered");
  await channel.reply({ requestId: channel.request.requestId, decision: "answer", message: "yes" }, () => assert.fail());
  assert.equal(await answer, "yes");
});

test("each analysis has fresh context, parent communication only and an independent run handle", { skip }, async () => {
  const { runs, ctx, provider, fauxAssistantMessage } = await setup();
  const requests = [];
  provider.setResponses([1, 2].map(() => (context, options) => {
    requests.push({ context, id: options.sessionId });
    return fauxAssistantMessage("done");
  }));
  const ids = await Promise.all(["alpha", "beta"].map(async task => (await runs.spawn(ctx, "off", { task })).runId));
  const results = await Promise.all(ids.map(id => runs.wait(id)));
  assert.deepEqual(results.map(r => r.output), ["done", "done"]);
  assert.equal(new Set(ids).size, 2);
  assert.deepEqual(new Set(requests.map(r => r.id)), new Set(ids));
  for (const { context } of requests) {
    assert.deepEqual(context.messages.map(m => m.role), ["system", "system", "user"]);
    assert.deepEqual(context.messages.flatMap(message => message.toolsAdded ?? []).map(tool => tool.name).sort(), ["ask_parent", "notify_parent"]);
  }
  assert.equal(runs.cancel(ids[0]).status, "completed");
  runs.shutdown();
  await assert.rejects(runs.wait(ids[0]), /Unknown|Subagent session closed/);
});

test("new runs read role budgets, explicit options win and continuation keeps the original budget", { skip }, async t => {
  const home = mkdtempSync(join(tmpdir(), "csl-role-limits-"));
  const previous = process.env.CSL_AGENT_KIT_HOME;
  process.env.CSL_AGENT_KIT_HOME = home;
  t.after(() => {
    if (previous === undefined) delete process.env.CSL_AGENT_KIT_HOME;
    else process.env.CSL_AGENT_KIT_HOME = previous;
    rmSync(home, { recursive: true, force: true });
  });
  const { setOverride, limits } = await import("../pi/lib/csl-settings.ts");
  const { runs, ctx, provider, fauxAssistantMessage } = await setup();
  t.after(() => runs.shutdown());
  provider.setResponses([1, 2, 3].map(() => () => fauxAssistantMessage("ok")));
  setOverride("analysis", "maxTurns", 6);
  setOverride("analysis", "maxTokens", 12345);
  setOverride("analysis", "timeoutMs", 30000);
  const first = await runs.spawn(ctx, "off", { task: "start" });
  await runs.wait(first.runId);
  const options = id => runs.conversations.get(id).options;
  assert.equal(options(first.agentId).maxTurns, 6);
  assert.equal(options(first.agentId).maxTokens, 12345);
  assert.equal(options(first.agentId).timeoutMs, 30000);
  setOverride("analysis", "maxTurns", 7);
  const next = await runs.send(ctx, first.agentId, "continue");
  await runs.wait(next.runId);
  assert.equal(options(first.agentId).maxTurns, 6);
  const explicit = await runs.spawn(ctx, "off", { task: "new", maxTurns: 3 });
  await runs.wait(explicit.runId);
  assert.equal(options(explicit.agentId).maxTurns, 3);
  assert.equal(limits("reviewer").maxTurns, 30);
  assert.equal(limits("reviewer").timeoutMs, 600000);
  setOverride("reviewer", "maxTurns", 47);
  assert.equal(limits("reviewer").maxTurns, 47);
  assert.equal(limits("explorer").maxTurns, 10);
});

test("Pi compaction projects history without replacing the original transcript", { skip }, async () => {
  let saved;
  const store = { load: () => structuredClone(saved), check() {}, save(data) { saved = structuredClone(data); } };
  const { SessionRuns } = await import("../pi/lib/subagent-runtime.ts");
  const { ctx, provider, fauxAssistantMessage } = await setup();
  const host = { idle: () => false, settings: () => ({ reserveTokens: ctx.model.contextWindow - 200, keepRecentTokens: 30 }) };
  const inputs = [];
  provider.setResponses(["first", "summary-marker", "next", "updated-summary", "last"].map(answer => context => {
    inputs.push(JSON.stringify(context.messages));
    return fauxAssistantMessage(answer);
  }));
  const runs = new SessionRuns(undefined, host, store);
  const first = await runs.spawn(ctx, "off", { task: "original-marker " + "a".repeat(5000) });
  await runs.wait(first.runId);
  const second = await runs.send(ctx, first.agentId, "next-marker " + "b".repeat(1800));
  assert.equal((await runs.wait(second.runId)).output, "next");
  assert.match(inputs[1], /original-marker/);
  assert.doesNotMatch(inputs[2], /original-marker/);
  assert.match(inputs[2], /summary-marker/);
  runs.shutdown();
  assert.match(JSON.stringify(saved.conversations[0].history), /original-marker/);
  const restored = new SessionRuns(undefined, host, store);
  assert.equal(inputs.length, 3);
  const third = await restored.send(ctx, first.agentId, "recent " + "c".repeat(300));
  assert.equal((await restored.wait(third.runId)).output, "last");
  assert.match(inputs[3], /summary-marker/);
  assert.match(inputs[3], /next-marker/);
  assert.match(inputs[4], /updated-summary/);
  assert.equal(restored.sessions()[0].compaction.count, 2);
  restored.shutdown();
});

test("continuations serialize by identity, retain prior answers and close independently", { skip }, async () => {
  const { runs, ctx, provider, fauxAssistantMessage } = await setup();
  const requests = [];
  provider.setResponses(["first-answer", "second-answer", "third-answer"].map(answer => context => {
    requests.push(JSON.stringify(context.messages));
    return fauxAssistantMessage(answer);
  }));
  const first = await runs.spawn(ctx, "off", { task: "initial" });
  const second = await runs.send(ctx, first.agentId, "next");
  assert.notEqual(first.runId, second.runId);
  assert.equal((await runs.wait(second.runId)).output, "second-answer");
  assert.match(requests[1], /first-answer/);
  assert.equal(runs.sessions()[0].status, "idle");
  const third = await runs.send(ctx, first.agentId, "again");
  assert.equal((await runs.wait(third.runId)).output, "third-answer");
  assert.match(requests[2], /second-answer/);
  runs.close(first.agentId);
  assert.deepEqual(runs.sessions(), []);
  await assert.rejects(runs.send(ctx, first.agentId, "late"), /Unknown/);
  assert.equal((await runs.wait(first.runId)).output, "first-answer");
});

test("preparation reserves capacity, honors read denial and isolates cancellation", { skip }, async t => {
  isolatedSettings(t)({ concurrency: 4 });
  const { runs, ctx } = await setup();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  ctx.executeTool = async () => {
    await gate;
    return { isError: true, result: { content: [] } };
  };
  const spawn = () => runs.spawn(ctx, "off", { task: "inspect", files: ["package.json"] });
  const pending = Array.from({ length: 4 }, spawn);
  const fifth = await spawn();
  assert.equal(fifth.status, "queued");
  assert.equal(fifth.startedAt, undefined);
  const extra = await runs.send(ctx, fifth.agentId, "refine", "steer");
  assert.equal(extra.runId, fifth.runId);
  assert.equal(runs.cancel(fifth.runId).status, "cancelled");
  assert.equal((await runs.wait(fifth.runId)).startedAt, undefined);
  const sixth = await spawn();
  assert.equal(sixth.status, "queued");
  const [first, second] = runs.list();
  const controller = new AbortController();
  const wait = runs.wait(second.runId, controller.signal);
  controller.abort();
  await assert.rejects(wait, /interrupted/);
  runs.cancel(first.runId);
  assert.equal(runs.list()[1].status, "preparing");
  release();
  const settled = await Promise.allSettled(pending);
  assert.equal(settled[0].value.status, "cancelled");
  for (const entry of settled.slice(1)) assert.match(entry.reason.message, /denied/);
  await assert.rejects(runs.spawn(ctx, "off", { task: "inspect", files: ["../file"] }), /relative/);
  assert.equal((await runs.wait(sixth.runId)).status, "failed");
  assert.equal(runs.list().some(r => r.status === "running"), false);
});

test("saved conversations restore without replaying runs or reopening closed identities", { skip }, async () => {
  const { SessionRuns } = await import("../pi/lib/subagent-runtime.ts");
  let saved;
  const store = { load: () => structuredClone(saved), current: () => structuredClone(saved), bytes: data => Buffer.byteLength(JSON.stringify(data)), check() {}, save(data) { saved = structuredClone(data); } };
  const { ctx, provider, fauxAssistantMessage } = await setup();
  const calls = [];
  provider.setResponses(["history-marker", "closed", "continued"].map(value => context => {
    calls.push(JSON.stringify(context.messages));
    return fauxAssistantMessage(value);
  }));
  const first = new SessionRuns(undefined, undefined, store);
  const a = await first.spawn(ctx, "off", { task: "keep" });
  const original = await first.wait(a.runId);
  const b = await first.spawn(ctx, "off", { task: "close" });
  await first.wait(b.runId);
  first.close(b.agentId);
  first.shutdown();
  const restored = new SessionRuns(undefined, undefined, store);
  assert.deepEqual(restored.sessions().map(s => s.agentId), [a.agentId]);
  assert.deepEqual((await restored.wait(a.runId)).usage, original.usage);
  assert.equal(calls.length, 2);
  const expired = restored.previewDelete(a.agentId);
  restored.archive(a.agentId);
  assert.throws(expired.commit, /expired/);
  assert.equal(restored.sessions().length, 0);
  await assert.rejects(restored.send(ctx, a.agentId, "blocked"), /Unknown/);
  restored.unarchive(a.agentId);
  const next = await restored.send(ctx, a.agentId, "continue");
  assert.equal((await restored.wait(next.runId)).output, "continued");
  assert.match(calls[2], /history-marker/);
  const preview = restored.previewDelete(a.agentId);
  assert.equal(preview.count, 2);
  preview.commit();
  assert.deepEqual(restored.list().map(run => run.agentId), [b.agentId]);
  restored.shutdown();
});

test("automatic delivery batches unclaimed runs and preserves failed sends for wait", { skip }, async () => {
  const sent = [];
  let idle = false;
  const { runs, ctx, provider, fauxAssistantMessage } = await setup(undefined, {
    idle: () => idle,
    send(batch, results) {
      if (sent.length) throw new Error("offline");
      sent.push(results);
      runs.receipt(batch);
    },
  });
  provider.setResponses(["first", "second", "claimed", "recover"].map(value => fauxAssistantMessage(value)));
  const spawn = () => runs.spawn(ctx, "off", { task: "inspect" });
  const [first, second, claimed] = await Promise.all([spawn(), spawn(), spawn()]);
  await runs.wait(claimed.runId);
  const until = async condition => {
    for (let i = 0; i < 200 && !condition(); i++) await new Promise(resolve => setTimeout(resolve, 10));
    assert.ok(condition());
  };
  await until(() => runs.list().every(run => run.finishedAt));
  assert.equal(sent.length, 0);
  idle = true;
  runs.scheduleDelivery();
  await until(() => sent.length === 1);
  assert.deepEqual(sent[0].map(item => item.runId), [first.runId, second.runId]);
  const failed = await spawn();
  await until(() => runs.list().at(-1).delivery === "failed");
  assert.equal((await runs.wait(failed.runId)).status, "completed");
  assert.equal(runs.list().at(-1).delivery, "collected");
  runs.shutdown();
});

test('group waits reserve results, expose budgets and release other runs after any', { skip }, async t => {
  const { runs, ctx, provider, fauxAssistantMessage } = await setup();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  t.after(() => { release(); runs.shutdown(); });
  provider.setResponses([async () => { await gate; return fauxAssistantMessage('later'); }, fauxAssistantMessage('first')]);
  const a = await runs.spawn(ctx, 'off', { task: 'later', maxTurns: 4, maxTokens: 8000 }, undefined, { taskId: 'demo' });
  const b = await runs.spawn(ctx, 'off', { task: 'first' }, undefined, { taskId: 'demo' });
  assert.deepEqual(runs.list('demo').map(r => r.runId), [a.runId, b.runId]);
  assert.deepEqual(runs.list('other'), []);
  const ids = [a.runId, b.runId];
  await assert.rejects(runs.waitGroup([a.runId, a.runId], 'all'), /distinct/);
  const first = await runs.waitGroup(ids, 'any');
  assert.equal(first.results[0].output, 'first');
  assert.deepEqual(first.remaining, [a.runId]);
  assert.equal(runs.inspect(a.runId).remaining.tokens, 8000);
  assert.equal(runs.inspect(a.runId).remaining.turns, 4);
  assert.equal(runs.attention('demo').needsAttention.length, 1);
  assert.deepEqual(runs.attention('other').needsAttention, []);
  const controller = new AbortController();
  const cancelled = runs.waitGroup(ids, 'all', controller.signal);
  controller.abort();
  await assert.rejects(cancelled, /interrupted/);
  const all = runs.waitGroup(ids, 'all');
  release();
  assert.deepEqual((await all).results.map(r => r.output), ['later', 'first']);
  assert.deepEqual(runs.attention().needsAttention, []);
  assert.ok(runs.metrics().deliveryP95Ms >= 0);
});

test('stalled run alerts interrupt waits and pending questions expire on restart', { skip }, async t => {
  const { SessionRuns } = await import('../pi/lib/subagent-runtime.ts');
  const { fauxToolCall } = await import('@earendil-works/pi-ai');
  const { ctx, provider, fauxAssistantMessage } = await setup();
  ctx.sessionManager = { getSessionId: () => 'parent' };
  let data, release;
  const gate = new Promise(resolve => { release = resolve; });
  const store = { load: () => structuredClone(data), save(value) { data = structuredClone(value); }, check() {} };
  const runs = new SessionRuns(undefined, undefined, store);
  t.after(() => { release(); runs.shutdown(); });
  provider.setResponses([async () => { await gate; return fauxAssistantMessage([fauxToolCall('ask_parent', { message: 'Which module?' })], { stopReason: 'toolUse' }); }]);
  const { runId } = await runs.spawn(ctx, 'off', { task: 'inspect' }, undefined, { taskId: 'demo' });
  const waiting = runs.waitGroup([runId], 'all');
  runs.checkHealth(Date.now() + 150000);
  assert.equal((await waiting).status, 'attention');
  release();
  const question = await runs.wait(runId);
  assert.equal(question.status, 'waiting_for_reply');
  assert.equal(runs.inspect(runId).history.at(-1).kind, 'question');
  runs.shutdown();
  const restored = new SessionRuns(undefined, undefined, store);
  t.after(() => restored.shutdown());
  assert.equal(restored.inspect(runId).status, 'interrupted');
  assert.equal(restored.inspect(runId).waitingForReply, false);
  assert.equal(restored.inspect(runId).history.at(-1).kind, 'question');
  await assert.rejects(restored.reply(ctx, runId, { requestId: question.request.requestId, decision: 'answer', message: 'no replay' }));
  assert.equal(restored.attention('demo').needsAttention[0].reason, 'interrupted');
  await restored.wait(runId);
  restored.reconcile(runId);
  assert.deepEqual(restored.attention().needsAttention, []);
});

test('deadline cancels a pending question and classifies the failure', { skip }, async t => {
  const { fauxToolCall } = await import('@earendil-works/pi-ai');
  const { runs, ctx, provider, fauxAssistantMessage } = await setup();
  t.after(() => runs.shutdown());
  provider.setResponses([fauxAssistantMessage([fauxToolCall('ask_parent', { message: 'Need help' })], { stopReason: 'toolUse' })]);
  const { runId } = await runs.spawn(ctx, 'off', { task: 'inspect', timeoutMs: 250 });
  assert.equal((await runs.wait(runId)).status, 'waiting_for_reply');
  await t.waitFor(() => assert.equal(runs.inspect(runId).failure, 'deadline'), { timeout: 3000 });
  assert.equal((await runs.wait(runId)).status, 'timed_out');
  assert.equal(runs.inspect(runId).request, undefined);
});

test('queued work emits a single alert, then starts normally when capacity returns', { skip }, async t => {
  isolatedSettings(t)({ concurrency: 1 });
  const { runs, ctx, provider, fauxAssistantMessage } = await setup();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  t.after(() => { release(); runs.shutdown(); });
  provider.setResponses([async () => { await gate; return fauxAssistantMessage('a'); }, fauxAssistantMessage('b')]);
  const a = await runs.spawn(ctx, 'off', { task: 'busy' });
  const b = await runs.spawn(ctx, 'off', { task: 'queued' });
  assert.equal(b.status, 'queued');
  runs.checkHealth(Date.now() + 125000);
  runs.checkHealth(Date.now() + 126000);
  assert.equal(runs.inspect(b.runId).updates.length, 1);
  assert.match(runs.inspect(b.runId).updates[0].message, /Queue delay/);
  release();
  await t.waitFor(() => assert.ok(runs.inspect(b.runId).finishedAt));
  const group = await runs.waitGroup([a.runId, b.runId], 'all');
  assert.deepEqual(group.results.map(item => item.output), ['a', 'b']);
});

test('other run question interrupts an active wait and survives failed sends', { skip }, async t => {
  const { fauxToolCall } = await import('@earendil-works/pi-ai');
  let sends = 0, release;
  const gate = new Promise(resolve => { release = resolve; });
  const { runs, ctx, provider, fauxAssistantMessage } = await setup(undefined, { idle: () => true, send() { sends++; throw new Error('offline'); } });
  ctx.sessionManager = { getSessionId: () => 'parent' };
  t.after(() => { release(); runs.shutdown(); });
  provider.setResponses([async () => { await gate; return fauxAssistantMessage('a'); },
    fauxAssistantMessage([fauxToolCall('ask_parent', { message: 'Need help' })], { stopReason: 'toolUse' }), fauxAssistantMessage('b')]);
  const a = await runs.spawn(ctx, 'off', { task: 'busy' });
  const b = await runs.spawn(ctx, 'off', { task: 'question' });
  await t.waitFor(() => assert.equal(runs.inspect(b.runId).requestDelivery, 'failed'), { timeout: 3000 });
  assert.equal(sends, 2);
  const question = await runs.wait(a.runId);
  assert.equal(question.runId, b.runId);
  assert.equal(question.waitingOn, a.runId);
  await runs.reply(ctx, b.runId, { requestId: question.request.requestId, decision: 'answer', message: 'continue' });
  release();
  const group = await runs.waitGroup([a.runId, b.runId], 'all');
  assert.deepEqual(group.results.map(item => item.output), ['a', 'b']);
  assert.ok(runs.metrics().parentReplyP95Ms >= 0);
});

function isolatedSettings(t) {
  const prior = process.env.CSL_AGENT_KIT_HOME;
  const home = mkdtempSync(join(tmpdir(), 'subagent-capacity-'));
  process.env.CSL_AGENT_KIT_HOME = home;
  t.after(() => {
    if (prior === undefined) delete process.env.CSL_AGENT_KIT_HOME;
    else process.env.CSL_AGENT_KIT_HOME = prior;
    rmSync(home, { recursive: true, force: true });
  });
  return subagent => writeFileSync(join(home, 'settings.json'), JSON.stringify({ subagent }));
}

async function pilotContext(t) {
  const configure = isolatedSettings(t);
  const cwd = process.env.CSL_AGENT_KIT_HOME;
  writeFileSync(join(cwd, 'AGENTS.md'), 'private-workspace-marker');
  const { AgentSession, ModelRuntime, ModelRegistry } = await import('@earendil-works/pi-coding-agent');
  const { fauxProvider, fauxAssistantMessage } = await import('@earendil-works/pi-ai');
  const { SessionRuns } = await import('../pi/lib/subagent-runtime.ts');
  const provider = fauxProvider();
  const runtime = await ModelRuntime.create({ authPath: join(cwd, 'auth.json'), modelsPath: null, allowModelNetwork: false, refreshOnCreate: false });
  runtime.registerNativeProvider(provider.provider);
  await runtime.setRuntimeApiKey('faux', 'local-only');
  const ctx = { cwd, model: provider.getModel(), modelRegistry: new ModelRegistry(runtime) };
  return { configure, ctx, provider, fauxAssistantMessage, SessionRuns, AgentSession };
}

test('Full Agent recalls only current project hits and verifies their sources', { skip }, async () => {
  const { memoryProbe } = await import('./fixtures/agent-memory-session.mjs');
  await memoryProbe();
});

test('Agent delegation checks exact grants and isolates parent resources without per-call prompts', { skip }, async () => {
  const { delegatedSession } = await import('./fixtures/agent-session.mjs');
  await delegatedSession();
});

test('merged and revised drafts retain task ownership after restart', { skip }, async t => {
  const { ctx, provider, fauxAssistantMessage, SessionRuns } = await pilotContext(t);
  const { fauxToolCall } = await import('@earendil-works/pi-ai');
  ctx.sessionManager = { getSessionId: () => 'parent' };
  ctx.tools = [{ name: 'read' }];
  let data;
  const store = { load: () => structuredClone(data), save(value) { data = structuredClone(value); }, check() {} };
  const runs = new SessionRuns(undefined, undefined, store);
  t.after(() => runs.shutdown());
  provider.setResponses([fauxAssistantMessage([fauxToolCall('write', { file: 'new', content: 'candidate' })], { stopReason: 'toolUse' }), fauxAssistantMessage('done')]);
  const job = await runs.spawn(ctx, 'off', { role: 'worker', task: 'create', input: { permissions: { create: ['new'] } } }, undefined, { taskId: 'example' });
  const source = (await runs.wait(job.runId)).changeSet;
  const merged = await runs.merge(ctx, source, new AbortController().signal);
  runs.updateChanges('reject', source);
  assert.equal(runs.attention('example').needsAttention[0].candidateId, merged.id);
  runs.updateChanges('revise', source, merged);
  runs.shutdown();
  const restored = new SessionRuns(undefined, undefined, store);
  t.after(() => restored.shutdown());
  assert.deepEqual(restored.attention('example').needsAttention.map(item => item.candidateId), [source.id]);
  assert.deepEqual(restored.attention('other').needsAttention, []);
});

test('Reviewer defaults to a fresh Pi session and rejects candidate drift', { skip }, async t => {
  const { ctx, provider, fauxAssistantMessage, SessionRuns, AgentSession } = await pilotContext(t);
  const { fauxToolCall } = await import('@earendil-works/pi-ai');
  const dispose = t.mock.method(AgentSession.prototype, 'dispose');
  ctx.modelRegistry.getAvailable = () => [ctx.model];
  ctx.tools = [{ name: 'read' }];
  ctx.sessionManager = { getSessionId: () => 'parent' };
  const tool = (name, args) => fauxAssistantMessage([fauxToolCall(name, args)], { stopReason: 'toolUse' });
  const runs = new SessionRuns();
  t.after(() => runs.shutdown());
  provider.setResponses([tool('write', { file: 'new', content: 'candidate' }), fauxAssistantMessage('private-author-marker')]);
  const writer = await runs.spawn(ctx, 'off', { role: 'worker', task: 'create', input: { permissions: { create: ['new'] } } });
  const { id, revision, digest } = (await runs.wait(writer.runId)).changeSet;
  const input = { mode: 'candidate', ref: { id, revision, digest } };
  let prompt, reviewTools;
  ctx.executeTool = async name => {
    assert.equal(name, 'read');
    return { result: { content: [{ type: 'text', text: 'private-workspace-marker' }] } };
  };
  provider.setResponses([c => {
    reviewTools = c.messages.flatMap(m => m.toolsAdded ?? []).map(t => t.name).sort();
    return tool('read', { file: 'AGENTS.md' });
  }, c => { prompt = JSON.stringify(c.messages); return tool('read', { file: 'new' }); }, fauxAssistantMessage('inspected')]);
  const review = await runs.spawn(ctx, 'off', { role: 'reviewer', task: 'inspect', input });
  assert.equal(review.agentId, undefined);
  assert.equal((await runs.wait(review.runId)).status, 'completed');
  assert.deepEqual(reviewTools, ['find', 'git_diff', 'git_status', 'ls', 'read', 'search']);
  assert.match(prompt, /private-workspace-marker/);
  assert.doesNotMatch(prompt, /private-author-marker|request_write_access/);
  assert.equal(dispose.mock.callCount(), 2);
  assert.deepEqual(runs.attention().needsAttention.map(item => item.reason).sort(), ['candidate', 'review_feedback']);
  runs.reconcile(review.runId);
  assert.deepEqual(runs.attention().needsAttention.map(item => item.reason), ['candidate']);
  runs.updateChanges('reject', input.ref);
  assert.equal((await runs.wait(review.runId)).status, 'failed');
  assert.equal(runs.attention().needsAttention[0].reason, 'failed');
});

test('Explorer session uses scoped tools even for Pi built-in names', { skip }, async t => {
  const { ctx, provider, fauxAssistantMessage, SessionRuns } = await pilotContext(t);
  const { fauxToolCall } = await import('@earendil-works/pi-ai');
  writeFileSync(join(ctx.cwd, 'allowed'), 'disk-marker');
  ctx.tools = [{ name: 'read' }];
  ctx.sessionManager = { getSessionId: () => 'parent' };
  const calls = [];
  ctx.executeTool = async (name, args) => {
    calls.push([name, args.path]);
    return { result: { content: [{ type: 'text', text: 'host-marker' }] } };
  };
  const requests = [];
  const tool = (name, args) => fauxAssistantMessage([fauxToolCall(name, args)], { stopReason: 'toolUse' });
  provider.setResponses([tool('read', { file: 'allowed' }), tool('read', { file: 'AGENTS.md' }),
    tool('ask_parent', { message: 'Which module?' }), fauxAssistantMessage('done')].map(response => context => {
    requests.push(structuredClone(context.messages));
    return response;
  }));
  const runs = new SessionRuns();
  t.after(() => runs.shutdown());
  const { runId } = await runs.spawn(ctx, 'off', { task: 'inspect', role: 'explorer', files: ['allowed'], timeoutMs: 5000 });
  const question = await runs.wait(runId);
  assert.equal(question.status, 'waiting_for_reply');
  await runs.reply(ctx, runId, { requestId: question.request.requestId, decision: 'answer', message: 'parent-marker' });
  assert.equal((await runs.wait(runId)).output, 'done');
  assert.deepEqual(requests[0].flatMap(m => m.toolsAdded ?? []).map(tool => tool.name).sort(),
    ['ask_parent', 'find', 'git_diff', 'git_status', 'ls', 'notify_parent', 'read', 'request_access', 'search']);
  assert.match(JSON.stringify(requests[1]), /host-marker/);
  assert.match(JSON.stringify(requests[2]), /Scoped operation failed/);
  assert.match(JSON.stringify(requests[3]), /parent-marker/);
  assert.doesNotMatch(JSON.stringify(requests), /disk-marker|private-workspace-marker/);
  assert.ok(calls.length && calls.every(([name, path]) => name === 'read' && path.endsWith('/allowed')));
});

test('Analysis always uses a session, including legacy settings and history', { skip }, async t => {
  const { configure, ctx, provider, fauxAssistantMessage, SessionRuns, AgentSession } = await pilotContext(t);
  const requests = [];
  provider.setResponses(['one-marker', 'two', 'three', 'fresh', 'limited'].map(text => context => {
    requests.push(context.messages);
    return fauxAssistantMessage(text);
  }));
  const dispose = t.mock.method(AgentSession.prototype, 'dispose');
  let saved;
  const store = { load: () => structuredClone(saved), current: () => structuredClone(saved), check() {}, save(data) { saved = structuredClone(data); } };
  let runs = new SessionRuns(undefined, undefined, store);
  t.after(() => runs.shutdown());
  const first = await runs.spawn(ctx, 'off', { task: 'first' });
  assert.equal((await runs.wait(first.runId)).output, 'one-marker');
  configure({ analysis: { engine: 'core' } });
  const follow = async () => runs.wait((await runs.send(ctx, first.agentId, 'continue')).runId);
  assert.equal((await follow()).output, 'two');
  runs.shutdown();
  saved.conversations[0].engine = 'core';
  runs = new SessionRuns(undefined, undefined, store);
  assert.equal((await follow()).output, 'three');
  assert.match(JSON.stringify(requests[2]), /one-marker/);
  assert.equal((await runs.wait((await runs.spawn(ctx, 'off', { task: 'new' })).runId)).output, 'fresh');
  assert.equal(dispose.mock.callCount(), 4);
  const limited = await runs.spawn(ctx, 'off', { task: 'budget', maxTokens: 1 });
  assert.equal((await runs.wait(limited.runId)).status, 'limit_reached');
  assert.equal(dispose.mock.callCount(), 5);
  assert.doesNotMatch(JSON.stringify(requests[4]), /one-marker/);
  for (const messages of requests) {
    assert.equal(messages.filter(message => message.role === 'system' && !message.toolsAdded?.length).length, 1);
    assert.deepEqual(messages.flatMap(message => message.toolsAdded ?? []).map(tool => tool.name).sort(), ['ask_parent', 'notify_parent']);
    assert.doesNotMatch(JSON.stringify(messages), /private-workspace-marker/);
  }
});

test('capacity settings validate limits, bound dispatch and preserve unclaimed runs after shrinking', { skip }, async t => {
  const configure = isolatedSettings(t);
  const { SessionRuns } = await import('../pi/lib/subagent-runtime.ts');
  const { subagentCapacity } = await import('../pi/lib/csl-settings.ts');
  assert.deepEqual(subagentCapacity({}), { concurrency: 16, maxRecords: 32 });
  assert.deepEqual(subagentCapacity({ subagent: { concurrency: 64 } }), { concurrency: 64, maxRecords: 64 });
  assert.deepEqual(subagentCapacity({ subagent: { maxRecords: 8 } }), { concurrency: 8, maxRecords: 8 });
  for (const invalid of [{ concurrency: 0 }, { concurrency: 65 }, { concurrency: 64, maxRecords: 63 }, { concurrency: 1.5 }, { maxRecords: 3 }, { maxRecords: 129 }]) {
    configure(invalid);
    assert.throws(() => new SessionRuns(), /subagent\./);
  }
  configure({ concurrency: 2, maxRecords: 33 });
  const { ctx, provider, fauxAssistantMessage } = await setup();
  let saved, release;
  const store = { load: () => structuredClone(saved), check() {}, save(data) { saved = structuredClone(data); } };
  const runs = new SessionRuns(undefined, undefined, store);
  const gate = new Promise(resolve => { release = resolve; });
  let active = 0, peak = 0;
  provider.setResponses(Array.from({ length: 34 }, () => async () => {
    peak = Math.max(peak, ++active);
    await gate;
    await new Promise(resolve => setImmediate(resolve));
    active--;
    return fauxAssistantMessage('ok');
  }));
  const jobs = await Promise.all(Array.from({ length: 33 }, () => runs.spawn(ctx, 'off', { task: 'load' })));
  release();
  assert.equal(jobs.filter(j => j.status === 'queued').length, 31);
  await t.waitFor(() => assert.ok(runs.list().every(j => j.finishedAt)), { interval: 5, timeout: 5000 });
  assert.equal(peak, 2);
  runs.shutdown();
  configure({ concurrency: 1, maxRecords: 1 });
  const restored = new SessionRuns(undefined, undefined, store);
  t.after(() => restored.shutdown());
  await assert.rejects(restored.spawn(ctx, 'off', { task: 'full' }), /records full/);
  for (const job of jobs) assert.equal((await restored.wait(job.runId)).output, 'ok');
  await assert.rejects(restored.spawn(ctx, 'off', { task: 'bad', files: ['../file'] }), /relative/);
  const next = await restored.spawn(ctx, 'off', { task: 'new' });
  assert.equal((await restored.wait(next.runId)).output, 'ok');
  assert.equal(restored.list().length, 1);
});

test('ten full bursts preserve IDs, bounded concurrency, output routing and queued cancellation', { skip }, async t => {
  isolatedSettings(t);
  const { runs, ctx, provider, fauxAssistantMessage } = await setup();
  t.after(() => runs.shutdown());
  const ids = new Set();
  let active = 0, peak = 0, completed = 0, cancelled = 0;
  for (let round = 0; round < 10; round++) {
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    provider.setResponses(Array.from({ length: 32 }, () => async context => {
      peak = Math.max(peak, ++active);
      await gate;
      await new Promise(resolve => setImmediate(resolve));
      active--;
      return fauxAssistantMessage(JSON.stringify(context.messages).match(/MARK-\d+-\d+/)[0]);
    }));
    const jobs = await Promise.all(Array.from({ length: 32 }, (_, i) => runs.spawn(ctx, 'off', { task: `MARK-${round}-${i}` })));
    try {
      assert.equal(jobs.filter(job => job.status === 'queued').length, 16);
      assert.equal(runs.metrics().running, 16);
      assert.equal(runs.metrics().queued, 16);
      await assert.rejects(runs.spawn(ctx, 'off', { task: 'overflow' }), /queue full/);
      if (round % 2) for (const i of [16, 19, 25, 31]) runs.cancel(jobs[i].runId);
    } finally { release(); }
    const results = await Promise.all(jobs.map(job => runs.wait(job.runId)));
    results.forEach((result, i) => {
      ids.add(result.runId);
      if (round % 2 && [16, 19, 25, 31].includes(i)) {
        assert.equal(result.status, 'cancelled');
        assert.equal(result.startedAt, undefined);
        cancelled++;
      } else {
        assert.equal(result.status, 'completed');
        assert.equal(result.output, `MARK-${round}-${i}`);
        completed++;
      }
      runs.close(jobs[i].agentId);
    });
  }
  assert.deepEqual([ids.size, peak, active, completed, cancelled, runs.sessions().length], [320, 16, 0, 300, 20, 0]);
  const m = runs.metrics();
  assert.deepEqual([m.started, m.completed, m.reclaimed, m.rejected, m.unclaimed, m.running, m.queued], [300, 300, 288, 10, 0, 0, 0]);
  assert.ok(m.averageQueueMs >= 0 && m.completedPerMinute > 0);
});

for (const hosted of [true, false]) test(`unclaimed terminal records survive backpressure (host=${hosted})`, { skip }, async t => {
  isolatedSettings(t);
  const { runs, ctx, provider, fauxAssistantMessage } = await setup(undefined, hosted ? { idle: () => false, send: () => assert.fail('busy parent') } : undefined);
  t.after(() => runs.shutdown());
  provider.setResponses(Array.from({ length: 33 }, (_, i) => fauxAssistantMessage(`answer-${i}`)));
  const jobs = [];
  for (let i = 0; i < 32; i++) {
    const job = await runs.spawn(ctx, 'off', { task: `item ${i}` });
    jobs.push(job);
    await t.waitFor(() => assert.ok(runs.list().at(-1).finishedAt), { interval: 2, timeout: 5000 });
  }
  assert.equal(runs.metrics().unclaimed, 32);
  await assert.rejects(runs.spawn(ctx, 'off', { task: 'overflow' }), /records full/);
  assert.equal(runs.metrics().rejected, 1);
  for (const [i, job] of jobs.entries()) assert.equal((await runs.wait(job.runId)).output, `answer-${i}`);
  const extra = await runs.spawn(ctx, 'off', { task: 'recovery' });
  assert.equal((await runs.wait(extra.runId)).output, 'answer-32');
  assert.equal((await runs.wait(extra.runId)).output, 'answer-32');
});

test("terminal events are unique and partial output remains identifiable", { skip }, async () => {
  const events = [];
  const { runs, ctx, provider, fauxAssistantMessage } = await setup(run => { if (run) events.push(run.runId); });
  provider.setResponses([fauxAssistantMessage("prefix", { stopReason: "length" })]);
  const { runId } = await runs.spawn(ctx, "off", { task: "bounded" });
  const result = await runs.wait(runId);
  assert.equal(result.status, "limit_reached");
  assert.equal(result.output, "prefix");
  assert.equal(result.truncation.omitted, null);
  runs.cancel(runId);
  await runs.wait(runId);
  assert.deepEqual(events, [runId]);
  runs.shutdown();
});
