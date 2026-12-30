import test from "node:test";
import assert from "node:assert/strict";
import { Messenger } from "../src/messenger.mjs";
const d = { action: "repair", attempt: "a" };
test("one active claim, reject substituted identity and replay", async () => {
  let tries;
  const m = new Messenger((message, claim) => {
    tries = [claim({ ...d, attempt: "b" }), claim(message.details), claim(d)];
    return { ...d, outcome: "settled" };
  });
  assert.equal(await m.notify(d, "task", ["gap"], () => true), "settled");
  assert.deepEqual(tries, [false, true, false]);
});
for (const [label, send] of [
  [
    "lost",
    () => {
      throw Error();
    },
  ],
  ["unclaimed", () => ({ ...d, outcome: "settled" })],
  [
    "wrong receipt",
    (_, claim) => {
      claim(d);
      return { attempt: "b", outcome: "settled" };
    },
  ],
])
  test(label, async () =>
    assert.equal(
      await new Messenger(send).notify(d, "", [], () => true),
      "unknown",
    ),
  );
test("no late claim after send returns", async () => {
  let late;
  await new Messenger((_, claim) => {
    late = claim;
    return { ...d, outcome: "not-started" };
  }).notify(d, "", [], () => true);
  assert.equal(late(d), false);
});
