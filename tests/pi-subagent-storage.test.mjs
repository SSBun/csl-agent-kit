import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync, utimesSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
let skipRuntime = false;
try {
  for (const pkg of ["pi-agent-core", "pi-ai", "pi-coding-agent"]) import.meta.resolve(`@earendil-works/${pkg}`);
} catch { skipRuntime = "Optional Pi runtime unavailable"; }
import { sessionStore } from "../pi/lib/subagent-store.ts";
import { inventory, retention } from "../pi/lib/subagent-inventory.ts";

test("cleanup protects current parents, changed ownership and stale previews", t => {
  const root = mkdtempSync(join(tmpdir(), "subagent-storage-"));
  const previous = process.env.CSL_AGENT_KIT_HOME;
  process.env.CSL_AGENT_KIT_HOME = root;
  t.after(() => {
    if (previous === undefined) delete process.env.CSL_AGENT_KIT_HOME;
    else process.env.CSL_AGENT_KIT_HOME = previous;
    rmSync(root, { recursive: true, force: true });
  });
  const dir = join(root, "sessions", "pi-subagents");
  const old = Date.now() - 40 * 86400000;
  const make = id => {
    const file = join(root, `${id}.jsonl`);
    const store = sessionStore({ cwd: root, sessionManager: { getSessionId: () => id, getSessionFile: () => file } });
    store.save({ conversations: [{ id: "a", owner: id, options: {}, history: [{ role: "user", content: "PRIVATE" }], reads: [], lastActivity: old, archivedAt: old }], runs: [] });
    store.close();
    const path = join(dir, store.key + ".json");
    utimesSync(path, old / 1000, old / 1000);
    return { path, file };
  };
  const current = make("current"), orphan = make("orphan"), changed = make("changed");
  const preview = inventory("current");
  assert.equal(preview.candidates.length, 2);
  assert.ok(!JSON.stringify(preview).includes("PRIVATE"));
  assert.equal(readdirSync(dir).length, 3);
  retention(35);
  assert.throws(preview.commit, /policy changed/);
  const latest = inventory("current");
  writeFileSync(changed.file, JSON.stringify({ type: "session", id: "changed" }));
  const busy = sessionStore({ cwd: root, sessionManager: { getSessionId: () => "orphan", getSessionFile: () => orphan.file } });
  const reader = sessionStore({ cwd: root, sessionManager: { getSessionId: () => "orphan", getSessionFile: () => orphan.file } });
  assert.equal(reader.readOnly, true);
  assert.throws(() => reader.save({}), /ownership/);
  assert.equal(latest.commit().skipped, 2);
  reader.close();
  busy.close();
  assert.throws(() => busy.save({}), /ownership/);
  assert.equal(latest.commit().skipped, 1);
  assert.ok(existsSync(current.path) && existsSync(changed.path) && !existsSync(orphan.path));
});

test("archived statistics stay frozen after another instance saves", { skip: skipRuntime }, async () => {
  const { SubagentRuntime } = await import("./fixtures/registered-runtime.mjs");
  const view = new SubagentRuntime(undefined, undefined, {
    readOnly: true,
    load: () => ({ conversations: [{ id: "a", archivedAt: 1, history: [], options: {}, reads: [] }], runs: [] }),
    current() { throw new Error("Subagent archive changed. Reload before continuing."); },
  }).main;
  assert.equal(view.lifecycle()[0].status, "archived");
  view.shutdown();
});
