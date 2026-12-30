import test from "node:test";
import assert from "node:assert/strict";
import { Scheduler } from "../src/scheduler.mjs";
import { connect } from "../src/connect.mjs";
const scheduler = new Scheduler();
for (const [cron, timeZone, start, expected] of [
  ["0 9 * * 1-5", "Asia/Shanghai", "2026-01-02T02:00Z", "2026-01-05T01:00Z"],
  ["30 2 * * *", "America/New_York", "2026-03-08T05:00Z", "2026-03-09T06:30Z"],
  ["30 1 * * *", "America/New_York", "2026-11-01T05:30Z", "2026-11-01T06:30Z"],
  ["*/15 8,12 * * *", "UTC", "2026-01-01T08:15Z", "2026-01-01T08:30Z"],
  ["0 0 29 2 *", "UTC", "2026-03-01T08:15Z", "2028-02-29T00:00Z"],
  ["0 12 13 * 7", "UTC", "2026-02-12T12:01Z", "2026-02-13T12:00Z"],
])
  test(`calendar ${cron} ${timeZone}`, () =>
    assert.equal(
      scheduler.first({ cron, timeZone }, Date.parse(start)),
      Date.parse(expected),
    ));
for (const cron of ["0 0 31 2 *", "61 * * * *", "* * * *", "*/0 * * * *"])
  test(`reject ${cron}`, () =>
    assert.throws(() => scheduler.first({ cron, timeZone: "UTC" })));
test("reject invalid zone", () =>
  assert.throws(() =>
    scheduler.first({ cron: "* * * * *", timeZone: "No/Such" }),
  ));
test("missed and exact calendar windows", () => {
  const s = { cron: "0 * * * *", timeZone: "UTC", missed: "skip" },
    h = 3600000;
  assert.equal(scheduler.next(0, s, h * 3.5), 4 * h);
  assert.equal(scheduler.next(0, s, h * 3), 3 * h);
  s.missed = "coalesce";
  assert.equal(scheduler.next(0, s, h * 3.5), 3 * h);
  assert.equal(scheduler.next(h * 3, s, h * 3.5), 4 * h);
});
test("no early dispatch or duplicate cron run", async () => {
  let now = 0,
    n = 0;
  const g = connect({
    parent: "p",
    file: ":memory:",
    clock: () => now,
    read: () => ({ parent: "p", idle: true, authorized: true }),
    send: ({ details }, claim) => {
      assert(claim(details));
      n++;
      return { ...details, outcome: "settled" };
    },
  });
  g.create({
    instructions: "scheduled",
    schedule: {
      trigger: "run",
      cron: "* * * * *",
      timeZone: "UTC",
      missed: "skip",
    },
  });
  await g.check();
  assert.equal(n, 0);
  now = 60000;
  await Promise.all([g.check(), g.check()]);
  assert.equal(n, 1);
  g.store.close();
});
