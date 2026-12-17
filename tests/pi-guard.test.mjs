import test from "node:test";
import assert from "node:assert/strict";
import runtime from "../bin/guards/runtime.js";
import { TargetBridge } from "../bin/guards/bridge.js";
import { GuardCore } from "../bin/guards/core.js";
import { evaluateGoal } from "../bin/guards/goal.js";
import { transitionDelivery, workerPhase } from "../bin/guards/lifecycle.js";

function fixture(t) {
  let now = 100000;
  t.mock.method(Date, "now", () => now);
  const owner = { instanceId: "owner" };
  const config = { owner, generation: "generation", guardId: "guard", goal: "Ship", completionCriteria: ["Build", "Publish"],
    schedule: { intervalSeconds: 300 }, dispatchHooks: ["timer", "target_error"] };
  const worker = { schema: "csl-guard-state/v2", generation: config.generation, phase: "watching", enabled: true, supervisionStartedAt: 1 };
  const target = { phase: "idle", revision: 1 };
  const messages = [{ id: "m", role: "toolResult", text: "built", at: 2 }];
  const deliveries = [];
  const bridge = Object.assign(Object.create(TargetBridge.prototype), {
    owner, controls: new Map(), ledger: [], adapter: { history: () => messages }, status: () => target,
    describeState: () => "", configs: () => [config], guard: () => config,
    propose: (_, decision) => { deliveries.push(decision); return { state: "claimed" }; },
  });
  const core = bridge.core = new GuardCore(bridge);
  let previous, reply, input;
  core.load = () => ({ worker: { ...worker, heartbeat: now }, previous });
  t.mock.method(runtime, "write", (_, value) => { previous = value; });
  const model = { completeSimple: async (_, request) => {
    input = JSON.parse(request.messages[0].content);
    return { stopReason: "stop", content: [{ type: "text", text: JSON.stringify(reply) }] };
  } };
  t.mock.method(runtime, "request", async (_, method, { status, context }) => {
    assert.equal(method, "evaluate_goal");
    return evaluateGoal(model, {}, config, status, context);
  });
  return { bridge, config, messages, deliveries, target, worker, input: () => input,
    cancel: () => core.cancel(config),
    async pump(decision, delta = 0) {
      now += delta;
      reply = decision;
      core.pump(config);
      await new Promise(resolve => setImmediate(resolve));
      return previous;
    },
  };
}

const next = { kind: "continue", instruction: "Publish" };
const built = [{ id: "m", excerpt: "built" }];

test("mixed hooks keep the timer after an observation and hold it during a prompt", async t => {
  const f = fixture(t);
  assert.equal((await f.pump(next)).nextWakeAt, 400000);
  f.target.phase = "waiting_user";
  await f.pump(next, 300000);
  assert.equal(f.deliveries.length, 0);
  f.target.phase = "idle";
  await f.pump(next);
  assert.equal(f.deliveries[0].reason, "timer");
});

test("temporary blocks back off, progress resets the delay and permission holds stay held", async t => {
  const f = fixture(t);
  const block = { kind: "blocked", reason: "temporary_dependency", message: "Waiting", citations: built };
  assert.equal((await f.pump(block)).nextWakeAt, 115000);
  assert.equal((await f.pump(block, 15000)).nextWakeAt, 145000);
  assert.equal((await f.pump({ ...block, criterionUpdates: [{ index: 0, citation: 0 }] }, 30000)).nextWakeAt, 160000);
  assert.equal((await f.pump({ ...block, reason: "hold" }, 15000)).status, "need_attention");
  assert.equal((await f.pump(next, 300000)).status, "need_attention");
  assert.equal(f.deliveries.length, 0);
});

test("an earlier report reaches the model but only cited criteria can complete a goal", async t => {
  const f = fixture(t);
  const agreement = f.bridge.supervisionAgreement(f.config, 1);
  const report = { complete: true, completedUnits: 2, evidence: "claimed" };
  for (const value of [report, undefined]) f.bridge.ledger.push({ guardId: "guard", created: 5, supervision: { agreement, report: value } });
  f.messages.push({ id: "receipt", role: "toolResult", progressReceipt: true, text: "recorded", at: 6 });
  const complete = { kind: "complete", message: "Done", citations: built, criterionUpdates: [{ index: 0, citation: 0 }] };
  assert.equal((await f.pump(complete)).status, "monitoring");
  assert.deepEqual(f.input().unverifiedProgressReport, report);
  assert.equal(f.input().evidence.length, 1);
  f.messages.splice(0, 1, { id: "published", role: "toolResult", text: "published", at: 7 });
  const result = await f.pump({ ...complete, citations: [{ id: "published", excerpt: "published" }], criterionUpdates: [{ index: 1, citation: 0 }] }, 15000);
  assert.equal(result.status, "completed");
  assert.equal(result.execution.criteria[0].citation.id, "m");
});

test("changing the schedule during evaluation cancels the old timer proposal", async t => {
  const f = fixture(t);
  await f.pump(next);
  const pending = f.pump(next, 300000);
  f.config.schedule = { intervalSeconds: 600 };
  assert.equal((await pending).nextWakeAt, 1000000);
  assert.equal(f.deliveries.length, 0);
});

test("interrupting a scheduled batch evaluation preserves a wake after resume", async t => {
  const f = fixture(t);
  f.config.goalMode = "scheduled";
  await f.pump({ kind: "batch_complete", message: "Batch done", citations: built });
  const pending = f.pump(next, 300000);
  f.cancel();
  await pending;
  assert.equal(f.deliveries.length, 0);
  await f.pump(next);
  assert.equal(f.deliveries[0].reason, "timer");
});

test("unknown delivery cannot be claimed again and reconnect preserves pause", () => {
  assert.throws(() => transitionDelivery({ state: "unknown" }, "claimed"), { code: "INVALID_DELIVERY" });
  assert.equal(workerPhase({ phase: "paused", enabled: false }, "connected"), "paused");
});
