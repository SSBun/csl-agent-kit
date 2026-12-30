import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { connect } from "../src/connect.mjs";
const loop = {
  instructions: "work",
  schedule: { trigger: "run", cadence: "rate", missed: "skip", interval: 10 },
  limit: 2,
};
const goal = {
  instructions: "verify",
  taskId: "t",
  objective: { scope: "mission", criteria: ["done"] },
};
function fixture(t, input = goal, overrides = {}) {
  const f = { idle: true, parent: "p", authorized: true };
  if (input.taskId)
    Object.assign(f, {
      focus: "t",
      task: {
        id: "t",
        reviewRequired: true,
        version: 1,
        progressSeq: 0,
        status: "in_progress",
      },
    });
  const calls = [];
  const g = connect({
    file: ":memory:",
    parent: "p",
    read: () => f,
    assess: () => ["met"],
    send: async ({ details: d }, claim) => {
      assert(claim(d));
      calls.push(d);
      return { ...d, outcome: "settled" };
    },
    ...overrides,
  });
  t.after(() => g.store.close());
  const m = g.create(input);
  return { f, g, m, calls };
}
test("single active slot and stale revision", (t) => {
  const { g, m } = fixture(t);
  assert.throws(() => g.create(loop));
  g.control(m, "pause");
  assert.throws(() => g.control(m, "resume"));
  g.control(g.current(), "stop");
  assert.notEqual(g.create(loop).id, m.id);
});
test("concurrent events reserve only one attempt", async (t) => {
  const { g, calls } = fixture(t);
  await Promise.all(Array.from({ length: 20 }, () => g.check()));
  assert.equal(calls.length, 1);
});
test("stale assessment rejected on changed evidence without a version change", async (t) => {
  const { g, f } = fixture(t, goal, {
    assess() {
      f.task.evidence = "new";
      return ["met"];
    },
  });
  f.task.status = "completed";
  await g.check();
  assert.equal(g.current().status, "pending");
});
test("pause during assessment wins", async (t) => {
  const { g, f } = fixture(t, goal, {
    assess() {
      g.control(g.current(), "pause");
      return ["met"];
    },
  });
  f.task.status = "completed";
  await g.check();
  assert.equal(g.current().status, "paused");
});
test("expired while assessing cannot dispatch", async (t) => {
  let now = 0;
  const { g, f, calls } = fixture(
    t,
    { ...goal, deadline: 1 },
    {
      clock: () => now,
      assess() {
        now++;
        return ["missing"];
      },
    },
  );
  f.task.status = "completed";
  await g.check();
  assert.equal(g.current().reason, "deadline");
  assert.equal(calls.length, 0);
});
test("missing registration blocks duplicate work", async (t) => {
  const { g, calls } = fixture(t, loop);
  await g.check();
  await g.check();
  await g.check();
  assert.equal(calls.length, 1);
  assert(g.current().unknown);
  assert.throws(() => g.control(g.current(), "resume"));
});
test("no progress budget", async (t) => {
  const { g, calls } = fixture(t);
  for (let i = 0; i < 6; i++) await g.check();
  assert.equal(calls.length, 3);
  assert.equal(g.current().status, "blocked");
});
test("delayed receipt cannot override stop", async (t) => {
  let release;
  const { g } = fixture(t, loop, {
    send: ({ details: d }, claim) => {
      claim(d);
      return new Promise(
        (r) => (release = () => r({ ...d, outcome: "settled" })),
      );
    },
  });
  const run = g.check();
  await Promise.resolve();
  g.control(g.current(), "stop");
  release();
  await run;
  assert(g.current().stopRequested);
  assert(g.current().unknown);
});
test("new process after a durable write must reconcile, never replay", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "guard-exit-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "db"),
    ledger = join(dir, "ledger");
  const child = spawnSync(process.execPath, [
    "--input-type=module",
    "-e",
    `import {connect} from '${new URL("../src/connect.mjs", import.meta.url)}';import {appendFileSync} from 'node:fs';const g=connect({file:${JSON.stringify(file)},parent:'p',read:()=>({idle:true,authorized:true,parent:'p'}),send:({details},claim)=>{if(!claim(details))throw Error();appendFileSync(${JSON.stringify(ledger)},'X',{flush:true});process.exit(42)}});g.create(${JSON.stringify(loop)});await g.check()`,
  ]);
  assert.equal(child.status, 42, child.stderr.toString());
  const g = connect({
    file,
    parent: "p",
    read: () => ({
      idle: true,
      authorized: true,
      parent: "p",
      confirmation: {
        attempt: g.current().attempt.attempt,
        evidence: readFileSync(ledger, "utf8"),
        effect: "applied",
      },
    }),
    send: assert.fail,
  });
  t.after(() => g.store.close());
  g.restore();
  const m = g.current();
  assert(m.unknown);
  await g.check();
  assert.throws(() => g.control(m, "resume"));
  const stop = g.control(m, "stop");
  assert.throws(() => g.create(goal));
  assert.equal(readFileSync(ledger, "utf8"), "X");
  const proof = { attempt: m.attempt.attempt, evidence: "X" };
  assert.throws(() =>
    g.control(stop, "reconcile", { ...proof, evidence: "unverified" }),
  );
  assert.throws(() =>
    g.control(stop, "reconcile", { ...proof, attempt: "wrong" }),
  );
  assert.equal(g.control(stop, "reconcile", proof).status, "stopped");
});
