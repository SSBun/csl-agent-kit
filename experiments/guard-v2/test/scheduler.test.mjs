import test from "node:test";
import assert from "node:assert/strict";
import { Scheduler } from "../src/scheduler.mjs";
for (const [cadence, missed, time] of [
  ["delay", "skip", 45],
  ["rate", "coalesce", 30],
  ["rate", "skip", 40],
])
  test(`${cadence} ${missed}`, () =>
    assert.equal(
      new Scheduler(() => 35).next(0, { interval: 10, cadence, missed }),
      time,
    ));
test("exact boundary can fire once", () =>
  assert.equal(
    new Scheduler(() => 30).next(0, {
      interval: 10,
      cadence: "rate",
      missed: "skip",
    }),
    30,
  ));
test("replace and cancel timer", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let now = 0;
  const s = new Scheduler(() => now);
  let n = 0;
  s.arm(1, () => n++);
  s.arm(2, () => n++);
  now = 2;
  t.mock.timers.tick(2);
  assert.equal(n, 1);
  s.arm(3, () => n++);
  s.cancel();
  now = 4;
  t.mock.timers.tick(2);
  assert.equal(n, 1);
});
