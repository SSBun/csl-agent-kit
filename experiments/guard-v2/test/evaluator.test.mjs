import test from "node:test";
import assert from "node:assert/strict";
import { Evaluator } from "../src/evaluator.mjs";
const p = {
  parent: "p",
  due: true,
  objective: { scope: "mission", criteria: ["security"] },
  bound: "t",
  progress: 0,
  budget: 3,
};
const f = {
  parent: "p",
  authorized: true,
  idle: true,
  focus: "t",
  task: {
    id: "t",
    version: 1,
    progressSeq: 1,
    status: "completed",
    reviewRequired: true,
  },
};
for (const [key, value, action] of [
  ["active", true, "wait"],
  ["authorized", false, "deny"],
  ["parent", "other", "deny"],
  ["idle", false, "wait"],
  ["focus", "foreign", "wait"],
  ["interrupted", true, "pause"],
  ["uncertain", true, "unknown"],
  ["pendingResults", true, "wait"],
  ["waiting", true, "wait"],
])
  test(`gate ${key}`, async () =>
    assert.equal(
      (await new Evaluator(assert.fail).evaluate(p, { ...f, [key]: value }))
        .action,
      action,
    ));
for (const [v, action] of [
  ["met", "achieved"],
  ["missing", "repair"],
  ["blocked", "deny"],
  ["invalid", "assessment-failed"],
])
  test(`criterion ${v}`, async () =>
    assert.equal(
      (await new Evaluator(() => [v]).evaluate(p, f)).action,
      action,
    ));
test("held DAG allows ready sibling", () => {
  const e = new Evaluator();
  for (const ready of [false, true])
    assert.equal(
      e.gate(p, { ...f, task: { ...f.task, held: true, ready, stale: [] } }),
      ready ? "ready" : "deny",
    );
});
test("wrong run denied", () =>
  assert.equal(
    new Evaluator().gate({ ...p, bound: null, origin: "m/2" }, f),
    "deny",
  ));
