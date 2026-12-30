import test from "node:test";
import assert from "node:assert/strict";
import { scenario, timing } from "./pi-host.mjs";
test("Hybrid A: check aggregate before and after runs, stop on objective", async (t) => {
  const { m, rows, calls, checks } = await scenario(t, {
    config: {
      instructions: "Gather results",
      schedule: timing,
      objective: { scope: "mission", criteria: ["two results"] },
      limit: 4,
    },
  });
  assert.equal(m.reason, "achieved");
  assert.equal(m.closed, 2);
  assert.equal(rows.length, 2);
  assert.deepEqual(
    calls.map((c) => c.run),
    [1, 2],
  );
  assert.deepEqual(checks, [0, 1, 1, 2]);
});
