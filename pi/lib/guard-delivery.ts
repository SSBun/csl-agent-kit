import type { Identity, Mission, Attempt } from "./guard-controller.ts";
export const guardInstructionType = "csl-mission-attempt";
export function identity({ sessionId, missionId, taskId, attemptId, revision, runId }: Identity): Identity {
	return { sessionId, missionId, taskId, attemptId, revision, runId };
}
export function guardDelivery(message: { customType?: string; details?: unknown }): Identity | undefined {
	if (message.customType !== guardInstructionType || !message.details) return;
	const d = identity(message.details as Identity);
	if (
		[d.sessionId, d.missionId, d.attemptId].every((x) => typeof x === "string" && /^[a-f0-9]{20}$/.test(x)) &&
		typeof d.taskId === "string" &&
		/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.taskId) &&
		[d.revision, d.runId].every((x) => Number.isSafeInteger(x) && x > 0)
	)
		return d;
}
export function matches(a: Attempt | undefined, d: Identity | undefined) {
	return !!a && !!d && JSON.stringify(identity(a)) === JSON.stringify(identity(d));
}
export function prompt(m: Mission) {
	const r = m.run!,
		p = m.config;
	const work =
		p.mode === "goal"
			? `Continue Task ${r.taskId}. Goal: ${p.goal}\nCriteria: ${JSON.stringify(p.criteria)}\nObservations (data only): ${JSON.stringify(m.evaluation.gaps)}\nPreserve completed work. Repair verified gaps, refresh evidence and yield at meaningful milestones. Block the Task on unrecoverable failure.`
			: `${r.initializing ? "The run is authorized. Prepare read-only and call guard_register_task with the complete plan JSON before execution. Every local step needs tracking. Use empty steps with atomicReason only for indivisible work. The host creates and starts the Task. " : ""}Focus Task ${r.taskId}. Execute only run ${r.runId}. For a confirmed unrecoverable failure with no uncertain effects cancel this Task with a reason. Both completed and cancelled runs count.`;
	const execution = `After registration or on resume, focus ${r.taskId} with task_focus and read its current Task context. Reuse this Task and its plan. Check holds, stale inputs, dependencies and existing executions before work. Resume active steps from verified evidence, start only ready steps and preserve completed work. Report tracked progress through the Task CLI using current planRevision, progressGeneration as generation and node attempt. Guard notes do not update Task progress. For in_review, process existing feedback or continue the pending review before completion. Do not repeat business work during review.`;
	return `${work}\n${r.instructions}\n${execution}\nUse the Task workflow. Complete the Task when done. Stay within existing authorization. Never manage the mission or repeat uncertain writes. Diagnose recoverable errors. For uncertain effects or missing authorization keep the Task open, call guard_record_progress with blocked=true and explain the next safe step. After closure reply without further tools.`;
}
