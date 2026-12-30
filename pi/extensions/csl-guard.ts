import { registerTaskActions, taskAt, projected } from "../lib/task-actions.ts";
import type { StopRequest } from "../lib/execution-control.ts";
import { mountGuardFooter } from "../lib/guard-footer.ts";
import { guardOverlayOptions, guardPanel, guardSummary } from "../lib/guard-panel.ts";
import { PANEL_READY_EVENT, PANEL_SECTION_EVENT } from "../lib/panel.ts";
import { assessWithSubagent, type GuardRunReader } from "../lib/guard-subagent.ts";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { restoreFocusedTask } from "../lib/task-focus.ts";
import { store } from "../lib/task-store.ts";
import { reserve, guardDelivery } from "../lib/guard-delivery.ts";
import { connect } from "../guard-v2/connect.mjs";
import { acquireSession } from "../guard-v2/session-lock.mjs";

export default function guard(pi) {
  let g,
    stop,
    release,
    context,
    scheduled,
    active,
    direct = false,
    wake = (_event?: { type: string }) => {},
    inspecting = false;
  const publish = (event, data) =>
    pi.events.emit("guard:observation", { event, data });
  const focus = () => restoreFocusedTask(context.sessionManager.getBranch());
  const parent = () => context.sessionManager.getSessionId();
  function finish(owner, outcome) {
    if (scheduled !== owner) return;
    clearTimeout(owner.timeout);
    owner.release();
    scheduled = active = null;
    owner.resolve({ attempt: owner.message.details.attempt, outcome });
  }
  if (process.env.CSL_GUARD_ENABLED === "0") return;
  let reconciling = false,
    abort,
    invalid = false,
    toolContext;
  let footer: ReturnType<typeof mountGuardFooter> | undefined;
  const readers = new Map<string, GuardRunReader>();
  const guardRuns: GuardRunReader = (mission) => [...readers.values()]
    .flatMap(read => read(mission)).sort((a, b) => b.createdAt - a.createdAt);
  let view: ReturnType<typeof guardPanel> | undefined;
  let cancelPanel: (() => void) | undefined;
  function display(mission) {
    if (!footer) return;
    footer.update(mission);
    view?.refresh(mission);
    pi.events.emit(PANEL_SECTION_EVENT, { id: "guards", content: guardSummary(mission) });
  }
  pi.events.on(PANEL_READY_EVENT, () => { if (g && footer) display(g.current()); });
  let evaluation: AbortController | undefined;
  let businessRevision = 0;
  pi.on("agent_start", () => {
    businessRevision++;
  });
  function facts(taskId) {
    const req: any = { session: parent(), taskId };
    pi.events.emit("csl:execution-facts", req);
    return req;
  }
  function cleanup() {
    readers.clear();
    cancelPanel?.();
    cancelPanel = view = undefined;
    if (footer) pi.events.emit(PANEL_SECTION_EVENT, { id: "guards", content: undefined });
    footer?.dispose();
    footer = undefined;
    abort?.abort();
    reconciling = false;
    invalid = false;
    toolContext = undefined;
    stop?.();
    if (scheduled) finish(scheduled, "unknown");
    g?.store.close();
    release?.();
    g = release = stop = undefined;
    direct = false;
    inspecting = false;
    wake = () => {};
  }
  pi.on("session_shutdown", cleanup);
  pi.on("session_start", (_, ctx) => {
    cleanup();
    context = ctx;
    const file = ctx.sessionManager.getSessionFile();
    if (!file) return;
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(parent())) return;
    const root = join(dirname(file), "guard-v2", parent());
    mkdirSync(root, { recursive: true, mode: 0o700 });
    release = acquireSession(join(root, "lease.db"));
    const signal = (abort = new AbortController()).signal;
    const observeRuns = (role: string, read: GuardRunReader) => {
      if (signal.aborted) return;
      readers.set(role, read);
      view?.refreshRuns();
    };
    g = connect({
      file: join(root, "journal.db"),
      parent: parent(),
      subscribe(fn) {
        wake = fn;
        return () => {
          wake = () => {};
        };
      },
      read({ taskId, mission, run }) {
        const id = taskId ?? `mission-${mission}-${run}`;
        const record = taskAt(ctx.cwd, id);
        const task = projected(record, parent(), mission);
        const state = facts(id),
          needs = (state.attention?.needsAttention ?? []).filter(
            (r) =>
              r.reason !== "review_feedback" ||
              !record?.reports?.some((report) => report.runId === r.runId),
          );
        const missionEvidence = [];
        if (!taskId && g.current()?.config.objective?.scope === "mission")
          for (let i = 1; i <= run; i++) {
            const t = projected(
              taskAt(ctx.cwd, `mission-${mission}-${i}`),
              parent(),
              mission,
            );
            if (t?.origin === `${mission}/${i}` && t.status === "completed")
              missionEvidence.push(t.evidence);
          }
        const needsOwner = needs.some((item) => {
          const row = state.runs?.find((r) => r.runId === item.runId);
          if (row && ["pending", "sending", "waiting"].includes(row.delivery))
            return false;
          return (
            row?.delivery === "failed" ||
            row?.delivery === "unclaimed" ||
            [
              "failed",
              "timed_out",
              "interrupted",
              "cancelled",
              "limit_reached",
              "reconcile_result",
              "delivery_problem",
              "review_feedback",
              "candidate",
            ].includes(item.reason)
          );
        });
        return {
          parent: parent(),
          needsOwner:
            needsOwner ||
            !state.attention ||
            !state.runs ||
            state.attention.persistence === "failed",
          task,
          missionEvidence,
          businessRevision,
          active: state.runs?.some((r) => !r.finishedAt),
          waiting: needs.some((r) => r.reason === "reply"),
          pendingResults:
            !state.attention ||
            !state.runs ||
            !!state.attention.applicationPending ||
            needs.some(
              (r) =>
                ![
                  "running",
                  "preparing",
                  "queued",
                  "cancelling",
                  "reply",
                ].includes(r.reason),
            ),
          interrupted: signal.aborted || invalid,
          idle:
            reconciling ||
            (!direct &&
              ctx.isIdle() &&
              !ctx.hasPendingMessages()),
          focus: focus(),
        };
      },
      async assess({ criteria, evidence }) {
        if (!evidence || (Array.isArray(evidence) && !evidence.length))
          return criteria.map(() => "missing");
        const owner = (evaluation = new AbortController());
        const cancel = AbortSignal.any([
          signal,
          owner.signal,
          AbortSignal.timeout(90000),
        ]);
        try {
          if (!Array.isArray(evidence)) {
            const mission = g.current(),
              task = taskAt(ctx.cwd, evidence.task);
            const input: import("../lib/subagent-assessment.ts").AssessmentInput =
              {
                schemaVersion: 1,
                missionId: mission.id,
                taskId: task.id,
                taskVersion: task.version,
                progressSeq: projected(task, parent(), mission.id).progressSeq,
                evaluationId: randomUUID(),
                phase: task.status === "completed" ? "final" : "milestone",
                goal: mission.config.instructions,
                criteria,
                nextGap: 1,
                open: [],
              };
            const {
              runId,
              value: { report },
            } = await assessWithSubagent(
              pi,
              toolContext ?? ctx,
              mission.id,
              {
                input,
                files: (task.review?.files ?? [])
                  .map((f) => f.file)
                  .slice(0, 8),
              },
              cancel,
              observeRuns,
            );
            publish("evaluation", [task.id, runId, report.verdict]);
            return report.criteria.map((x) =>
              x.status === "passed"
                ? "met"
                : ["blocked", "unverified"].includes(x.status)
                  ? "blocked"
                  : "missing",
            );
          }
          return (
            await assessWithSubagent(
              pi,
              toolContext ?? ctx,
              g.current().id,
              { criteria, evidence },
              cancel,
              observeRuns,
            )
          ).value;
        } catch (e) {
          publish("evaluation-failure", String(e));
          throw e;
        } finally {
          if (evaluation === owner) evaluation = undefined;
        }
      },
      send(message, claim) {
        return new Promise((resolve) => {
          if (!claim(message.details))
            return resolve({
              attempt: message.details.attempt,
              outcome: "not-started",
            });
          message.content += `\nAssigned Task ${message.details.task}. Use task_action for Task CLI operations. ${message.details.action === "dispatch" ? "Register this run via register, target delivery, then task_focus." : message.details.action === "repair" ? "Reopen for goal repair, then verify again." : "Inspect context before continuing."} Check retained runs before retrying. Criteria: ${JSON.stringify(g.current().config.objective?.criteria ?? [])}`;
          scheduled = {
            message,
            resolve,
            release: reserve(message.details),
          };
          const owner = scheduled;
          owner.timeout = setTimeout(() => finish(owner, "unknown"), 30000);
          try {
            pi.sendMessage(message, {
              triggerTurn: true,
              deliverAs: "followUp",
            });
          } catch {
            finish(owner, "unknown");
          }
        });
      },
      onChange: (mission) => {
        if (!signal.aborted) display(mission);
      },
      onError: (e) => publish("error", String(e)),
    });
    g.restore();
    if (ctx.hasUI && ctx.mode === "tui") {
      footer = mountGuardFooter(ctx, () => {
        if (!signal.aborted) void showGuard("", ctx).catch((e) => ctx.ui.notify(String(e), "error"));
      });
      display(g.current());
    }
    stop = g.start();
    publish("ready", parent());
  });
  pi.on("before_agent_start", (e, ctx) => {
    invalid = false;
    direct = e.messageType === "user";
    if (
      e.messageType === "custom" &&
      e.message.customType === "guard-mission" &&
      !guardDelivery(e.message)
    )
      ctx.abort();
  });
  pi.on("message_start", ({ message }, ctx) => {
    if (message.customType !== "guard-mission") return;
    const d = guardDelivery(message);
    if (
      !scheduled ||
      active ||
      !d ||
      d.sessionId !== parent() ||
      (focus() !== d.taskId && message.details.action !== "dispatch") ||
      (message.details.version !== undefined &&
        taskAt(context.cwd, d.taskId)?.version !== message.details.version) ||
      message.content !== scheduled.message.content ||
      g.current().attempt?.attempt !== d.attemptId
    ) {
      invalid = true;
      publish("rejected", "identity");
      ctx.abort();
      return;
    }
    clearTimeout(scheduled.timeout);
    active = scheduled;
    direct = false;
    publish("received", d);
  });
  registerTaskActions(pi, () => {
    if (!active) throw Error("No matching assignment");
    return {
      identity: active.message.details,
      ...{
        instructions: g.current().config.instructions,
        objective: g.current().config.objective,
      },
    };
  });
  pi.on("tool_execution_start", (e) => {
    if (active) publish("tool", e.toolName);
  });
  pi.on("tool_execution_end", (e) => {
    if (!active) return;
    if (e.isError) return publish("failure", e.result?.content);
    if (e.toolName === "task_action") publish("task", e.result.details);
    if (e.toolName === "csl_subagent_spawn") {
      const run = JSON.parse(e.result.content[0].text);
      const d = active.message.details;
      if (run.taskId !== d.task || run.executionId !== d.attempt) return;
      active.hasChildren = true;
      publish("child", [run.taskId, run.executionId]);
    }
    if (e.toolName === "csl_subagent_wait")
      publish("results", e.result.content);
  });
  pi.on("message_end", ({ message }) => {
    if (
      active &&
      message.role === "assistant" &&
      message.stopReason === "error"
    )
      active.failed = true;
  });
  pi.on("agent_settled", async (e, ctx) => {
    direct = false;
    if (!active) {
      setTimeout(() => wake({ type: "agent_settled" }), 60);
      return;
    }
    const owner = active,
      d = owner.message.details;
    let outcome = owner.failed ? "unknown" : "settled";
    if (e.aborted) {
      const req: StopRequest = { session: parent(), attemptId: d.attempt };
      pi.events.emit("csl:interrupt-execution", req);
      const stopped = await req.result;
      outcome =
        owner.failed || owner.hasChildren || !stopped?.stopped
          ? "unknown"
          : "aborted-safe";
    }
    if (scheduled !== owner) return;
    finish(owner, outcome);
    setTimeout(() => {
      if (g) {
        publish("settled", g.current()?.status);
        wake({ type: "agent_settled" });
      }
    }, 100);
  });
  const showGuard = async (args, ctx) => {
    if (!g || inspecting) return;
    const owner = g;
    const m = owner.current();
    if (args.trim()) {
      publish("readonly", m?.revision);
      return;
    }
    publish("panel", [`Guard Activity | ${m?.status ?? "idle"} | Run ${m?.run ?? 0}`, m?.revision]);
    inspecting = true;
    try {
      await ctx.ui.custom(
        (tui, theme, _keys, done) => {
          cancelPanel = () => done();
          return (view = guardPanel(tui, theme, cancelPanel, owner, guardRuns));
        },
        { overlay: true, overlayOptions: guardOverlayOptions },
      );
    } finally {
      if (g === owner) {
        cancelPanel = view = undefined;
        inspecting = false;
      }
    }
  };
  pi.registerCommand("guard", {
    description: "Inspect mission",
    handler: showGuard,
  });
  pi.registerTool({
    name: "guard_manage",
    label: "Guard",
    description:
      "Direct chat only. Manage Goal, Loop and Hybrid missions. Inspect current revision before changes.",
    parameters: {
      type: "object",
      properties: { action: { type: "string" }, config: { type: "string" } },
      required: ["action"],
    },
    async execute(_, p, _signal, _update, tools) {
      if (!direct || scheduled || !g) throw Error("Direct chat required");
      toolContext = tools;
      const cfg = JSON.parse(p.config ?? "{}"),
        m = g.current();
      let result;
      if (p.action === "create") {
        // Ignore file grants from older callers.
        delete cfg.files;
        delete cfg.writeFiles;
        if (
          cfg.schedule?.trigger !== "run" &&
          (!cfg.taskId ||
            cfg.taskId !== focus() ||
            !store(context.cwd, "context", "task", cfg.taskId).required)
        )
          throw Error("Focus a reviewed Task");
        if (
          !cfg ||
          typeof cfg !== "object" ||
          Object.keys(cfg).some(
            (k) =>
              ![
                "instructions",
                "taskId",
                "schedule",
                "objective",
                "budget",
                "limit",
                "deadline",
              ].includes(k),
          )
        )
          throw Error("Invalid mission fields");
        result = g.create(cfg);
      } else if (p.action === "history") {
        result = g.store.history(cfg.before);
        publish(
          "history",
          result.map((r) => r.event),
        );
      } else if (["current", "inspect"].includes(p.action)) result = m;
      else if (p.action === "reconcile") {
        if (
          !m?.unknown ||
          m.id !== cfg.id ||
          m.revision !== cfg.revision
        )
          throw Error("Unconfirmed effect");
        reconciling = true;
        try {
          result = g.control(cfg, "reconcile", cfg.patch);
        } finally {
          reconciling = false;
        }
      } else
        result = g.control(
          { id: cfg.id, revision: cfg.revision },
          p.action,
          cfg.patch,
        );
      if (["pause", "stop"].includes(p.action)) evaluation?.abort();
      if (!Array.isArray(result))
        publish("management", [
          p.action,
          result?.status,
          result?.revision,
          result?.id,
          result?.config?.budget,
        ]);
      return {
        content: [{ type: "text", text: JSON.stringify(result ?? null) }],
        details: {},
      };
    },
  });
}
