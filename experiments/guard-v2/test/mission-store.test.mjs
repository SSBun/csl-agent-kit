import test from "node:test";
import assert from "node:assert/strict";
import { MissionStore } from "../src/mission-store.mjs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("two writers and parent isolation across reopen", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "store-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const open = (p) => new MissionStore(join(dir, "events"), p);
  const a = open("p"),
    b = open("p"),
    q = open("q");
  a.append(0, "created", { parent: "p" });
  assert.throws(() => b.append(0, "lost", { parent: "p" }));
  assert.throws(() => q.append(0, "bad", { parent: "p" }));
  assert.equal(q.current(), undefined);
  [a, b, q].forEach((x) => x.close());
  const c = open("p");
  assert.equal(c.current().revision, 1);
  c.close();
});
test("bounded history and cursor", () => {
  const s = new MissionStore(":memory:", "p");
  for (let i = 0; i < 103; i++) s.append(i, "next", { parent: "p" });
  const list = s.history();
  assert.equal(list.length, 100);
  assert.equal(s.history(list.at(-1).revision).length, 3);
  s.close();
});
