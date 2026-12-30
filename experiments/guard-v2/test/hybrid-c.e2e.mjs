import test from "node:test";
import assert from "node:assert/strict";
import { scenario, timing, objective } from "./pi-host.mjs";
for (const expire of [false, true])
  test(`Hybrid C: check one task on time, deadline ${expire}`, async (t) => {
    const { m, rows, calls } = await scenario(t, {
      config: {
        instructions: "Continue",
        taskId: "goal",
        objective,
        deadline: expire ? 1500 : 10000,
        schedule: {
          ...timing,
          trigger: "check",
          interval: expire ? 5000 : 100,
        },
      },
      firstIncomplete: true,
    });
    assert.equal(rows.length, 1);
    assert.equal(m.reason, expire ? "deadline" : "achieved");
    assert.equal(calls.length, expire ? 1 : 2);
    if (!expire) assert(calls[1].time - calls[0].time >= 100);
    else assert.equal(rows[0].status, "in_progress");
  });
