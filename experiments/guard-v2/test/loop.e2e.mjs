import test from "node:test";
import assert from "node:assert/strict";
import { scenario, timing } from "./pi-host.mjs";
test("Loop: two independent Tasks without goal evaluation", async (t) => {
  const { m, rows, calls, checks } = await scenario(t, {
    config: { instructions: "Collect", schedule: timing, limit: 2 },
  });
  assert.equal(m.reason, "limit");
  assert.equal(m.closed, 2);
  assert.equal(rows.filter((r) => r.status === "completed").length, 2);
  assert.notEqual(calls[0].id, calls[1].id);
  assert(calls[1].time - calls[0].time >= timing.interval);
  assert.deepEqual(checks, []);
});
