import { randomUUID } from "node:crypto";
import type { Agent } from "@earendil-works/pi-agent-core";
import type { Validation } from "./subagent-registry.ts";
import type { ParentChannel } from "./subagent-parent.ts";
import type { ReviewActivity } from "./review-activity.ts";
import type { createRestrictedSession } from "./subagent-session.ts";
import { checkpoint, type Conversation } from "./subagent-conversation.ts";
import type { Worker, Changes } from "./subagent-worker.ts";
import type { Usage } from "@earendil-works/pi-ai";
type Stop = "cancelled" | "timed_out" | "interrupted";
type Status = "interrupted" | "queued" | "preparing" | "running" | "cancelling" | Stop | "completed" | "failed" | "limit_reached";
type Delivery = "unclaimed" | "pending" | "sending" | "delivered" | "failed" | "collected";

const observational = new Set([
	"read", "grep", "find", "ls", "search", "git_status", "git_diff", "resource_read", "memory_list", "memory_read",
	"notify_parent", "ask_parent", "request_access", "request_write_access",
]);

export class Run {
	delivery: Delivery = "pending";
	waiters = 0;
	batch?: string;
	agentId?: string;
	agent?: Agent;
	accepting = true;
	additional: string[] = [];
	readonly runId: string;
	readonly controller = new AbortController();
	readonly usage = { input: 0, output: 0, total: 0, estimatedUSD: null as number | null };
	status: Status = "queued";
	readonly createdAt: number;
	maxTokens?: number;
	timeoutMs?: number;
	settledDeliveryAt?: number;
	lastActivityAt?: number;
	startedAt?: number;
	finishedAt?: number;
	tool?: string;
	reviewActivity?: ReviewActivity;
	toolCalls = 0;
	possibleEffects = false;
	truncation?: { reason: string; retained: number; omitted: number | null };
	start?: () => Promise<void>;
	role: string;
	model: string;
	private changed: (run: Run) => void;
	turns = 0;
	output?: string;
	error?: string;
	validation?: Validation;
	// A stopped execution retains results for explicit collection, never for automatic delivery.
	muted = false;
	executionId?: string;
	nodeId?: string;
	resumedFrom?: string;
	independent?: boolean;
	taskId?: string;
	panelTitle?: string;
	turnLimit?: number;
	compactionFailed = false;
	compactionTokens = 0;
	private missingCost = false;
	private timer?: ReturnType<typeof setTimeout>;

	constructor(role: string, model: string, changed: (run: Run) => void, id: string = randomUUID(), createdAt = Date.now()) {
		this.runId = id;
		this.createdAt = createdAt;
		this.role = role;
		this.model = model;
		this.changed = changed;
	}

	begin(timeoutMs: number) {
		this.start = undefined;
		this.startedAt = Date.now();
		this.status = "preparing";
		this.timer = setTimeout(() => this.stop("timed_out"), timeoutMs);
		this.changed(this);
	}

	references?: import('./subagent-references.ts').BusinessRef[];
	intents?: Set<string>;
	worker?: Worker;
	changes?: Changes;
	requestOwner?: { owner?: string; cwd: string; reads: string[] };
	channel?: ParentChannel;
	get active() {
		return this.finishedAt === undefined;
	}

	summary() {
		return {
			runId: this.runId,
			references: this.references?.map(r => ({...r})),
			taskId: this.taskId,
			executionId: this.executionId,
			nodeId: this.nodeId,
			resumedFrom: this.resumedFrom,
			independent: this.independent,
			panelTitle: this.panelTitle,
			turnLimit: this.turnLimit,
			compactionFailed: this.compactionFailed,
			compactionTokens: this.compactionTokens,
			agentId: this.agentId,
			delivery: this.waiters && this.delivery === "pending" ? ("waiting" as const) : this.delivery,
			role: this.role,
			model: this.model,
			status: this.status,
			turns: this.turns,
			createdAt: this.createdAt,
			startedAt: this.startedAt,
			finishedAt: this.finishedAt,
			tool: this.tool,
			toolCalls: this.toolCalls,
			usage: { ...this.usage },
			error: this.error,
			truncation: this.truncation,
		};
	}

	stop(reason: Stop) {
		if (!this.active || this.controller.signal.aborted) return;
		if (this.status === "queued") return this.finish(reason);
		this.status = "cancelling";
		this.controller.abort(reason);
		this.changed(this);
	}

	finish(status: Status, error?: string, output?: string) {
		if (!this.active) return;
		if (this.worker) {
			if (this.controller.signal.reason === "interrupted") {
				try {
					this.changes = this.worker.diff();
				} catch {
					error = "Interrupted draft unavailable. Inspect the workspace before redispatch.";
				}
			} else if (status === "completed" && !this.controller.signal.aborted) this.changes = this.worker.diff();
			this.worker.discard();
			this.worker = undefined;
		}
		this.finishedAt = Date.now();
		this.start = undefined;
		this.tool = undefined;
		clearTimeout(this.timer);
		const { signal } = this.controller;
		this.status = signal.aborted ? signal.reason : status;
		this.error =
			this.status === "timed_out"
				? "Execution deadline exceeded"
				: this.status === "cancelled"
					? "Cancellation requested"
					: error;
		this.output = signal.aborted ? undefined : output;
		this.agent = undefined;
		this.additional = [];
		const emit = this.changed;
		this.changed = () => {};
		emit(this);
	}

	private partial(reason: string, text: string, unknownTail: boolean) {
		const retained = text.slice(0, 65536);
		this.truncation = { reason, retained: retained.length, omitted: unknownTail ? null : text.length - retained.length };
		this.finish("limit_reached", reason, retained || undefined);
	}

	charge(usage: Usage, conversation?: Conversation) {
		this.usage.input += usage.input;
		this.usage.output += usage.output;
		const cost = usage.cost?.total;
		const total = Math.max(usage.totalTokens || 0, usage.input + usage.output + (usage.cacheRead || 0) + (usage.cacheWrite || 0));
		if ((!Number.isFinite(cost) || cost <= 0) && total) this.missingCost = true;
		if (this.missingCost) this.usage.estimatedUSD = null;
		else if (Number.isFinite(cost) && cost > 0) this.usage.estimatedUSD = (this.usage.estimatedUSD ?? 0) + cost;
		this.usage.total += total;
		if (conversation) conversation.tokens = (conversation.tokens ?? 0) + total;
		return total;
	}

	async execute(
		agent: Agent,
		input: string,
		limit: number,
		budget: number,
		conversation: Conversation | undefined,
		session: Awaited<ReturnType<typeof createRestrictedSession>>,
	) {
		this.agent = agent;
		const signal = this.controller.signal;
		const abort = () => agent.abort();
		signal.addEventListener("abort", abort, { once: true });
		const unsubscribe = agent.subscribe((event) => {
			this.lastActivityAt = Date.now();
			const activity = this.reviewActivity;
			if (activity && event.type === "message_start" && event.message.role === "assistant") activity.startMessage();
			if (
				activity &&
				event.type === "message_update" &&
				event.assistantMessageEvent.type === "text_delta" &&
				activity.append(event.assistantMessageEvent.delta)
			)
				this.changed(this);
			if (event.type === "tool_execution_start" || event.type === "tool_execution_end") {
				activity?.tool(event.toolCallId, event.type === "tool_execution_start" ? event.toolName : undefined);
				if (event.type === "tool_execution_start") {
					this.toolCalls++;
					// Keep the signal after a call ends. Unclassified tools may affect external state.
					if (!observational.has(event.toolName) && !(this.worker && ["edit", "write", "diff"].includes(event.toolName)))
						this.possibleEffects = true;
				}
				this.tool = event.type === "tool_execution_start" ? event.toolName : undefined;
				this.changed(this);
			}
			if (event.type === "message_end" && event.message.role === "user" && conversation && !signal.aborted) {
				conversation.history = checkpoint(agent);
				this.changed(this);
			}
			if (event.type !== "message_end" || event.message.role !== "assistant") return;
			this.charge(event.message.usage, conversation);
		});
		try {
			this.status = "running";
			this.changed(this);
			await session.prompt(input, { expandPromptTemplates: false });
			await agent.waitForIdle();
			if (signal.aborted) return this.finish("cancelled");
			const last = agent.state.messages.at(-1);
			const text =
				last?.role === "assistant"
					? last.content
							.map((c) => (c.type === "text" ? c.text : ""))
							.join("")
							.trim()
					: "";
			if (agent.hasQueuedMessages()) return this.partial("Run ended before queued steering was delivered", text, true);
			if (this.usage.total >= budget)
				return this.partial("Token budget reached", text, last?.role !== "assistant" || last.stopReason !== "stop");
			if (last?.role === "assistant" && last.stopReason === "stop") {
				if (text.length > 65536) return this.partial("Output exceeds 65536 characters", text, false);
				if (text) {
					if (this.validation) {
						const { error, output } = this.validation.finalize(text);
						return this.finish(error ? "failed" : "completed", error, output);
					}
					if (conversation && !signal.aborted) conversation.history = checkpoint(agent);
					return this.finish("completed", undefined, text);
				}
				return this.finish("failed", "Empty response");
			}
			if (last?.role === "assistant" && last.stopReason === "error") return this.finish("failed", "Model request failed");
			if (this.turns >= limit || (last?.role === "assistant" && last.stopReason === "length")) {
				return this.partial("Turn or output limit reached", text, true);
			}
			this.finish("failed", "Incomplete model response");
		} finally {
			unsubscribe();
			session.dispose();
			signal.removeEventListener("abort", abort);
		}
	}
}

export type RunSummary = ReturnType<Run["summary"]>;
