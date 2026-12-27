import { store, verifyReview } from "./task-store.ts";
import { reconcile } from "./guard-controller.ts";
import type { Guard } from "./embedded-guard.ts";
import { createRequire } from "node:module";
const calendar = createRequire(import.meta.url)("../../bin/guards/schedule.js");

export function roundTask(workspace: string, g: Guard) {
	const key = g.control!.round!.taskId;
	const t = store(workspace, "context", "task", key, { verifyChildren: true });
	if (
		t.id !== key ||
		t.hold ||
		t.stale?.length ||
		t.topicCurrent === false ||
		!["in_progress", "in_review", "completed"].includes(t.status)
	)
		throw Error("Round task inactive or stale");
	const target = t.targets.find((x: any) => x.id === "delivery");
	if (
		target?.description !== g.plan.instruction ||
		JSON.stringify(target.acceptanceCriteria) !== JSON.stringify(g.plan.criteria)
	)
		throw Error("Round contract changed");
	if (t.status === "completed") {
		if (t.verification?.status !== "passed" || t.review?.status !== (t.required ? "passed" : "not_required"))
			throw Error("Incomplete round verification");
		verifyReview(workspace, t);
	}
	return t;
}

export function prepareLoop(workspace: string, g: Guard, now: number, save: () => void, previousFocus?: string) {
	const c = g.control!,
		p = g.plan;
	const action = reconcile("loop", {
		active: !!c.round,
		due: now >= g.nextAt,
		full: g.verified === p.rounds,
		quotaUnavailable: c.delivered === p.rounds,
	});
	if (action === "complete") {
		g.status = "completed";
		return false;
	}
	if (action === "block") throw Error("No delivery quota");
	if (action === "wait") return false;
	if (action === "create") {
		let due = g.nextAt;
		if (p.cadence === "rate") {
			const interval = "intervalSeconds" in p.schedule ? p.schedule.intervalSeconds * 1000 : 0;
			const missed = interval ? Math.floor((now - due) / interval) : Number(calendar.next(p.schedule, due) <= now);
			if (missed) {
				c.missed += missed;
				due = interval ? due + missed * interval : now;
				if (p.missed === "skip") {
					c.missed++;
					g.nextAt = calendar.next(p.schedule, due);
					return false;
				}
			}
		}
		c.round = { taskId: `guard-${g.guardId}-${++c.started}`, due, previousFocus, initializing: true };
		save(); // Persist identity before writing the task store.
	}
	if (c.round?.initializing) {
		store(workspace, "init");
		const existing =
			action === "create" ? undefined : store(workspace, "list", "task").find((row: any) => row.id === c.round!.taskId);
		if (!existing)
			store(workspace, "create", "task", c.round.taskId, {
				title: `${p.name} #${c.started}`,
				scope: p.instruction,
				steps: [],
				targets: [{ id: "delivery", description: p.instruction, acceptanceCriteria: p.criteria }],
			});
		if (!existing || existing.status === "pending") store(workspace, "start", "task", c.round.taskId, { expected: 1 });
		delete c.round.initializing;
	}
	if (c.round?.reserved && !c.round.deliveredAt) throw Error("Delivery unresolved");
	const task = roundTask(workspace, g);
	if (task.status === "completed") {
		settleLoop(workspace, g, now);
		return false;
	}
	c.attempts++;
	return true;
}

export function settleLoop(workspace: string, g: Guard, now: number) {
	const c = g.control!,
		r = c.round!,
		p = g.plan;
	const t = roundTask(workspace, g);
	if (r.reserved && !r.deliveredAt) throw Error("Delivery outcome unknown. Reconcile before retrying.");
	const action = reconcile("loop", { active: true, completed: t.status === "completed", due: false });
	if (action !== "settle") {
		// Notes, starts and plan revisions also change version. Only reward a new high-water mark.
		const progress = t.progress.completed + Number(!!r.deliveredAt);
		g.retries = progress > g.progress ? 0 : g.retries + 1;
		g.progress = Math.max(g.progress, progress);
		g.status = g.retries >= p.noProgressLimit ? "exhausted" : "waiting";
		g.nextAt = calendar.next(p.schedule, now);
		return;
	}
	if (p.tool && !r.deliveredAt) throw Error("Missing delivery receipt");
	g.verified++;
	g.finished++;
	g.retries = 0;
	g.progress = 0;
	g.status = g.verified === p.rounds ? "completed" : "waiting";
	g.nextAt = Math.max(
		calendar.next(p.schedule, p.cadence === "delay" ? now : r.due),
		(c.lastDelivery ?? 0) + (p.minimumDeliverySeconds ?? 0) * 1000,
	);
	delete c.round;
}
