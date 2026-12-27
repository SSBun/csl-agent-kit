export type Policy = {
	mode?: "goal" | "loop";
	criteria?: string[];
	cadence?: "rate" | "delay";
	missed?: "skip" | "coalesce";
	minimumDeliverySeconds?: number;
};
export type Control = {
	started: number;
	attempts: number;
	missed: number;
	delivered: number;
	round?: {
		taskId: string;
		due: number;
		reserved?: string;
		deliveredAt?: number;
		initializing?: boolean;
		receipt?: string;
	};
	lastDelivery?: number;
	assessed?: number;
	progressSeq?: number;
	progressAdvance?: string;
	latestEvaluation?: { id:string; verdict:string; digest:string };
	gaps?: string[];
	passed?: number;
	assessmentCount: number;
};
export type Observation = {
	stopped?: boolean;
	expired?: boolean;
	uncertain?: boolean;
	busy?: boolean;
	completed?: boolean;
	assessmentDue?: boolean;
	satisfied?: boolean;
	exhausted?: boolean;
	due: boolean;
	active: boolean;
	full?: boolean;
	quotaUnavailable?: boolean;
};
export function reconcile(mode: "goal" | "loop", state: Observation) {
	if (state.stopped) return "wait";
	if (state.expired) return "expire";
	if (state.uncertain) return "reconcile";
	if (state.busy) return "wait";
	if (mode === "goal") {
		if (state.assessmentDue) return "assess";
		if (state.satisfied && state.completed) return "complete";
		if (state.exhausted) return "block";
		if (state.completed) return "reopen";
		return state.due ? "continue" : "wait";
	}
	if (state.active && state.completed) return "settle";
	if (state.full) return "complete";
	if (state.exhausted) return "block";
	if (!state.due) return "wait";
	if (state.active) return "continue";
	return state.quotaUnavailable ? "block" : "create";
}

export function initialControl(): Control {
	return { started: 0, attempts: 0, missed: 0, delivered: 0, assessmentCount: 0 };
}
export function policy(p: Record<string, any>): Policy {
	const { mode, criteria, cadence, missed, minimumDeliverySeconds } = p;
	if (mode === undefined && [criteria, cadence, missed, minimumDeliverySeconds].every((x) => x === undefined))
		return {};
	if (
		!Array.isArray(criteria) ||
		!criteria.length ||
		criteria.length > 32 ||
		criteria.some((x) => typeof x !== "string" || !x.trim() || x.length > 500) ||
		new Set(criteria).size !== criteria.length
	)
		throw Error("Supply 1–32 distinct acceptance criteria");
	if (mode === "goal") {
		if (!p.taskId || p.tool || [p.rounds, cadence, missed, minimumDeliverySeconds].some((x) => x !== undefined))
			throw Error("Goal requires a bound task and no loop settings");
		return { mode, criteria };
	}
	if (
		mode !== "loop" ||
		p.taskId ||
		!p.schedule ||
		typeof p.instruction !== "string" ||
		!p.instruction.trim() ||
		p.minimum > 1
	)
		throw Error("Loop requires a schedule and a single-round instruction");
	if (
		!["rate", "delay"].includes(cadence ?? "rate") ||
		!["skip", "coalesce"].includes(missed ?? "coalesce") ||
		(p.schedule.cron && cadence === "delay")
	)
		throw Error("Invalid cadence or missed window policy");
	if (p.tool && ["bash", "read", "write", "edit", "grep", "find", "ls"].includes(p.tool))
		throw Error("Use a dedicated delivery tool");
	if (
		minimumDeliverySeconds !== undefined &&
		(!p.tool ||
			!Number.isSafeInteger(minimumDeliverySeconds) ||
			minimumDeliverySeconds < 1 ||
			minimumDeliverySeconds > 31536000)
	)
		throw Error("Invalid minimum delivery interval");
	return { mode, criteria, cadence: cadence ?? "rate", missed: missed ?? "coalesce", minimumDeliverySeconds };
}
