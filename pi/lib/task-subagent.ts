import type { ExtensionAPI, ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { connectSubagents } from "./subagent-client.ts";
import type { Request, ConsumerRuns } from "./subagent-runtime.ts";
import { store } from "./task-store.ts";

const authority = Symbol("task-review");
type Binding = NonNullable<Parameters<ConsumerRuns["spawn"]>[4]>;

// Chat reviews retain the initiating Main Agent as the recipient. Programmatic
// reviews return directly to the Task caller. Both use the same snapshot validator.
export function startTaskReview(
  pi: ExtensionAPI,
  ctx: ExtensionToolContext,
  request: Request,
  signal?: AbortSignal,
  chat?: { owner: ConsumerRuns; binding: Binding },
) {
  const input = request.input as { mode?: string; taskId?: string; snapshot?: string };
  if (request.role !== "reviewer" || input?.mode !== "task" || !input.taskId || !input.snapshot)
    throw Error("Expected Task review");
  const { taskId, snapshot } = input;
  const task = store(ctx.cwd, "context", "task", taskId);
  if (
    task.status !== "in_review" ||
    task.review?.snapshot !== snapshot ||
    task.review.status !== "pending" ||
    task.review.feedback ||
    task.hold ||
    task.stale?.length
  )
    throw Error("Inactive review snapshot");
  const review = { type: "review", id: snapshot };
  if (chat)
    return chat.owner.spawn(ctx, pi.getThinkingLevel(), request, signal, {
      ...chat.binding,
      references: [...(chat.binding.references ?? []), review],
    });
  const client = connectSubagents(pi, ctx, {
    authority,
    consumer: "task",
    observeBusiness: true,
    roles: ["reviewer"],
    authorize: (r) => r.role === "reviewer" && (r.input as typeof input)?.snapshot === snapshot,
  });
  return client.spawn(request, { references: [review] }, signal).then((run) => ({
    run,
    wait: (abort?: AbortSignal) => client.wait(run.runId, abort),
    cancel: () => client.cancel(run.runId),
    inspect: () => client.inspect(run.runId),
    acknowledge: () => client.acknowledge(run.runId),
  }));
}
