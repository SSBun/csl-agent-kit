import type { RunSummary } from "./subagent-runtime.ts";
import type { ParentChannel } from "./subagent-parent.ts";

// Activity is evidence of execution, not a guarantee of useful progress.
export function health(status: string, idleMs: number, waiting: boolean, timeoutMs = 300000) {
	if (waiting || !["running", "preparing", "queued"].includes(status)) return "normal";
	const threshold = status === "queued" ? 120000 : Math.min(120000, Math.max(1000, timeoutMs / 2));
	return idleMs >= threshold ? "stalled" : idleMs >= threshold / 2 ? "slow" : "normal";
}

export function failure(run: RunSummary) {
	switch (run.status) {
		case "interrupted": return "restart";
		case "timed_out": return "deadline";
		case "limit_reached": return run.error?.includes("Token") ? "tokens" : "turns_or_output";
		case "cancelled": return "cancelled";
		case "failed": return run.error?.includes("prepare") ? "preparation" : run.error?.includes("drift") ? "review_drift" : "execution";
	}
}

// Recovery records are inert. Never restore a callable channel, file grant or review verdict.
export type Checkpoint = {
	runId: string; taskId?: string; role: string; status: string; delivery: string;
	progress?: string; history: ParentChannel["history"]; updates?: ParentChannel["updates"];
	references?: import('./subagent-references.ts').BusinessRef[];
	pendingKind?: string; review?: boolean; checked?: boolean;
};
export function recover(data: unknown): Checkpoint[] {
	if (data === undefined) return [];
	if (!Array.isArray(data)) throw new Error("Invalid communication archive");
	return data.map((item: Checkpoint) => {
		if (!item || typeof item.runId !== "string" || !Array.isArray(item.history) ||
			(item.updates && !Array.isArray(item.updates))) throw new Error("Invalid communication record");
		const interrupted = ["queued", "preparing", "running", "cancelling"].includes(item.status);
		return { ...item, status: interrupted ? "interrupted" : item.status,
			updates: item.updates?.map(update => update.delivery === "sending" ? { ...update, delivery: "unknown" as const } : update) };
	});
}

export function percentile95(samples: number[]) {
	return samples.length ? samples.sort((a,b) => a-b)[Math.ceil(samples.length * .95) - 1] : null;
}
