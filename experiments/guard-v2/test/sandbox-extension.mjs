// Test-only Pi extension. No production discovery or inherited active mission.
import { appendFileSync, readFileSync } from "node:fs";
import { connect } from "../src/connect.mjs";
import { acquireSession } from "../src/session-lock.mjs";
export default function fixture(pi) {
  if (process.env.GUARD_SANDBOX !== process.cwd())
    throw Error("Isolated host required");
  const log = (event, data) =>
    appendFileSync("events", JSON.stringify({ event, data }) + "\n");
  let runtime,
    detach,
    unlock,
    pending,
    automatic = false,
    waiting = false,
    direct = false,
    wake = () => {},
    risk = false;
  const task = () =>
    JSON.parse(
      readFileSync(".csl-agent-kit/tasks/tasks/probe/task.json", "utf8"),
    );
  pi.on("session_start", (_, ctx) => {
    const parent = ctx.sessionManager.getSessionId();
    unlock = acquireSession(`owner-${parent}.db`);
    runtime = connect({
      parent,
      file: "missions.db",
      subscribe(fn) {
        wake = fn;
        return () => {
          wake = () => {};
        };
      },
      read() {
        const x = task();
        return {
          parent,
          authorized: true,
          idle: ctx.isIdle() && !ctx.hasPendingMessages() && !direct,
          waiting,
          focus: "probe",
          task: {
            id: x.id,
            version: x.version,
            progressSeq: 0,
            reviewRequired: x.required,
            status: x.status,
            evidence: x.summary,
          },
        };
      },
      assess: () => ["met"],
      onError: (e) => log("error", String(e)),
      send(msg, claim) {
        return new Promise((resolve) => {
          if (!claim(msg.details)) throw Error("Invalid claim");
          pending = { msg, resolve };
          pi.sendMessage(msg, { triggerTurn: true, deliverAs: "followUp" });
        });
      },
    });
    runtime.restore();
    detach = runtime.start();
    log("ready", parent);
  });
  pi.on("session_shutdown", () => {
    detach?.();
    runtime?.store.close();
    unlock?.();
  });
  pi.on("before_agent_start", (e) => {
    direct = e.messageType === "user";
  });
  pi.on("message_start", ({ message }, ctx) => {
    if (message.customType !== "guard-mission") return;
    if (
      !pending ||
      pending.msg.content !== message.content ||
      automatic ||
      JSON.stringify(pending.msg.details) !== JSON.stringify(message.details)
    ) {
      log("rejected");
      ctx.abort();
      return;
    }
    automatic = true;
    risk = false;
    direct = false;
    log("received", message.details.action);
  });
  const allowed = new Set([
    "task_focus",
    "csl_subagent_spawn",
    "csl_subagent_wait",
    "csl_subagent_list",
  ]);
  pi.on("tool_call", (e) => {
    if (!automatic) return;
    if (e.toolName === "read") {
      const path = e.input.path ?? e.input.file;
      if (path === "proof.txt" || path === process.cwd() + "/proof.txt") return;
    }
    const d = pending?.msg.details;
    if (
      !d ||
      runtime.current().attempt?.attempt !== d.attempt ||
      !allowed.has(e.toolName) ||
      (e.toolName === "task_focus" && e.input.taskId !== "probe") ||
      (e.toolName === "csl_subagent_spawn" &&
        (!["analysis", "reviewer"].includes(e.input.role) ||
          e.input.taskId !== "probe" ||
          e.input.independent))
    ) {
      log("denied", e.toolName);
      return { block: true, reason: "Sandbox scope" };
    }
    if (e.toolName === "csl_subagent_spawn") risk = true;
    log("tool", e.toolName);
  });
  pi.on("tool_execution_end", (e) => {
    if (e.isError) log("failure", e.result?.content);
    else if (e.toolName === "csl_subagent_wait")
      log("results", e.result?.content);
  });
  pi.on("agent_settled", (e) => {
    direct = false;
    if (automatic && pending) {
      const p = pending;
      pending = undefined;
      automatic = false;
      waiting = true;
      p.resolve({
        attempt: p.msg.details.attempt,
        outcome: e.aborted ? (risk ? "unknown" : "aborted-safe") : "settled",
      });
      setTimeout(() => log("settled", runtime.current().status), 100);
    } else setTimeout(() => wake({ type: "agent_settled" }), 40);
  });
  pi.registerCommand("guard", {
    description: "Read-only sandbox mission",
    handler: async (args, ctx) => {
      if (args.trim()) return log("readonly", runtime.current()?.revision);
      const m = runtime.current();
      const text = `Guard ${m?.status ?? "idle"} | Run ${m?.run ?? 0}`;
      ctx.ui.notify(text, "info");
      log("panel", [text, m?.revision]);
    },
  });
  pi.registerTool({
    name: "guard_manage",
    label: "Manage sandbox",
    description: "Direct chat only",
    parameters: {
      type: "object",
      properties: { action: { type: "string" } },
      required: ["action"],
    },
    async execute(_, p) {
      if (!direct || automatic) throw Error("Direct chat only");
      const action = p.action;
      if (action === "history") {
        const rows = runtime.store.history();
        log(
          "history",
          rows.map((x) => x.event),
        );
        return {
          content: [
            { type: "text", text: JSON.stringify(rows.map((x) => x.event)) },
          ],
          details: {},
        };
      }
      const result =
        action === "create"
          ? runtime.create({
              instructions: "SANDBOX_PROBE",
              taskId: "probe",
              objective: { scope: "mission", criteria: ["Evidence"] },
            })
          : action === "current"
            ? runtime.current()
            : runtime.control(runtime.current(), action);
      log("management", [action, result.status, result.revision]);
      return { content: [{ type: "text", text: result.status }], details: {} };
    },
  });
}
