import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { SubagentRuntime } from "../pi/lib/subagent-runtime.ts";
import { AgentRegistry } from "../pi/lib/subagent-catalog.ts";
import {
  intersect,
  decision,
  sandboxPolicy,
} from "../pi/lib/subagent-policy.ts";
import { launchPlan } from "../pi/lib/subagent-sandbox.ts";
import { environment } from "../pi/lib/subagent-environment.ts";
import { fauxRegistry } from "../evals/faux-registry.mjs";
import {
  fauxAssistantMessage as answer,
  fauxToolCall,
} from "@earendil-works/pi-ai";
const bash = {
  mode: "sandbox",
  filesystem: { read: ["$WORKSPACE", "$TEMP"], write: ["$TEMP"] },
  network: "deny",
};
const policy = {
  tools: {
    read: { "$WORKSPACE/**": "allow", "$WORKSPACE/hidden": "deny" },
    write: { "$TEMP/**": "allow" },
    edit: { "$TEMP/**": "allow" },
    grep: { "$WORKSPACE/src/**": "allow" },
    find: { "$WORKSPACE/src/**": "allow" },
    ls: { "$WORKSPACE/src/**": "allow" },
    bash,
  },
};
function fixture(t) {
  const cwd = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), "perm-")));
  t.after(() => fs.rmSync(cwd, { force: true, recursive: true }));
  fs.mkdirSync(join(cwd, "src"));
  fs.writeFileSync(join(cwd, "src/a.txt"), "visible");
  fs.writeFileSync(join(cwd, "hidden"), "private");
  fs.writeFileSync(join(cwd, "src/.DS_Store"), Buffer.alloc(1024));
  fs.symlinkSync("hidden", join(cwd, "link"));
  const modelRegistry = fauxRegistry();
  return {
    cwd,
    modelRegistry,
    model: modelRegistry.getModel(),
    sessionManager: {
      getSessionId: () => "isolated",
      getSessionFile: () => undefined,
    },
  };
}
const call = async (e, n, args) =>
  (await e.tools.find((x) => x.name === n).execute("id", args)).content[0].text;
test("immutable conjunction keeps parent denials and resource ceilings", () => {
  const a = structuredClone(policy),
    p = intersect(a, {
      tools: {
        read: "allow",
        write: "allow",
        bash: { ...bash, network: "allow" },
      },
    });
  a.tools.read["$WORKSPACE/hidden"] = "allow";
  assert.equal(decision(p, "read", "$WORKSPACE/hidden"), "deny");
  assert.equal(decision(p, "read", "$WORKSPACE/src/a.txt"), "allow");
  assert.equal(decision(p, "edit", "$TEMP/x"), "deny");
  assert.throws(() => (p.layers[0].tools.read = "allow"));
  assert.throws(() => intersect({ tools: { bash: "allow" } }));
  assert.equal(sandboxPolicy(p).network, "deny");
  assert.throws(() => intersect(structuredClone(p)));
  assert.throws(() =>
    intersect({
      tools: {
        bash: { ...bash, filesystem: { read: ["$TEMP/../x"], write: [] } },
      },
    }),
  );
});
test("native Pi tools, independent read/write/edit and linked path denial", async (t) => {
  const ctx = fixture(t),
    e = await environment(ctx, intersect(policy), new AbortController().signal);
  t.after(e.close);
  assert.match(await call(e, "read", { path: "src/a.txt" }), /visible/);
  for (const path of ["hidden", "link", "../outside", "/etc/passwd"])
    await assert.rejects(call(e, "read", { path }));
  await assert.rejects(call(e, "write", { path: "src/a.txt", content: "bad" }));
  await call(e, "write", { path: "$TEMP/demo", content: "old" });
  await call(e, "edit", {
    path: "$TEMP/demo",
    edits: [{ oldText: "old", newText: "new" }],
  });
  await assert.rejects(call(e, "read", { path: "$TEMP/demo" }));
  for (const [name, pattern] of [
    ["grep", "visible"],
    ["find", "*.txt"],
    ["ls", undefined],
  ]) {
    assert.match(await call(e, name, { path: "src", pattern }), /a.txt/);
    await assert.rejects(call(e, name, { path: ".", pattern }));
  }
  e.close();
  await assert.rejects(async () => call(e, "read", { path: "src/a.txt" }));
});
test("grep refuses hard-linked content in a permitted subtree", async (t) => {
  const ctx = fixture(t),
    e = await environment(ctx, intersect(policy), new AbortController().signal);
  t.after(e.close);
  fs.linkSync(join(ctx.cwd, "hidden"), join(ctx.cwd, "src/alias"));
  await assert.rejects(
    call(e, "grep", { path: "src", pattern: "private" }),
    /linked/i,
  );
});
test("edit uses exact resource grants without exposing read", async (t) => {
  const ctx = fixture(t),
    rule = { "$WORKSPACE/src/a.txt": "allow" };
  const e = await environment(
    ctx,
    intersect({
      tools: { edit: "allow" },
      filesystem: { read: rule, write: rule },
    }),
    new AbortController().signal,
  );
  t.after(e.close);
  assert.deepEqual(
    e.tools.map((t) => t.name),
    ["edit"],
  );
  await call(e, "edit", {
    path: "src/a.txt",
    edits: [{ oldText: "visible", newText: "changed" }],
  });
  assert.equal(fs.readFileSync(join(ctx.cwd, "src/a.txt"), "utf8"), "changed");
});
test("OS sandbox confines nested commands, scratch and concurrent runs", async (t) => {
  const ctx = fixture(t);
  const roots = { workspace: ctx.cwd, temp: join(ctx.cwd, "src") };
  const linux = launchPlan(intersect(policy), roots, "linux");
  assert.ok(linux.args.includes("--unshare-all"));
  assert.ok(!linux.args.includes("--share-net"));
  assert.throws(() => launchPlan(intersect(policy), roots, "unsupported"));
  const a = await environment(
      ctx,
      intersect(policy),
      new AbortController().signal,
    ),
    b = await environment(
      ctx,
      intersect({
        tools: {
          bash: { ...bash, filesystem: { read: ["$TEMP"], write: ["$TEMP"] } },
        },
      }),
      new AbortController().signal,
    );
  t.after(a.close);
  t.after(b.close);
  const [first, second] = await Promise.all([
    call(a, "bash", {
      command: `echo success > "$TMPDIR/a"; /bin/bash -c 'echo fail > src/a.txt'; cat src/a.txt; cat "$TMPDIR/a"; echo "$TMPDIR"`,
    }),
    call(b, "bash", {
      command: `cat '${ctx.cwd}/src/a.txt' || echo blocked; echo "$TMPDIR"`,
    }),
  ]);
  assert.match(first, /visible/);
  assert.match(first, /success/);
  assert.match(second, /blocked/);
  assert.doesNotMatch(second, /visible/);
  assert.notEqual(
    first.trim().split("\n").at(-1),
    second.trim().split("\n").at(-1),
  );
  assert.equal(fs.readFileSync(join(ctx.cwd, "src/a.txt"), "utf8"), "visible");
});
test("capability ports filter extensions, MCP methods, skills and per-call approvals", async (t) => {
  const ctx = fixture(t),
    calls = [];
  const names = [
    "web_search",
    "browser",
    "memory_read",
    "sop_search",
    "mcp__demo__lookup",
    "mcp__demo__remove",
    "unlisted",
  ];
  const ports = {
    tools: names.map((name) => ({
      name,
      execute: async () => {
        calls.push(name);
        return { content: [{ type: "text", text: name }] };
      },
    })),
    rules: "RULE-MARKER",
    skills: [
      { name: "knowledge", content: "GOOD" },
      { name: "other", content: "PRIVATE" },
    ],
    approve: async () => calls.length === 0,
  };
  const p = intersect({
    tools: {
      ...Object.fromEntries(names.slice(0, -1).map((n) => [n, "allow"])),
      browser: "ask",
    },
    mcp: { mcp__demo__lookup: "allow" },
    skills: { knowledge: "allow" },
    rules: "deny",
  });
  const e = await environment(ctx, p, new AbortController().signal, ports);
  t.after(e.close);
  assert.match(e.context, /GOOD/);
  assert.doesNotMatch(e.context, /PRIVATE|RULE-MARKER/);
  assert.deepEqual(
    e.tools.map((t) => t.name),
    names.slice(0, 5),
  );
  await call(e, "browser", {});
  await assert.rejects(call(e, "browser", {}));
  for (const n of names.slice(0, 5).filter((n) => n !== "browser"))
    assert.equal(await call(e, n, {}), n);
  assert.equal(calls.length, 5);
});
for (const excluded of [false, true])
  test(`bare SDK runtime accepts external profiles, child cannot regain parent tools (exclusion=${excluded})`, async (t) => {
    const ctx = fixture(t),
      runtime = new SubagentRuntime();
    t.after(() => runtime.shutdown());
    const registry = runtime.main.registry;
    assert.deepEqual(registry.list(), []);
    for (const name of ["outer", "inner"])
      registry.registerDefinition(
        name,
        `---\nname: ${name}\ndescription: independent\npermissions:\n  tools:\n    read: allow\n    write: ${name === "outer" && !excluded ? "deny" : "allow"}\n    csl_subagent_spawn: ${name === "outer" ? "allow" : "deny"}\n---\n${name} profile`,
      );
    const client = runtime.client(ctx, "off", {
      consumer: "custom",
      authority: Symbol(),
      roles: ["outer", "inner"],
      authorize: () => true,
      permissions: intersect({
        tools: { read: "allow", write: "allow", csl_subagent_spawn: "allow" },
      }),
    });
    const use = (name, args) =>
      answer([fauxToolCall(name, args)], { stopReason: "toolUse" });
    let observed = false;
    ctx.modelRegistry.setResponses([
      use("csl_subagent_spawn", { role: "inner", task: "inspect" }),
      use("write", { path: "src/a.txt", content: "bad" }),
      (context) => {
        observed = context.messages.at(-1).isError === true;
        return use("read", { path: "src/a.txt" });
      },
      (context) =>
        answer(
          JSON.stringify(context.messages.at(-1)).includes("visible")
            ? "verified"
            : "missing",
        ),
      (context) =>
        answer(
          JSON.stringify(context.messages.at(-1)).includes("verified")
            ? "collected"
            : "failed",
        ),
    ]);
    const job = await client.spawn({
      role: "outer",
      task: "delegate",
      excludeTools: excluded ? ["write"] : [],
    });
    const result = await client.wait(job.runId);
    assert.equal(result.output, "collected", JSON.stringify(result));
    assert.ok(observed);
    assert.equal(client.list().length, 2);
  });
