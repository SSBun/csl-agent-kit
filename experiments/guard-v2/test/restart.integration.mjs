import test from "node:test";
import assert from "node:assert/strict";
import { connect } from "../src/connect.mjs";
import { setImmediate as flush } from "node:timers/promises";

test("stale cleanup leaves current subscription and timer intact", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const listeners = new Set();
  let now = 0,
    reads = 0;
  const g = connect({
    parent: "p",
    file: ":memory:",
    clock: () => now,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    read() {
      reads++;
      return { idle: false, parent: "p", authorized: true };
    },
  });
  g.create({
    instructions: "Watch",
    schedule: { trigger: "run", cadence: "rate", interval: 10, missed: "skip" },
  });
  const old = g.start();
  await flush();
  old();
  const current = g.start();
  await flush();
  old();
  old();
  assert.equal(listeners.size, 1);
  const previous = reads;
  now = 1000;
  t.mock.timers.tick(1000);
  await flush();
  assert(reads > previous);
  const before = reads;
  for (const listener of listeners) listener({ type: "agent_end" });
  await flush();
  assert(reads > before);
  current();
  current();
  assert.equal(listeners.size, 0);
  g.store.close();
});
