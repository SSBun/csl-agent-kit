import test from "node:test";
import assert from "node:assert/strict";
import { scenario, timing } from "./pi-host.mjs";
test("Hybrid B: repair each run before starting the next", async (t) => {
  const { m, rows, calls } = await scenario(t, {
    config: {
      instructions: "Verify every result",
      schedule: timing,
      objective: { scope: "run", criteria: ["verified"] },
      limit: 2,
    },
  });
  assert.equal(m.reason, "limit");
  assert.equal(rows.length, 2);
  assert.deepEqual(
    calls.map((c) => [c.action, c.run]),
    [
      ["dispatch", 1],
      ["repair", 1],
      ["dispatch", 2],
      ["repair", 2],
    ],
  );
  assert.equal(m.closed, 2);
});
