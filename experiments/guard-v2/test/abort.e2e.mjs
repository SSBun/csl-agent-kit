import test from "node:test";
import assert from "node:assert/strict";
import { scenario, timing } from "./pi-host.mjs";
for (const abortAt of ["before", "after"])
  test(`SDK abort ${abortAt} tool`, async (t) => {
    const { m, calls, rows } = await scenario(t, {
      config: { instructions: "Collect", schedule: timing, limit: 1 },
      abortAt,
    });
    assert.equal(m.status, abortAt === "before" ? "paused" : "blocked");
    assert.equal(calls.length, abortAt === "before" ? 0 : 1);
    assert.equal(rows.length, calls.length);
  });
