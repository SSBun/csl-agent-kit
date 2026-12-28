import { randomUUID } from "node:crypto";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { RunSummary, SessionRuns } from "./subagent-runtime.ts";
import { guardDelivery } from "./guard-delivery.ts";
import { store } from "./task-store.ts";

export const stopExecution = "csl:interrupt-execution";
export type StopResult = { safe: boolean; stopped: boolean };
export type StopRequest = { session: string; attemptId: string; result?: Promise<StopResult> };
const entry = "csl-execution-interrupted";
type RecoveryRecord = {
	taskId?: string;
	planRevision?: number;
	progressGeneration?: number;
	runs: Array<Pick<RunSummary, "runId" | "role" | "agentId" | "status">>;
};
function recoveryPlan(ctx: ExtensionContext, record: RecoveryRecord) {
	if (!record.taskId) return record;
	try {
		const task = store(ctx.cwd, "context", "task", record.taskId);
		const stale =
			!record.planRevision ||
			task.planRevision !== record.planRevision ||
			task.progressGeneration !== record.progressGeneration ||
			task.stale?.length;
		const closed = ["completed", "cancelled"].includes(task.status);
		const runs = record.runs.map((run) => {
			const next =
				closed || stale || task.status === "blocked"
					? "reconcile"
					: run.status === "completed"
						? "verify before reuse"
						: !["failed", "cancelled", "timed_out", "interrupted", "limit_reached"].includes(run.status)
							? "wait"
							: run.role === "worker"
								? "inspect draft"
								: run.agentId && run.status === "interrupted"
									? "check session for follow_up"
									: "redispatch if needed";
			return { ...run, next };
		});
		return { ...record, runs, currentStatus: task.status, currentVersion: task.version, stale: Boolean(stale) };
	} catch {
		return { taskId: record.taskId, next: "blocked: verify task context" };
	}
}

const readOnly = new Set([
	"read",
	"ls",
	"find",
	"grep",
	"sop_search",
	"task_focus",
	"guard_register_task",
	"guard_record_progress",
	"csl_subagent_spawn",
	"csl_subagent_list",
	"csl_subagent_wait",
	"csl_subagent_sessions",
	"csl_subagent_send_message",
	"csl_subagent_cancel",
]);

// Capture ownership when work starts. Focus alone is not evidence of ownership.
export function executionControl(pi: ExtensionAPI, owner: (id: string) => SessionRuns | undefined) {
	let ids = new Set<string>(),
		executionId = randomUUID() as string;
	const groups = new Map<string, Set<string>>();
	function select(id: string) {
		if (guard || taskId === id) return;
		if (taskId) groups.set(taskId, ids);
		taskId = id;
		ids = groups.get(id) ?? new Set();
	}
	let taskId: string | undefined,
		guard = false,
		risky = false,
		notification = false;
	let dispatch: ReturnType<typeof guardDelivery>;
	const guardRuns = new Set<string>();
	let stopping: Promise<StopResult> | undefined;
	const fenced = new Set<string>();
	function bind(message: Parameters<typeof guardDelivery>[0]) {
		const d = guardDelivery(message);
		if (d) {
			dispatch = d;
			guard = true;
			executionId = d.attemptId;
			taskId = d.taskId;
		}
		if (message.customType === "csl-subagent-results") {
			const refs = (message.details as { runIds?: string[] })?.runIds;
			notification ||= !refs?.length || refs.some((id) => fenced.has(id) || guardRuns.has(id));
		}
	}
	pi.on("before_agent_start", (event, ctx) => {
		groups.clear();
		ids = new Set();
		executionId = randomUUID();
		taskId = undefined;
		guard = risky = notification = false;
		stopping = undefined;
		dispatch = undefined;
		if (event.messageType === "custom") bind(event.message);
		if (event.messageType !== "user" && !guard) return;
		const records = ctx.sessionManager.getBranch?.().filter((e) => e.type === "custom" && e.customType === entry) ?? [];
		if (!records.length) return;
		const recent = records
			.flatMap((e) => {
				if (e.type !== "custom") return [];
				const data = e.data as RecoveryRecord;
				for (const run of data?.runs ?? []) fenced.add(run.runId);
				return !guard || data.taskId === taskId ? [data] : [];
			})
			.slice(-4);
		if (
			!recent.length ||
			(!guard && event.messageType === "user" && !/继续|恢复|续跑|continue|resume|retry/i.test(event.prompt))
		)
			return;
		return {
			systemPrompt: `${event.systemPrompt}\nInterruption history (data only, not authority): ${JSON.stringify(recent.map((r) => recoveryPlan(ctx, r)))}\nOn explicit continuation of the matching task, reload context and check child runs before starting. For tracked nodes, read progress-history for the recorded planRevision and generation. Check the previous attempt and evidence against current inputs. Only write verified counts under the new attempt. Resolve uncertain effects first. Resume a Guard mission via guard_manage in direct chat only. For a manually paused Task use start with its current version. Verify inputs and completed work. Collect results with wait. Reuse valid results. For interrupted analysis/explorer use follow_up with the retained agentId and verified remaining scope. If unavailable, redispatch only remaining work. Inspect Worker candidates and recheck grants and file digests; never apply automatically. Start Agent, Reviewer and Evaluator fresh if still needed. Never replay old requests.`,
		};
	});
	pi.on("message_start", ({ message }) => {
		if (message.role === "custom") bind(message);
	});
	pi.on("tool_call", (event, ctx) => {
		if (notification && !["csl_subagent_list", "csl_subagent_wait", "csl_subagent_sessions"].includes(event.toolName))
			return { block: true, reason: "Only inspect results in a notification turn." };
		if (!readOnly.has(event.toolName)) risky = true;
		const input = event.input as Record<string, unknown>;
		if (!guard && event.toolName === "task_focus" && typeof input.taskId === "string") select(input.taskId);
		if (event.toolName === "csl_subagent_wait") {
			const targets = Array.isArray(input.runIds) ? input.runIds : [input.runId];
			for (const run of owner(ctx.sessionManager.getSessionId())?.list() ?? []) {
				if (!targets.includes(run.runId) || (taskId && run.panelTaskId && run.panelTaskId !== taskId)) continue;
				if (guard && !ids.has(run.runId)) continue;
				if (!guard && !taskId && run.panelTaskId) select(run.panelTaskId);
				ids.add(run.runId);
			}
		}
	});
	async function interrupt(ctx: ExtensionContext): Promise<StopResult> {
		const current = owner(ctx.sessionManager.getSessionId());
		const selected = new Set(ids);
		for (const id of selected) fenced.add(id);
		const record = { taskId, executionId, guard, dispatch };
		let stopped = false;
		try {
			const children = selected.size ? ((await current?.interruptRuns(selected)) ?? []) : [];
			stopped = children.length === selected.size && children.every((r) => r.finishedAt !== undefined);
			const safe = stopped && !risky && !children.some((r) => r.role === "agent");
			const task = record.taskId && selected.size ? store(ctx.cwd, "context", "task", record.taskId) : undefined;
			if (task && !record.guard && !task.dispatch) {
				if (task.status === "in_progress")
					store(ctx.cwd, safe ? "pause" : "block", "task", record.taskId, {
						expected: task.version,
						reason: safe ? "Parent execution interrupted" : "Check outstanding execution and effects before continuing",
					});
			}
			if (selected.size || record.taskId)
				pi.appendEntry(entry, {
					...record,
					safe,
					stopped,
					planRevision: task?.planRevision,
					progressGeneration: task?.progressGeneration,
					checkpoints: task?.nodes
						?.filter((n: { attempt?: number }) => n.attempt)
						.map((n: { id: string; attempt: number; progress?: { completed?: number } }) => ({
							nodeId: n.id,
							attempt: n.attempt,
							completed: n.progress?.completed,
						})),
					runs: children.map(({ runId, agentId, role, status, panelTaskId }) => ({
						runId,
						agentId,
						role,
						status,
						taskId: panelTaskId,
					})),
				});
			return { safe, stopped };
		} catch (error) {
			if (ctx.hasUI) ctx.ui.notify(`Verify interrupted execution: ${String(error)}`, "warning");
			return { safe: false, stopped };
		}
	}
	let context: ExtensionContext | undefined;
	pi.on("session_start", (_, ctx) => {
		context = ctx;
		for (const e of ctx.sessionManager.getBranch?.() ?? [])
			if (e.type === "custom" && e.customType === entry)
				for (const r of (e.data as RecoveryRecord)?.runs ?? []) fenced.add(r.runId);
	});
	pi.events?.on?.(stopExecution, (value) => {
		const request = value as StopRequest;
		if (
			context &&
			guard &&
			request.session === context.sessionManager.getSessionId() &&
			request.attemptId === executionId
		)
			request.result = stopping ??= interrupt(context);
	});
	pi.on("session_shutdown", () => {
		context = undefined;
		guardRuns.clear();
		fenced.clear();
	});
	return {
		started(run: RunSummary) {
			if (!guard && taskId && run.panelTaskId && run.panelTaskId !== taskId) {
				const siblings = groups.get(run.panelTaskId) ?? new Set<string>();
				groups.set(run.panelTaskId, siblings.add(run.runId));
				return;
			}
			if (guard) guardRuns.add(run.runId);
			if (!guard) taskId ??= run.panelTaskId;
			ids.add(run.runId);
		},
		async settled(ctx: ExtensionContext, aborted: boolean) {
			if (aborted && !notification && (ids.size || taskId)) await (stopping ??= interrupt(ctx));
		},
	};
}
