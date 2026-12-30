// Opt-in DeepSeek inference. Only the transport adapter listens on loopback.
import { infer, model } from './deepseek-fixture.mjs';
if (!process.env.DEEPSEEK_API_KEY) throw Error('Live acceptance requires DEEPSEEK_API_KEY');
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { realpathSync, mkdtempSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const cwd = realpathSync(mkdtempSync(join(tmpdir(), "pi-live-delegate-")));
const cli = fileURLToPath(new URL("cli.js", import.meta.resolve("@earendil-works/pi-coding-agent")));
const extension = fileURLToPath(new URL("../pi/extensions/csl-subagent.ts", import.meta.url));
const textCase = process.argv.includes("--extract");
const choose = process.argv.includes("--choose-role");
const reasoning = new Map();
let count = 0;
const token = randomUUID();
const bridge = createServer(async (req, res) => {
  if (req.headers.authorization !== `Bearer ${token}`) { res.writeHead(403); res.end(); return; }
  try {
    let body = "";
    for await (const chunk of req) body += chunk;
    const { messages, tools } = JSON.parse(body);
    for (const msg of messages) {
      msg.content ??= "";
      if (Array.isArray(msg.content)) msg.content = msg.content.map((c) => c.text).join("\n");
      const previous = reasoning.get(msg.tool_calls?.[0]?.id);
      if (previous !== undefined) msg.reasoning_content = previous;
    }
    if (++count > 10) throw Error("Model turn budget exceeded");
    const msg = await infer(messages, tools);
    if (msg.tool_calls?.length) {
      for (const call of msg.tool_calls) {
        call.id ??= randomUUID();
        reasoning.set(call.id, msg.reasoning_content ?? '');
      }
    }
    const calls = msg.tool_calls?.map(({ function: fn, id }, index) => ({
      id: id ?? randomUUID(),
      index,
      type: "function",
      function: { name: fn.name, arguments: fn.arguments },
    }));
    console.log(
      "Inference",
      messages.length,
      calls?.map((c) => [c.function.name, c.function.arguments.slice(0, 220)]) ?? "text",
    );
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    for (const [delta, finish_reason] of [
      [{ role: "assistant", content: msg.content, tool_calls: calls }, null],
      [{}, calls?.length ? "tool_calls" : "stop"],
    ])
      res.write(
        `data: ${JSON.stringify({ id: "deepseek-fixture", object: "chat.completion.chunk", created: 1, model, choices: [{ index: 0, delta, finish_reason }] })}\n\n`,
      );
    res.end("data: [DONE]\n\n");
  } catch (e) {
    console.error(e.message);
    res.writeHead(400);
    res.end();
  }
});
await new Promise((resolve) => bridge.listen(0, "127.0.0.1", resolve));
try {
  const deepseek = {
    baseUrl: `http://127.0.0.1:${bridge.address().port}/v1`,
    api: "openai-completions",
    apiKey: token,
    models: [{ id: model, name: model, reasoning: true, contextWindow: 32768, maxTokens: 1200 }],
  };
  writeFileSync(join(cwd, "models.json"), JSON.stringify({ providers: { deepseek } }));
  writeFileSync(
    join(cwd, "settings.json"),
    JSON.stringify({ retry: { enabled: false }, compaction: { enabled: false } }),
  );
  const number = String(10000 + (parseInt(randomUUID().slice(0, 6), 16) % 90000));
  if (textCase) writeFileSync(join(cwd, "order.txt"), `Order ${number} shipped on Friday.`);
  console.log("Scenario", textCase ? "attachment" : choose ? "choose-role" : "arithmetic");
  const fence = join(cwd, "fixture.ts");
  writeFileSync(
    fence,
    `export default function(pi){
    pi.on('tool_call',e=>{
      if(e.toolName==='read' && e.input.path===${JSON.stringify(join(cwd, "order.txt"))})return;
      if(e.toolName==='csl_subagent_wait')return;
      if(e.toolName==='csl_subagent_spawn' && !e.input.input && !e.input.directories?.length && (e.input.files??[]).every(f=>f==='order.txt'))return;
      return {block:true,reason:'Only unprivileged delegation and collection with the supplied fixture are authorized.'};
    });
  }`,
  );
  const args = [
    cli,
    "-e",
    fence,
    "-ne",
    "-ns",
    "-nc",
    "-np",
    "--no-themes",
    "--provider",
    "deepseek",
    "--model",
    model,
    "--thinking",
    "low",
    "-e",
    extension,
    "--mode",
    "json",
    "--tools",
    textCase ? "read,csl_subagent_spawn,csl_subagent_wait" : "csl_subagent_spawn,csl_subagent_wait",
    "--system-prompt",
    choose
      ? "Choose the best available role for this independent analysis. Delegate once, supply only task and role. Use the exact runId to collect. Report the result."
      : textCase
        ? 'You coordinate text analysis. Delegate once with {"role":"analysis","files":["order.txt"],"excludeTools":["ask_parent","notify_parent"],"task":"Extract the order number and return just the number"}. Collect using the exact runId. Report the analyst response.'
        : 'You coordinate independent arithmetic checks. Delegate once. Valid delegation format: {"role":"analysis","excludeTools":["ask_parent","notify_parent"],"task":"Compute the given sum and return only the number"}. Include the actual numbers in the task. No other fields. Collect with {"runId":"<exact returned runId>"}. Once collected answer only the number.',
    "-p",
    textCase
      ? "Ask one independent analyst to extract the order number from order.txt. Return the number."
      : "Ask one independent analyst to calculate 37 + 48. Report the number the analyst returned.",
  ];
  const child = spawn(process.execPath, args, {
    cwd,
    env: {
      PATH: process.env.PATH,
      HOME: cwd,
      PI_CODING_AGENT_DIR: cwd,
      CSL_AGENT_KIT_HOME: join(cwd, "kit"),
      PI_SKIP_VERSION_CHECK: "1",
      PI_OFFLINE: "1",
      CSL_MEMORY_ENABLED: "0",
    },
    timeout: 120000,
    killSignal: "SIGKILL",
  });
  child.stdin.end();
  let out = "",
    err = "";
  child.stdout.on("data", (b) => (out += b));
  child.stderr.on("data", (b) => (err += b));
  const code = await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", resolve);
  });
  const events = out
    .trim()
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line));
  for (const e of events.filter((e) => e.type === "tool_execution_end" && e.isError))
    console.log("Rejected", e.toolName, e.result.content?.[0]?.text?.slice(0, 160));
  const modelTools = events
    .filter((e) => e.type === "message_end" && e.message.role === "assistant")
    .flatMap((e) => e.message.content.filter((c) => c.type === "toolCall").map((c) => c.name));
  assert.ok(modelTools.every((name) => ["csl_subagent_spawn", "csl_subagent_wait"].includes(name)));
  const results = events.filter((e) => e.type === "tool_execution_end" && e.toolName !== "read");
  assert.deepEqual(
    modelTools,
    results.map((e) => e.toolName),
  );
  const last = events.filter((e) => e.type === "message_end" && e.message.role === "assistant").at(-1)?.message;
  const text = last?.content
    .filter((c) => c.type === "text")
    .map((c) => c.text)
    .join("");
  console.log(
    model,
    results.map((e) => [e.toolName, e.isError, e.result?.details?.status]),
    text?.slice(0, 180),
    last?.errorMessage ?? "",
  );
  assert.equal(code, 0, err.slice(-500));
  const accepted = results.filter((e) => !e.isError);
  if (choose) {
    assert.ok(
      results.slice(0, -2).every((e) => e.toolName === "csl_subagent_spawn" && e.isError && !e.result?.details?.runId),
    );
    console.log("Rejected before execution:", results.length - accepted.length);
  } else assert.equal(results.length, 2);
  const [spawned, waited] = accepted;
  assert.equal(spawned?.toolName, "csl_subagent_spawn");
  assert.equal(waited?.toolName, "csl_subagent_wait");
  const job = spawned.result.details,
    receipt = waited.result.details;
  assert.ok(job.runId);
  assert.equal(job.taskId, undefined);
  assert.equal(receipt.runId, job.runId);
  assert.equal(receipt.status, "completed");
  const expected = textCase ? new RegExp(`\\b${number}\\b`) : /\b85\b/;
  console.log("Receipt", receipt.runId, JSON.stringify(receipt.output));
  assert.match(receipt.output, expected);
  assert.match(text, expected);
  assert.equal(accepted.length, 2);
  assert.equal(last.stopReason, "stop");
  assert.ok(!existsSync(join(cwd, ".csl-agent-kit/tasks")));
  console.log("PASS real Pi delegation, exact receipt and answer");
} finally {
  bridge.closeAllConnections();
  bridge.close();
  rmSync(cwd, { recursive: true, force: true });
}
