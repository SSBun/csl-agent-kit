import test from "node:test";
import assert from "node:assert/strict";
import { connect } from "../src/connect.mjs";
const schedule = {
  trigger: "run",
  cadence: "rate",
  missed: "skip",
  interval: 500,
};
function setup(t) {
  const g = connect({ file: ":memory:", parent: "parent", clock: () => 100 });
  t.after(() => g.store.close());
  return g;
}
test("paused configuration changes are atomic, versioned, and cannot expand task scope", (t) => {
  const g = setup(t),
    m = g.create({
      instructions: "check",
      taskId: "probe",
      objective: { scope: "mission", criteria: ["evidence"] },
    });
  assert.throws(() => g.control(m, "update", { budget: 9 }));
  const p = g.control(m, "pause");
  for (const patch of [
    { taskId: "other" },
    { instructions: "replacement" },
    { budget: 0 },
    { deadline: -1 },
    { schedule },
    { objective: null },
    {},
  ])
    assert.throws(() => g.control(p, "update", patch));
  assert.deepEqual(g.current(), p);
  const updated = g.control(p, "update", { budget: 4, deadline: 500 });
  assert.equal(updated.status, "paused");
  assert.equal(updated.config.budget, 4);
  assert.equal(updated.config.deadline, 500);
  assert.throws(() => g.control(p, "resume"));
  assert.equal(g.control(updated, "resume").status, "pending");
});
test("cron update recomputes due time, cannot change run scope", (t) => {
  const g = setup(t);
  const m = g.create({ instructions: "collect", schedule, limit: 2 });
  const p = g.control(m, "pause");
  const cron = {
    trigger: "run",
    missed: "skip",
    cron: "0 * * * *",
    timeZone: "UTC",
  };
  assert.throws(() =>
    g.control(p, "update", { schedule: { ...cron, cron: "* *" } }),
  );
  const next = g.control(p, "update", { schedule: cron, limit: 4 });
  assert.equal(next.due, 3600000);
  assert.equal(next.config.limit, 4);
  assert.equal(next.run, 1);
});
test("unresolved attempts cannot change their budget or be superseded", async (t) => {
  const g = connect({
    file: ":memory:",
    parent: "p",
    read: () => ({ idle: true, parent: "p", authorized: true }),
    send: () => {
      throw Error("loss");
    },
  });
  t.after(() => g.store.close());
  g.create({ instructions: "collect", schedule });
  await g.check();
  const m = g.current();
  assert(m.unknown);
  assert.throws(() => g.control(m, "update", { budget: 10 }));
  assert.throws(() => g.create({ instructions: "collect", schedule }));
});
