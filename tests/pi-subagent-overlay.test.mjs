import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let skip = false;
try { import.meta.resolve("@earendil-works/pi-coding-agent"); }
catch (error) {
  if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
  skip = "Optional Pi SDK unavailable";
}

async function fixture(t) {
  const { openDraft } = await import("../pi/lib/subagent-overlay.ts");
  const cwd = mkdtempSync(join(tmpdir(), "csl-draft-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const original = "\uFEFFuser edit\r\nlast\r\n";
  const path = join(cwd, "input.txt");
  writeFileSync(path, original);
  const ctx = {
    cwd, sessionManager: { getSessionId: () => "demo" }, tools: [{ name: "read" }],
    async executeTool(name, args) {
      assert.equal(name, "read");
      return { result: { content: [{ type: "text", text: readFileSync(args.path, "utf8") }] } };
    },
  };
  const scope = { edit: ["input.txt"], create: ["new.txt"] };
  const open = (grant = scope, signal = new AbortController().signal) => openDraft(ctx, grant, signal);
  return { cwd, path, original, ctx, open, scope };
}

test("drafts pin the authorized working text and isolate edits and queries", { skip }, async t => {
  const { open, original, path, cwd } = await fixture(t);
  const [a, b] = await Promise.all([open(), open()]);
  await Promise.all([a.edit("input.txt", 0, "user", "first"), b.edit("input.txt", 0, "user", "second")]);
  a.create("new.txt", "first");
  assert.deepEqual(a.find("new"), ["new.txt"]);
  assert.deepEqual(b.ls(), ["input.txt"]);
  assert.deepEqual((await a.search("first")).map(x => x.file), ["input.txt", "new.txt"]);
  assert.equal((await b.read("input.txt")).content, original.replace("user", "second"));
  assert.equal(readFileSync(path, "utf8"), original);
  assert.equal(existsSync(join(cwd, "new.txt")), false);
  writeFileSync(path, "external");
  const changes = a.diff();
  assert.equal(changes.files[0].base.content, original);
  assert.match(changes.files[0].patch, /first edit/);
  changes.files[0].base.content = "mutated";
  assert.equal(a.diff().files[0].base.content, original);
  await assert.rejects(a.edit("input.txt", 0, "first", "old"), /Stale/);
  await a.edit("input.txt", 1, "first", "user");
  assert.deepEqual(a.diff().files.map(x => x.operation), ["create"]);
  a.discard();
  assert.throws(() => a.diff());
  assert.equal(readFileSync(path, "utf8"), "external");
});

test("invalid scope, host denial, collisions and interrupted reads fail closed", { skip }, async t => {
  const { open, ctx, scope, cwd, original } = await fixture(t);
  for (const file of ["../outside", "/tmp/x", ".git/config", "input.txt"]) await assert.rejects(open({ create: [file] }));
  const a = await open({ read: ["input.txt"], create: ["new.txt"] });
  await assert.rejects(a.edit("input.txt", 0, "user", "unauthorized"));
  writeFileSync(join(cwd, "new.txt"), "external");
  assert.throws(() => a.create("new.txt", "collision"));
  ctx.executeTool = async () => ({ isError: true, result: { content: [] } });
  await assert.rejects(a.read("input.txt"));
  ctx.executeTool = async () => ({ result: { content: [{ type: "text", text: "incomplete" }] } });
  await assert.rejects(a.read("input.txt"), /complete/);
  const ctl = new AbortController();
  const b = await open({ edit: scope.edit }, ctl.signal);
  ctx.executeTool = async () => {
    ctl.abort();
    return { result: { content: [{ type: "text", text: original }] } };
  };
  await assert.rejects(b.edit("input.txt", 0, "user", "cancelled"));
  assert.throws(() => b.find());
});
