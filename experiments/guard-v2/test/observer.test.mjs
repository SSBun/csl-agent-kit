import test from "node:test";
import assert from "node:assert/strict";
import { Observer } from "../src/observer.mjs";
test("subscribe, preserve event type and detach", () => {
  let emit, seen;
  const o = new Observer({
    subscribe: (f) => {
      emit = f;
      return () => (emit = null);
    },
  });
  const stop = o.watch((e) => (seen = e));
  emit({ type: "agent_end" });
  assert.deepEqual(seen, { source: "execution", type: "agent_end" });
  stop();
  assert.equal(emit, null);
});
test("immutable facts, report changes without making decisions", () => {
  const facts = { task: { version: 1 } };
  const o = new Observer({
    read: (q) => {
      assert.equal(q.taskId, "a");
      return facts;
    },
  });
  const m = { config: { taskId: "a" } };
  const a = o.capture(m);
  facts.task.version++;
  assert.equal(a.facts.task.version, 1);
  assert.notEqual(o.capture(m).key, a.key);
  assert(!("decision" in a));
});
