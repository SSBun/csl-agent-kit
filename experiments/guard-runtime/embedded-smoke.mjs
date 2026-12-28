// Run against a Pi installation, without its settings, credentials or user extensions.
import { createServer } from "node:http";
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
const host = process.argv[2];
if (!host) throw new Error("Pass the absolute path to the installed Pi dist/index.js");
const sdk = await import(host);
const root = mkdtempSync(join(tmpdir(), "pi-embedded-"));
process.env.CSL_AGENT_KIT_HOME = root;
writeFileSync(join(root, "input.txt"), "Data for Guard");
const config = {
  name: "Read sample",
  mode: "loop",
  instructions: "Read input.txt once",
  runLimit: 2,
  schedule: { intervalSeconds: 10 },
};
const target = join(root, "guards", "sessions");
const dir = () => join(target, readdirSync(target)[0]);
const state = () => JSON.parse(readFileSync(join(dir(), "runtime.json")));
let command = "create";
let calls = 0;
let n = 0;
const server = createServer(async (req, res) => {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const { messages } = JSON.parse(raw);
  const id = "call_" + ++n;
  let name, args;
  if (messages.at(-1).role !== "tool") {
    if (command) {
      const m = command === "create" ? null : state().active;
      name = "guard_manage";
      args = { action: command, config: JSON.stringify(m ? { missionId: m.missionId, revision: m.revision } : config) };
      command = null;
    } else {
      name = "guard_register_task";
      args = { plan: JSON.stringify({ steps: [], atomicReason: "Read one input file" }) };
    }
  }
  if (messages.at(-1).role === "tool" && messages.at(-2)?.tool_calls?.[0]?.function?.name === "guard_register_task") { name = "read"; args = {path: "input.txt"}; }
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  const emit = (delta, finish_reason = null) =>
    res.write(
      "data: " +
        JSON.stringify({
          id,
          object: "chat.completion.chunk",
          model: "fixture",
          created: 1,
          choices: [{ index: 0, delta, finish_reason }],
        }) +
        "\n\n",
    );
  emit(
    name
      ? {
          role: "assistant",
          tool_calls: [{ index: 0, id, type: "function", function: { name, arguments: JSON.stringify(args) } }],
        }
      : { role: "assistant", content: "Done" },
  );
  emit({}, name ? "tool_calls" : "stop");
  res.end("data: [DONE]\n\n");
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let session;
try {
  const modelRuntime = await sdk.ModelRuntime.create({
    authPath: join(root, "auth.json"),
    modelsPath: null,
    modelsStorePath: join(root, "models"),
    refreshOnCreate: false,
  });
  modelRuntime.registerProvider("fixture", {
    api: "openai-completions",
    baseUrl: `http://127.0.0.1:${server.address().port}/v1`,
    apiKey: "local",
    models: [
      {
        id: "fixture",
        name: "Fixture",
        input: ["text"],
        reasoning: false,
        contextWindow: 32768,
        maxTokens: 4096,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      },
    ],
  });
  const settingsManager = sdk.SettingsManager.inMemory({ retry: { enabled: false }, compaction: { enabled: false } });
  const options = { cwd: root, agentDir: root, settingsManager };
  const resourceLoader = new sdk.DefaultResourceLoader({
    ...options,
    noContextFiles: true,
    noSkills: true,
    noPromptTemplates: true,
    additionalExtensionPaths: [fileURLToPath(new URL("../../pi/extensions/csl-guard.ts", import.meta.url))],
  });
  await resourceLoader.reload();
  if (resourceLoader.getExtensions().errors.length)
    throw new Error(JSON.stringify(resourceLoader.getExtensions().errors));
  const manager = sdk.SessionManager.create(root, join(root, "sessions"));
  ({ session } = await sdk.createAgentSession({
    ...options,
    sessionManager: manager,
    resourceLoader,
    modelRuntime,
    model: modelRuntime.getModel("fixture", "fixture"),
    tools: ["guard_register_task", "read", "guard_manage", "guard_record_progress"],
  }));
  await session.bindExtensions({
    uiContext: { notify: console.log, setStatus() {}, setWidget() {} },
    onError: (error) => console.error(error),
  });
  console.log("Pi", sdk.VERSION, session.getActiveToolNames());
  session.subscribe((e) => {
    if (e.type === "tool_execution_end") console.log(e.toolName, e.toolCallId, e.isError ? e.result.content : "ok");
    if (e.type === "message_end" && e.message.role === "assistant" && e.message.errorMessage)
      console.error(e.message.errorMessage);
  });
  const { store } = await import("../../bin/tasks/store.js");
  session.subscribe((e) => {
    if (e.type !== "tool_execution_end" || e.toolName !== "read" || e.isError) return;
    if (!JSON.stringify(e.result.content).includes("Data for Guard")) throw Error("Expected fixture content");
    // Deterministic executor for the business part. Use the real Task lifecycle.
    const task = state().active.run.taskId;
    const change = (op, data) =>
      store(root, op, "task", task, { expected: store(root, "context", "task", task).version, ...data });
    if (++calls === 1) change("cancel", { reason: "Fixture cancellation" });
    else {
      change("result", { targetId: "delivery", evidence: "Read Data for Guard" });
      change("note", { kind: "summary", text: "Read sample" });
      change("assess", { required: false, reason: "Local read only. No side effects or external data.", files: [] });
      change("complete", {});
    }
  });
  await session.prompt("Create a mission for two reads of input.txt, ten seconds apart.");
  const wait = async (check) => {
    for (let i = 0; i < 180; i++) {
      await sleep(100);
      if (check(state())) return;
    }
    throw Error(JSON.stringify(state()));
  };
  await wait((s) => s.active?.cancelledRuns === 1);
  command = "pause";
  await session.prompt("Pause this mission.");
  await wait((s) => s.active?.status === "paused");
  await session.reload();
  command = "resume";
  await session.prompt("Resume this mission.");
  await wait((s) => s.active === null && s.archived === 1);
  const id = JSON.parse(readFileSync(join(dir(), "history-1.json"))).missionId;
  const m = JSON.parse(readFileSync(join(dir(), id, "mission.json")));
  if (m.completedRuns !== 1 || m.cancelledRuns !== 1 || m.attemptCount !== 2 || calls !== 2 || m.status !== "completed")
    throw Error(JSON.stringify(m));
  console.log("PASS: chat create, cancel, pause, reload, resume, complete, archive");
} finally {
  session?.dispose();
  server.close();
  rmSync(root, { recursive: true, force: true });
}
