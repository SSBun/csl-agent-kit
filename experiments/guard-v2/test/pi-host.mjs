import assert from "node:assert/strict";
import { createServer } from "node:http";
import {
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import { store } from "../../../bin/tasks/store.js";
import { attachPi } from "../src/pi-session.mjs";

// A private model endpoint that requests exactly one allowed business tool per turn.
export async function scenario(
  t,
  { config, firstIncomplete = false, abortAt, live },
) {
  const cwd = mkdtempSync(join(tmpdir(), "composition-"));
  process.env.PI_CODING_AGENT_DIR = cwd;
  process.env.CSL_AGENT_KIT_HOME = join(cwd, "kit");
  const sdk = await import(process.env.PI_SDK);
  let session,
    guard,
    stop,
    delivery,
    claimed = false,
    used = false,
    armed = false;
  const errors = [],
    calls = [],
    checks = [],
    signals = [];
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const messages = JSON.parse(body).messages,
      tool = messages.at(-1).role !== "tool";
    if (armed && abortAt === (tool ? "before" : "after")) {
      armed = false;
      setImmediate(() => session.abort().catch((e) => errors.push(e)));
      return;
    }
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    function chunk(delta, finish_reason = null) {
      res.write(
        "data: " +
          JSON.stringify({
            id: "s",
            object: "chat.completion.chunk",
            created: 1,
            model: "local",
            choices: [{ index: 0, delta, finish_reason }],
          }) +
          "\n\n",
      );
    }
    if (tool)
      chunk({
        role: "assistant",
        tool_calls: [
          {
            index: 0,
            id: `op${calls.length}`,
            type: "function",
            function: { name: "work", arguments: "{}" },
          },
        ],
      });
    else chunk({ role: "assistant", content: "Recorded" });
    chunk({}, tool ? "tool_calls" : "stop");
    res.end("data: [DONE]\n\n");
  });
  t.after(async () => {
    stop?.();
    await session?.dispose();
    guard?.store.close();
    server.closeAllConnections();
    server.close();
    rmSync(cwd, { recursive: true, force: true });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const modelRuntime = await sdk.ModelRuntime.create({
    authPath: join(cwd, "auth"),
    modelsPath: null,
    modelsStorePath: join(cwd, "models"),
    refreshOnCreate: false,
  });
  modelRuntime.registerProvider("local", {
    api: "openai-completions",
    apiKey: "fixture",
    baseUrl: `http://127.0.0.1:${server.address().port}/v1`,
    models: [
      {
        id: "local",
        name: "local",
        input: ["text"],
        reasoning: false,
        contextWindow: 32000,
        maxTokens: 300,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      },
    ],
  });
  const opts = {
    cwd,
    agentDir: cwd,
    settingsManager: sdk.SettingsManager.inMemory({
      retry: { enabled: false },
      compaction: { enabled: false },
    }),
  };
  const resourceLoader = new sdk.DefaultResourceLoader({
    ...opts,
    noExtensions: true,
    noContextFiles: true,
    noSkills: true,
    noPromptTemplates: true,
  });
  await resourceLoader.reload();
  const sessionManager = sdk.SessionManager.create(cwd, join(cwd, "sessions")),
    parent = sessionManager.getSessionId();
  const db = (action, id, input) => store(cwd, action, "task", id, input);
  store(cwd, "init");
  const idFor = (mission, run) => config.taskId ?? `batch-${mission}-${run}`;
  const required = !!config.objective;
  function create(id) {
    const x = db("create", id, {
      title: id,
      ...(required ? { required: true } : {}),
      steps: [],
      atomicReason: "One local operation",
      targets: [{ id: "output", description: "Local evidence" }],
    });
    return db("start", id, { expected: x.version });
  }
  if (config.taskId) create(config.taskId);
  const file = (id) => join(cwd, `${id}.txt`);
  function business() {
    const d = delivery.details,
      id = idFor(d.mission, d.run);
    assert(claimed && !used);
    assert.equal(guard.current().attempt.attempt, d.attempt);
    used = true;
    let x = d.action === "dispatch" ? create(id) : db("context", id);
    if (d.action !== "dispatch") assert.equal(x.version, d.version);
    const change = (op, params = {}) =>
      (x = db(op, id, { expected: x.version, ...params }));
    calls.push({ action: d.action, id, run: d.run, time: Date.now() });
    if (d.action === "repair") {
      assert(
        delivery.content.includes(`Missing: ${config.objective.criteria[0]}`),
      );
      change("reopen", { goalRepair: true, reason: "Missing evidence" });
    }
    if (firstIncomplete && calls.length === 1) {
      change("note", { kind: "summary", text: "Checkpoint" });
      return;
    }
    const value = live
      ? live[d.action]
      : d.action === "repair" || firstIncomplete
        ? "verified"
        : "initial";
    writeFileSync(file(id), value);
    change("result", { targetId: "output", evidence: value });
    change("note", { kind: "summary", text: value });
    change("assess", {
      required,
      files: [`${id}.txt`],
      reason: "Offline test",
    });
    change(
      "complete",
      required
        ? {
            unavailable:
              "Isolated fixture without reviewer. Local output inspected.",
          }
        : {},
    );
  }
  const work = {
    name: "work",
    label: "Fixture",
    description: "Complete the current local task",
    parameters: { type: "object", properties: {} },
    execute: async () => {
      try {
        business();
      } catch (e) {
        errors.push(e);
        throw e;
      }
      return { content: [{ type: "text", text: "Saved" }], details: {} };
    },
  };
  async function open(sessionManager) {
    assert.equal(sessionManager.getSessionId(), parent);
    ({ session } = await sdk.createAgentSession({
      ...opts,
      resourceLoader,
      sessionManager,
      modelRuntime,
      model: modelRuntime.getModel("local", "local"),
      tools: ["work"],
      customTools: [work],
    }));
    await session.bindExtensions({ onError: (e) => errors.push(e) });
    assert.deepEqual(session.getActiveToolNames(), ["work"]);
    const unsubscribe = session.subscribe((e) => signals.push(e.type));
    t.after(unsubscribe);
  }
  await open(sessionManager);
  const host = {
    file: join(cwd, "missions"),
    parent,
    onError: (e) => errors.push(e),
    read({ mission, run }) {
      const id = idFor(mission, run),
        rows = db("list"),
        x = rows.some((r) => r.id === id) ? db("context", id) : null;
      const task = x && {
        id,
        version: x.version,
        status: x.status,
        progressSeq: 0,
        reviewRequired: x.required,
        origin: `${mission}/${run}`,
        stale: x.stale,
        evidence: existsSync(file(id)) ? readFileSync(file(id), "utf8") : "",
      };
      return {
        parent,
        authorized: true,
        idle: !session.isStreaming,
        task,
        focus: id,
        missionEvidence: rows.filter((r) => r.status === "completed").length,
      };
    },
    assess: ({ criteria, evidence }) => {
      checks.push(evidence);
      if (live) return live.assess({ criteria, evidence });
      return criteria.map((c) =>
        (c === "two results" ? evidence >= 2 : evidence === c)
          ? "met"
          : "missing",
      );
    },
    begin(msg) {
      delivery = msg;
      claimed = true;
      used = false;
      armed = !!abortAt;
    },
    receipt(details) {
      const outcome = abortAt
        ? used
          ? "unknown"
          : "aborted-safe"
        : used
          ? "settled"
          : "unknown";
      claimed = false;
      return { attempt: details.attempt, outcome };
    },
  };
  guard = attachPi(session, host);
  if (config.deadline) config.deadline = Date.now() + config.deadline;
  guard.create(config);
  stop = guard.start();
  for (let i = 0; i < (live ? 6000 : 600); i++) {
    if (errors.length) throw errors[0];
    const m = guard.current();
    if (!["pending", "running"].includes(m.status)) {
      assert(signals.includes("agent_end"));
      assert.equal(
        signals.filter((x) => x === "tool_execution_end").length,
        calls.length,
      );
      const rows = db("list");
      console.log(
        sdk.VERSION,
        m.status,
        m.reason,
        calls.map((x) => x.action).join(","),
        "tasks",
        rows.length,
      );
      if (abortAt === "after") {
        stop();
        guard.store.close();
        await session.dispose();
        await open(sdk.SessionManager.open(sessionManager.getSessionFile()));
        guard = attachPi(session, host);
        guard.restore();
        stop = guard.start();
        await guard.check();
        assert.deepEqual(guard.current(), m);
        assert.throws(() => guard.control(m, "resume"));
        assert.equal(calls.length, 1);
        console.log("Reopened original parent; replay denied");
      }
      return { m, rows, calls, checks };
    }
    await sleep(20);
  }
  throw Error(JSON.stringify(guard.current()));
}
export const timing = {
  trigger: "run",
  interval: 80,
  cadence: "delay",
  missed: "skip",
};
export const objective = { scope: "mission", criteria: ["verified"] };
