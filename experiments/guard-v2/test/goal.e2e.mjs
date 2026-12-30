import test from "node:test";
import assert from "node:assert/strict";
import { scenario, objective } from "./pi-host.mjs";
test("Goal: same Task closes, reopens and meets the original criterion", async (t) => {
  const { m, rows, calls, checks } = await scenario(t, {
    config: { instructions: "Verify", taskId: "goal", objective },
  });
  assert.deepEqual(
    calls.map((c) => c.action),
    ["continue", "repair"],
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, "completed");
  assert.deepEqual(checks, ["initial", "verified"]);
  assert.equal(m.reason, "achieved");
});
