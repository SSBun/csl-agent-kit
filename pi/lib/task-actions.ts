import { store } from "./task-store.ts";
import { resolve } from "node:path";

export function taskAt(cwd, id) {
  try {
    return store(cwd, "context", "task", id);
  } catch (error) {
    if (
      error.message ===
      `Missing file: ${resolve(cwd, ".csl-agent-kit/tasks/tasks", id, "task.json")}`
    )
      return;
    throw error;
  }
}
export function projected(task, parent, mission) {
  if (!task) return;
  const origin = task.dispatch;
  return {
    id: task.id,
    version: task.version,
    status: task.status,
    reviewRequired: task.required,
    origin:
      origin?.sessionId === parent && origin.missionId === mission
        ? `${mission}/${origin.runId}`
        : undefined,
    stale: task.stale,
    held: task.nodes?.some((n) => ["blocked", "paused"].includes(n.status)),
    ready: !!task.ready?.length,
    progressSeq: Math.max(
      0,
      ...(task.nodes ?? []).map((n) => n.progress?.seq ?? 0),
    ),
    evidence: {
      task: task.id,
      results: task.results,
      verification: task.verification,
      review: task.review?.status,
    },
  };
}
// Only the Main Agent can invoke Task mutations. Inputs cannot select another owner.
export function registerTaskActions(pi, access) {
  pi.registerTool({
    name: "task_action",
    label: "Task action",
    description:
      "Use the Task workflow on the current automatic assignment. Pass operation and JSON input as in the Task CLI. Use register with steps/graph and atomicReason for an empty plan. Use context before changes. For repair use reopen with expected. Focus the registered task.",
    parameters: {
      type: "object",
      properties: { operation: { type: "string" }, input: { type: "string" } },
      required: ["operation"],
    },
    async execute(_, p, _signal, _update, ctx) {
      const { identity: d, instructions, objective } = access(p);
      const data = JSON.parse(p.input ?? "{}");
      const id = d.task;
      const db = (op, body?) => store(ctx.cwd, op, "task", id, body);
      let task = taskAt(ctx.cwd, id);
      if (p.operation === "register" && d.action === "dispatch" && !task) {
        task = db("create", {
          title: data.title ?? `Run ${d.run}`,
          scope: instructions,
          dispatch: { sessionId: d.parent, missionId: d.mission, runId: d.run },
          targets: [{ id: "delivery", description: instructions }],
          ...(objective || data.required ? { required: true } : {}),
          ...(data.graph ? { graph: data.graph } : { steps: data.steps }),
          ...(data.atomicReason ? { atomicReason: data.atomicReason } : {}),
        });
        db("start", { expected: task.version });
      } else if (
        p.operation === "reopen" &&
        d.action === "repair" &&
        task?.version === d.version
      ) {
        db("reopen", {
          expected: d.version,
          goalRepair: true,
          reason: "Independent assessment identified missing evidence",
        });
      } else if (
        !task ||
        ![
          "context",
          "start",
          "node",
          "note",
          "describe",
          "progress",
          "result",
          "require-review",
          "assess",
          "report",
          "complete",
          "block",
          "pause",
          "cancel",
          "revise",
        ].includes(p.operation)
      )
        throw Error("Invalid task operation");
      else if (p.operation !== "context") {
        if (
          p.operation === "revise" &&
          (data.targets || data.scope || data.alignmentTarget)
        )
          throw Error("Preserve commitments");
        db(p.operation, data);
      }
      const current = db("context");
      return {
        content: [{ type: "text", text: JSON.stringify(current) }],
        details: { id, version: current.version, status: current.status },
      };
    },
  });
}
