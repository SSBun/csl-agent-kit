type Binding = { taskId?: string; nodeId?: string; executionId?: string; independent?: boolean };
import { health, failure, recover, percentile95, type Checkpoint } from "./subagent-health.ts";
import { physicalCheck } from "./subagent-physical.ts";
import { mergeCandidate } from "./subagent-merge.ts";
import { builtins, enforceTools, type Request, type Validation } from "./subagent-registry.ts";
export type { Request } from "./subagent-registry.ts";
import { applyCandidate, type Journal } from "./subagent-apply.ts";
import { ChangeBook, type Ref, type Candidate } from "./subagent-changes.ts";
import type { Worker, Changes } from "./subagent-worker.ts";
import { ParentChannel, type ParentReply } from "./subagent-parent.ts";
import { ReviewActivity } from "./review-activity.ts";
import { contextTransform, type Summary } from "./subagent-compaction.ts";
import type { Usage } from "@earendil-works/pi-ai";
import type { sessionStore } from "./subagent-store.ts";
import { createHash, randomUUID } from "node:crypto";
import { Agent } from "@earendil-works/pi-agent-core";
import { workspaceTools } from "./subagent-workspace.ts";
import { restrictTools } from "./subagent-exposure.ts";
import { createRestrictedSession } from "./subagent-session.ts";
import { limits, maxSubagentRecords, subagentCapacity } from "./csl-settings.ts";
import type { ExtensionAPI, ExtensionToolContext } from "@earendil-works/pi-coding-agent";

type Stop = "cancelled" | "timed_out" | "interrupted";
type Status = "interrupted" | "queued" | "preparing" | "running" | "cancelling" | Stop | "completed" | "failed" | "limit_reached";
type Thinking = ReturnType<ExtensionAPI["getThinkingLevel"]>;
interface Conversation {
	engine?: "session" | "core";
	compaction?: Summary;
	createdAt?: number;
	readonly taskId?: string;
	lastRunId?: string;
	lastActivity?: number;
	archivedAt?: number;
	tokens?: number;
	partialStats?: boolean;
	id: string;
	owner: string | undefined;
	cwd: string;
	model: string;
	parentModel?: string;
	thinking: Thinking;
	options: Omit<Request, "task">;
	history: Agent["state"]["messages"];
	reads: string[];
}

// Keep complete exchanges, never an interrupted tool batch or partial assistant output.
function checkpoint(agent: Agent) {
	return agent.state.messages.map(message => message.role === "assistant"
		? { ...message, content: message.content.filter(block => block.type !== "thinking") }
		: message);
}

type Delivery = "unclaimed" | "pending" | "sending" | "delivered" | "failed" | "collected";

class Run {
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

	intents?: Set<string>;
	worker?: Worker;
	changes?: Changes;
	requestOwner?: { owner?: string; cwd: string; reads: string[] };
	channel?: ParentChannel;
	get active() { return this.finishedAt === undefined; }

	summary() {
		return { runId: this.runId, taskId: this.taskId, executionId: this.executionId, nodeId: this.nodeId,
			resumedFrom: this.resumedFrom, independent: this.independent, panelTitle: this.panelTitle, turnLimit: this.turnLimit, compactionFailed: this.compactionFailed, compactionTokens: this.compactionTokens, agentId: this.agentId, delivery: this.waiters && this.delivery === "pending" ? "waiting" as const : this.delivery, role: this.role, model: this.model, status: this.status, turns: this.turns,
			createdAt: this.createdAt, startedAt: this.startedAt, finishedAt: this.finishedAt, tool: this.tool,
			toolCalls: this.toolCalls, usage: { ...this.usage }, error: this.error, truncation: this.truncation };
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
				try { this.changes = this.worker.diff(); }
				catch { error = "Interrupted draft unavailable. Inspect the workspace before redispatch."; }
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
		this.error = this.status === "timed_out" ? "Execution deadline exceeded" :
			this.status === "cancelled" ? "Cancellation requested" : error;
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

	async execute(agent: Agent, input: string, limit: number, budget: number, conversation: Conversation | undefined,
		session: Awaited<ReturnType<typeof createRestrictedSession>>) {
		this.agent = agent;
		const signal = this.controller.signal;
		const abort = () => agent.abort();
		signal.addEventListener("abort", abort, { once: true });
		const unsubscribe = agent.subscribe(event => {
			this.lastActivityAt = Date.now();
			const activity = this.reviewActivity;
			if (activity && event.type === "message_start" && event.message.role === "assistant") activity.startMessage();
			if (activity && event.type === "message_update" && event.assistantMessageEvent.type === "text_delta"
				&& activity.append(event.assistantMessageEvent.delta)) this.changed(this);
			if (event.type === "tool_execution_start" || event.type === "tool_execution_end") {
				activity?.tool(event.toolCallId, event.type === "tool_execution_start" ? event.toolName : undefined);
				if (event.type === "tool_execution_start") this.toolCalls++;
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
			const text = last?.role === "assistant" ? last.content.map(c => c.type === "text" ? c.text : "").join("").trim() : "";
			if (agent.hasQueuedMessages()) return this.partial("Run ended before queued steering was delivered", text, true);
			if (this.usage.total >= budget) return this.partial("Token budget reached", text, last?.role !== "assistant" || last.stopReason !== "stop");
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

export class SessionRuns {
	private conversations = new Map<string, Conversation>();
	private runs = new Map<string, Run>();

	private store?: ReturnType<typeof sessionStore>;
	private persistenceFailed = false;
	private restored = new Set<string>();

	private archived = new Set<string>();
	private application?: Journal;
	private applying?: AbortController;
	private book = new ChangeBook();
	private archiveLog = new Map<string, Checkpoint>();
	private checkpoint(run: Run): Checkpoint {
		const previous = this.archiveLog.get(run.runId);
		return { runId: run.runId, taskId: run.taskId, role: run.role, status: run.status,
			delivery: run.delivery, checked: previous?.checked, review: !!run.validation || previous?.review,
			progress: run.channel?.progress ?? previous?.progress, pendingKind: run.channel ? run.channel.request?.kind : previous?.pendingKind,
			history: run.channel?.history ?? previous?.history ?? [], updates: run.channel?.updates ?? previous?.updates };
	}
	private checkpoints() {
		const candidates = new Set(this.book.list().map(item => item.runId));
		const records = new Map([...this.archiveLog].filter(([id, entry]) => !entry.checked || this.runs.has(id) || candidates.has(id)));
		for (const run of this.runs.values()) records.set(run.runId, this.checkpoint(run));
		return [...records.values()];
	}
	private snapshot() {
		const conversations = [...this.conversations.values()];
		if (this.archived.size) {
			const prior: Conversation[] = this.store!.current().conversations;
			const saved = prior.filter(item => this.archived.has(item.id) && item.archivedAt);
			if (saved.length !== this.archived.size) throw new Error("Archived session missing");
			conversations.push(...saved);
		}
		const runs = [...this.runs.values()].filter(run => run.agentId).map(run => ({ ...run.summary(), output: run.output }));
		return { conversations, runs, communication: this.checkpoints(), applied: this.book.list().filter(item => this.applied.has(item.digest)).map(item => item.digest), changes: this.book.snapshot(), application: this.application };
	}

	private save() {
		if (!this.store || this.closed || this.readOnly) return;
		try {
			if (!this.runs.size && !this.conversations.size && !this.restoredState && !this.book.list().length) return;
			this.store.save(this.snapshot());
			this.restoredState = true;
			this.persistenceFailed = false;
		} catch {
			const warn = !this.persistenceFailed;
			this.persistenceFailed = true;
			if (warn) try { this.host?.warn?.(); } catch { /* The parent UI may already be detached. */ }
		}
	}

	private restoredState = false;

	private restore(data: unknown) {
		if (data === undefined) return;
		this.restoredState = true;
		const { conversations, runs } = data as { conversations: Conversation[]; runs: (RunSummary & { output?: string; panelTaskId?: string })[] };
		this.book = new ChangeBook((data as { changes?: Candidate[] }).changes);
		this.application = (data as { application?: Journal }).application;
		if (this.application) this.book.get(this.application);
		const applied = (data as { applied?: string[] }).applied;
		if (Array.isArray(applied)) this.applied = new Set(applied);
		for (const entry of recover((data as { communication?: unknown }).communication)) this.archiveLog.set(entry.runId, entry);
		const invalid = () => new Error("Invalid saved subagent state");
		if (!Array.isArray(conversations) || !Array.isArray(runs) || runs.length > maxSubagentRecords) throw invalid();
		for (const session of conversations) {
			if (session.engine !== undefined && session.engine !== "core" && session.engine !== "session") throw invalid();
			// Keep older readers from dispatching resumed history through Core.
			session.engine = "session";
			if (!session.id || this.conversations.has(session.id) || !session.options ||
				!builtins.resumable(session.options.role) || "review" in session.options || "permissions" in session.options || "candidate" in session.options ||
				!Array.isArray(session.history) || !Array.isArray(session.reads) || !session.reads.every(path => typeof path === "string") ||
				!session.history.every(message => ["user", "assistant", "toolResult", "system"].includes(message.role))) throw invalid();
			// Older archives kept task identity among the model request options.
			if ("panelTaskId" in session.options) {
				const legacy = session.options.panelTaskId;
				if (typeof legacy === "string") {
					if (session.taskId && session.taskId !== legacy) throw invalid();
					Object.assign(session, { taskId: legacy });
				}
				delete session.options.panelTaskId;
			}
			if (this.archived.has(session.id)) throw invalid();
			if (session.archivedAt) {
				this.archived.add(session.id);
				continue;
			}
			if (session.tokens === undefined) {
				const retained = runs.filter(run => run.agentId === session.id);
				session.tokens = retained.reduce((n, run) => n + run.usage.total, 0);
				session.createdAt = retained[0]?.createdAt;
				session.lastActivity = retained.at(-1)?.finishedAt ?? retained.at(-1)?.createdAt;
				session.partialStats = true;
			}
			this.restored.add(session.id);
			this.conversations.set(session.id, session);
		}
		for (const item of runs) {
			if (!item.agentId || !item.runId || this.runs.has(item.runId) || !item.role || !builtins.resumable(item.role) || !item.usage ||
				!["pending", "waiting", "sending", "delivered", "failed", "collected", "unclaimed"].includes(item.delivery) ||
				!["queued", "preparing", "running", "cancelling", "interrupted", "completed", "cancelled", "timed_out", "limit_reached", "failed"].includes(item.status)) throw invalid();
			const run = new Run(item.role, item.model, () => {}, item.runId, item.createdAt);
			run.agentId = item.agentId;
			const taskId = item.taskId ?? item.panelTaskId;
			run.taskId = typeof taskId === "string" ? taskId : undefined;
			run.executionId = typeof item.executionId === "string" ? item.executionId : undefined;
			run.nodeId = typeof item.nodeId === "string" ? item.nodeId : undefined;
			run.resumedFrom = typeof item.resumedFrom === "string" ? item.resumedFrom : undefined;
			run.independent = item.independent === true;
			const conversation = this.conversations.get(item.agentId);
			if (conversation && conversation.taskId !== run.taskId) throw invalid();
			run.panelTitle = typeof item.panelTitle === "string" ? item.panelTitle.slice(0, 96) : undefined;
			run.turnLimit = Number.isSafeInteger(item.turnLimit) ? item.turnLimit : undefined;
			run.startedAt = item.startedAt;
			run.turns = item.turns;
			run.compactionTokens = item.compactionTokens ?? 0;
			run.compactionFailed = item.compactionFailed ?? false;
			run.toolCalls = item.toolCalls;
			run.truncation = item.truncation;
			Object.assign(run.usage, item.usage);
			if (this.readOnly) {
				run.delivery = item.delivery === "waiting" ? "pending" : item.delivery;
				run.waiters = item.delivery === "waiting" ? 1 : 0;
				run.status = item.status;
				run.finishedAt = item.finishedAt;
				run.error = item.error;
				run.output = item.output;
				this.runs.set(run.runId, run);
				continue;
			}
			const interrupted = ["queued", "preparing", "running", "cancelling"].includes(item.status);
			run.delivery = item.delivery === "delivered" || item.delivery === "collected" || item.delivery === "failed" ? item.delivery : "unclaimed";
			run.finish(interrupted ? "interrupted" : item.status, interrupted ? "Interrupted by parent shutdown or restart" : item.error, interrupted ? undefined : item.output);
			run.finishedAt = item.finishedAt ?? run.finishedAt;
			this.runs.set(run.runId, run);
		}
		if (this.readOnly) this.frozenStats = this.statistics({ conversations, runs });
	}

	private pending(id: string) {
		return [...this.runs.values()].filter(run => run.agentId === id && run.active);
	}

	sessions() {
		return [...this.conversations.values()].map(({ id, taskId, options, model, compaction }) => {
			const stats = compaction && { count: compaction.count, updatedAt: compaction.updatedAt, before: compaction.before, after: compaction.after, tokens: compaction.tokens };
			const pending = this.pending(id);
			return { agentId: id, taskId, compaction: stats, persistence: this.persistence(), role: options.role ?? "analysis", model, status: pending[0]?.status ?? "idle", runIds: pending.map(r => r.runId) };
		});
	}

	private frozenStats?: ReturnType<SessionRuns["statistics"]>;

	lifecycle() {
		return this.frozenStats ?? this.statistics(this.snapshot());
	}

	private statistics({ conversations, runs }: { conversations: Conversation[]; runs: RunSummary[] }) {
		const ids = new Set([...conversations.map(c => c.id), ...runs.map(r => r.agentId!)]);
		return [...ids].map(id => {
			const item = conversations.find(c => c.id === id);
			const records = runs.filter(r => r.agentId === id);
			const status = this.pending(id).at(0)?.status ?? (!item ? "closed" : item.archivedAt ? "archived" : "idle");
			return { id, status, role: item?.options.role ?? records[0]?.role ?? "analysis",
				createdAt: item?.createdAt ?? records[0]?.createdAt, lastActivity: item?.lastActivity ?? records.at(-1)?.finishedAt,
				tokens: item?.tokens ?? records.reduce((n, r) => n + r.usage.total, 0), partial: !item || !!item.partialStats,
				bytes: Buffer.byteLength(JSON.stringify({ conversation: item, runs: records })) };
		});
	}

	get readOnly() { return !!this.store?.readOnly; }

	private requireWriter() {
		if (this.readOnly) throw new Error("Read-only subagent snapshot. Close the owning session, then reload to take ownership.");
		if (this.closed) throw new Error("Subagent session closed");
	}

	archive(id: string) {
		this.requireWriter();
		const session = this.conversations.get(id);
		if (this.closed || !this.store || !session || this.pending(id).length) throw new Error("A persistent idle agent is required");
		const data = this.snapshot();
		const now = Date.now();
		data.conversations = data.conversations.map(c => c.id === id ? { ...c, archivedAt: now, lastActivity: now } : c);
		this.store.save(data);
		this.archived.add(id);
		this.conversations.delete(id);
		this.restored.delete(id);
	}

	unarchive(id: string) {
		this.requireWriter();
		if (this.closed || !this.store || !this.archived.has(id)) throw new Error("Unknown archived agent");
		const data = this.snapshot();
		const item = data.conversations.find(c => c.id === id)!;
		delete item.archivedAt;
		item.lastActivity = Date.now();
		this.store.save(data);
		this.archived.delete(id);
		this.restored.add(id);
		this.conversations.set(id, item);
	}

	previewDelete(id: string) {
		this.requireWriter();
		if (this.closed || !this.store || this.pending(id).length) throw new Error("Only inactive persistent agents can be deleted");
		if (this.application || this.applying) throw new Error("Resolve current application first");
		const before = this.snapshot();
		const records = before.runs.filter(r => r.agentId === id);
		if (!records.length && !before.conversations.some(c => c.id === id)) throw new Error("Unknown agent");
		if (records.some(r => r.delivery === "sending" || r.delivery === "pending" || r.delivery === "waiting")) throw new Error("Wait for delivery before deleting");
		const after = { ...before, communication: before.communication.filter(entry => !records.some(r => r.runId === entry.runId)), conversations: before.conversations.filter(c => c.id !== id), runs: before.runs.filter(r => r.agentId !== id) };
		const stamp = createHash("sha256").update(JSON.stringify([id, before])).digest("hex");
		return { count: records.length, bytes: this.store.bytes(before) - this.store.bytes(after), commit: () => {
			if (this.closed || this.applying || this.application || createHash("sha256").update(JSON.stringify([id, this.snapshot()])).digest("hex") !== stamp) throw new Error("Preview expired. Review changes again.");
			this.store!.save(after);
			this.conversations.delete(id);
			this.archived.delete(id);
			this.restored.delete(id);
			for (const r of records) { this.runs.delete(r.runId); this.archiveLog.delete(r.runId); }
		} };
	}

	close(id: string) {
		this.requireWriter();
		if (!this.conversations.delete(id)) throw new Error("Unknown subagent session");
		for (const run of this.pending(id).reverse()) run.stop("cancelled");
		this.restored.delete(id);
		this.save();
		if (this.persistenceFailed) throw new Error("Closed in memory only. Could not persist session closure.");
		return { agentId: id, status: "closed" };
	}

	private steer(current: Run, message: string) {
		if (!current.active || !current.accepting || current.status === "cancelling") throw new Error("Run ending or inactive");
		if (current.agent) current.agent.steer({ role: "user", content: [{ type: "text", text: message }], timestamp: Date.now() });
		else current.additional.push(message);
		return current.summary();
	}

	steerRun(ctx: ExtensionToolContext, id: string, message: string, signal?: AbortSignal, binding: Binding = {}) {
		this.requireWriter();
		signal?.throwIfAborted();
		this.store?.check();
		const run = this.get(id);
		this.checkBinding(run.taskId, binding);
		const owner = run.requestOwner;
		if (!owner || owner.owner !== ctx.sessionManager.getSessionId() || owner.cwd !== ctx.cwd)
			throw new Error("Run does not accept direct steering");
		if (!message.trim() || message.length > 16000) throw new Error("Invalid message");
		return this.steer(run, message);
	}

	private checkBinding(owner: string | undefined, binding: Binding) {
		if (owner !== binding.taskId || (owner && binding.independent)) throw Error("Subagent task mismatch. Select the owning task or spawn a new session.");
	}

	async send(ctx: ExtensionToolContext, id: string, message: string, mode: "steer" | "follow_up" = "follow_up", signal?: AbortSignal, binding: Binding = {}) {
		this.requireWriter();
		signal?.throwIfAborted();
		this.store?.check();
		const session = this.conversations.get(id);
		if (!session || session.owner !== ctx.sessionManager?.getSessionId() || session.cwd !== ctx.cwd) throw new Error("Unknown subagent session");
		this.checkBinding(session.taskId, binding);
		if (builtins.get(session.options.role ?? "analysis").requiresRead && !ctx.tools.some(tool => tool.name === "read")) throw new Error("Workspace read unavailable");
		if (!message.trim() || message.length > 16000) throw new Error("Invalid message");
		if (!ctx.model || `${ctx.model.provider}/${ctx.model.id}` !== (session.parentModel ?? session.model)) throw new Error("Restore the original model to resume this session");
		const [current] = this.pending(id);
		if (current && mode === "steer") return this.steer(current, message);
		return this.submit(ctx, session.thinking, { ...session.options, task: message }, signal, session, binding);
	}
	private closed = false;
	private observer?: (terminal?: RunSummary) => void;

	private deliveryTimer?: ReturnType<typeof setTimeout>;
	private receipts = new Map<string, ReturnType<typeof setTimeout>>();
	private host?: { started?(run: RunSummary): void; resources?(): import("./subagent-delegation.ts").AgentResources | undefined; settings?(): ReturnType<ExtensionAPI["getSettings"]>["compaction"]; idle(): boolean; send(batch: string, results: unknown[]): void; warn?(): void };

	private readonly capacity: ReturnType<typeof subagentCapacity>;
	private readonly since = Date.now();
	private readonly counters = { started: 0, completed: 0, queueWaitMs: 0, reclaimed: 0, rejected: 0 };

	private monitor?: ReturnType<typeof setInterval>;
	private alerts = new Map<string, string>();
	private monitorRuns() {
		if (this.monitor || this.closed) return;
		this.monitor = setInterval(() => this.checkHealth(), 1000);
		this.monitor.unref?.();
	}
	checkHealth(now = Date.now()) {
		let changed = false, active = false;
		for (const run of this.runs.values()) {
			active ||= run.active;
			const state = this.healthOf(run, now);
			if (state === (this.alerts.get(run.runId) ?? "normal")) continue;
			changed = true;
			if (state === "normal") this.alerts.delete(run.runId);
			else this.alerts.set(run.runId, state);
			if (state === "stalled") {
				this.channel(run).alert(run.status === "queued" ? "Queue delay: inspect slots and earlier runs." : "No recent activity. Check the current tool before intervening.");
			}
		}
		if (changed) this.notify();
		if (!active) { clearInterval(this.monitor); this.monitor = undefined; }
	}
	private healthOf(run: Run, now: number) {
		return health(run.status, now - (run.lastActivityAt ?? run.startedAt ?? run.createdAt), !!run.channel?.request, run.timeoutMs);
	}
	private channel(run: Run) {
		return run.channel ??= new ParentChannel(run.controller.signal, () => {
			this.save();
			this.notify();
			if (run.channel?.request || run.channel?.urgent) for (const wake of this.requestListeners) wake();
			this.scheduleDelivery();
		});
	}
	metrics() {
		const now = Date.now();
		let queued = 0, running = 0, unclaimed = 0, oldestQueuedMs = 0;
		for (const run of this.runs.values()) {
			if (run.status === "queued") {
				queued++;
				oldestQueuedMs = Math.max(oldestQueuedMs, now - run.createdAt);
			} else if (run.active) running++;
			else if (run.delivery !== "collected" && run.delivery !== "delivered") unclaimed++;
		}
		const { started, completed, queueWaitMs, reclaimed, rejected } = this.counters;
		const elapsedMs = Math.max(0, now - this.since);
		const records = [...this.runs.values()];
		const replies = this.checkpoints().flatMap(item => item.history.flatMap(event => event.replyMs === undefined ? [] : [event.replyMs]));
		return { ...this.capacity, retained: this.runs.size, running, queued, unclaimed, oldestQueuedMs,
			queueWaitP95Ms: percentile95(records.flatMap(r => r.startedAt ? [r.startedAt - r.createdAt] : [])),
			parentReplyP95Ms: percentile95(replies), deliveryP95Ms: percentile95(records.flatMap(r => r.settledDeliveryAt && r.finishedAt ? [r.settledDeliveryAt - r.finishedAt] : [])),
			stalledRuns: records.filter(r => this.healthOf(r, now) === "stalled").length,
			elapsedMs, started, completed, reclaimed, rejected, averageQueueMs: started ? queueWaitMs / started : 0,
			completedPerMinute: elapsedMs ? completed * 60000 / elapsedMs : 0 };
	}
	constructor(observer?: (terminal?: RunSummary) => void, host?: SessionRuns["host"], store?: ReturnType<typeof sessionStore>) {
		this.store = store;
		try {
			this.capacity = subagentCapacity();
			this.restore(store?.load());
		}
		catch (error) { store?.close?.(); throw error; }
		if (this.readOnly) return;
		this.observer = observer;
		this.host = host;
	}

	private requestListeners = new Set<() => void>();

	private messages() {
		return [...this.runs.values()].filter(run => !run.muted && run.active && run.channel?.ready && !run.waiters);
	}

	private communication(run: Run) {
		const archived = this.archiveLog.get(run.runId);
		if (archived && !run.channel && !run.active) return { runId: run.runId, agentId: run.agentId,
			progress: archived.progress, updates: archived.updates, requestDelivery: undefined, request: undefined, waitingForReply: false };
		return { runId: run.runId, agentId: run.agentId, progress: run.channel?.progress,
			updates: run.channel?.updates, requestDelivery: run.channel?.requestDelivery,
			request: run.channel?.request, waitingForReply: !!run.channel?.request };
	}

	async reply(ctx: ExtensionToolContext, id: string, reply: ParentReply, signal?: AbortSignal) {
		this.requireWriter();
		const run = this.get(id);
		const owner = run.requestOwner ?? (run.agentId && this.conversations.get(run.agentId));
		if (!run.active || !run.channel || !owner || owner.owner !== ctx.sessionManager.getSessionId() || owner.cwd !== ctx.cwd) throw new Error("No matching active subagent request");
		this.store?.check();
		signal?.throwIfAborted();
		const decision = await run.channel.reply(reply, async file => {
			const abort = signal ? AbortSignal.any([signal, run.controller.signal]) : run.controller.signal;
			const temporary = await workspaceTools(ctx, [file], [], abort, false);
			const page = run.worker ? await temporary.baseline(file).then(base => {
				run.worker!.observe(file, base.sha256);
				return base.content.split("\n", 120).join("\n").slice(0, 16384);
			}) : await temporary.excerpt(file);
			abort.throwIfAborted();
			if (this.closed || !run.active || owner.owner !== ctx.sessionManager.getSessionId()) throw new Error("Detached parent");
			const entry = `excerpt:${file}`;
			if (!owner.reads.includes(entry)) owner.reads.push(entry);
			return page;
		}, run.worker && (file => { run.worker!.grant(file); run.intents!.add(file); }));
		this.save();
		this.notify();
		return { runId: id, requestId: reply.requestId, decision };
	}

	// Keep busy-parent results here until Pi settles, so a later wait can still claim them.
	scheduleDelivery() {
		if (this.closed || !this.host || this.deliveryTimer || (!this.ready().length && !this.messages().length)) return;
		this.deliveryTimer = setTimeout(() => {
			this.deliveryTimer = undefined;
			if (this.closed || !this.host) return;
			const runs = this.ready();
			const messages = this.messages();
			if (!runs.length && !messages.length) return;
			const batch = randomUUID();
			let updatesStaged = false;
			try {
				if (!this.host.idle()) return;
				for (const run of runs) {
					run.batch = batch;
					run.delivery = "sending";
				}
				// Pi's extension sendMessage returns void. Only message_start confirms receipt.
				this.receipts.set(batch, setTimeout(() => this.receipt(batch, false, true), 30000));
				const results = runs.map(run => {
					const { delivery: _delivery, ...result } = this.result(run);
					return result;
				});
				this.save();
				const updates = messages.map(run => {
					const update = this.communication(run);
					run.channel!.stage(batch);
					return { ...update, updates: update.updates?.filter(item => item.delivery === "pending"),
						request: update.requestDelivery === "pending" ? update.request : undefined,
						waitingForReply: update.requestDelivery === "pending" };
				});
				updatesStaged = true;
				this.host.send(batch, [...updates, ...results]);
			} catch {
				this.receipt(batch, false);
				if (updatesStaged && messages.some(run => run.channel?.ready)) this.scheduleDelivery();
				for (const run of runs) if (run.delivery === "pending") run.delivery = "failed";
				this.save();
			}
		}, 50);
	}

	private ready() {
		return [...this.runs.values()].filter(run => !run.muted && !run.active && !run.waiters && run.delivery === "pending");
	}

	receipt(batch: string, accepted = true, uncertain = false) {
		clearTimeout(this.receipts.get(batch));
		this.receipts.delete(batch);
		for (const run of this.runs.values()) {
			run.channel?.receipt(batch, accepted ? "delivered" : uncertain ? "unknown" : "failed");
			if (run.batch !== batch || run.delivery === "collected") continue;
			run.delivery = accepted ? "delivered" : "failed";
			if (accepted) { run.batch = undefined; run.settledDeliveryAt ??= Date.now(); }
		}
		// Failed or unconfirmed sends can make urgent notices actionable again.
		if (!accepted) for (const wake of this.requestListeners) wake();
		this.save();
	}

	private notify(terminal?: RunSummary) {
		if (this.closed) return;
		try { this.observer?.(terminal); } catch { /* A detached UI must not block scheduling. */ }
	}

	private drain() {
		if (this.closed) return;
		let slots = this.capacity.concurrency - [...this.runs.values()].filter(run => run.active && run.status !== "queued").length;
		for (const run of this.runs.values()) {
			if (slots <= 0) break;
			if (run.muted || run.status !== "queued" || !run.start) continue;
			if (run.agentId && this.pending(run.agentId)[0] !== run) continue;
			slots--;
			// begin reserves the slot synchronously, before any asynchronous preparation.
			void run.start().catch(() => run.finish("failed", "Could not prepare queued run"));
		}
	}

	spawn(ctx: ExtensionToolContext, thinkingLevel: Thinking, request: Request, signal?: AbortSignal, binding: Binding = {}) {
		this.requireWriter();
		return this.submit(ctx, thinkingLevel, request, signal, undefined, binding);
	}

	private async submit(ctx: ExtensionToolContext, thinkingLevel: Thinking, request: Request, signal: AbortSignal | undefined, previous: Conversation | undefined, binding: Binding) {
		request = structuredClone(request);
		const { task, files = [], directories = [] } = request;
		const { modelRegistry } = ctx;
		const resolved = builtins.resolve(request, ctx, thinkingLevel);
		const { role, model, plan } = resolved;
		const taskId = plan.taskId ?? binding.taskId;
		if ((taskId && binding.independent) || (binding.nodeId && !taskId) || (binding.taskId && binding.taskId !== taskId))
			throw Error("Conflicting subagent task ownership");
		const { grants } = plan;
		thinkingLevel = resolved.thinking;
		// Registered roles share a profile. Drafts use Explorer budgets but Worker tools.
		const profile = resolved.capability === "draft" ? "worker" : role.profile;
		if (typeof modelRegistry.hasConfiguredAuth !== "function" || typeof modelRegistry.getAvailableOfType !== "function")
			throw new Error("Session requires a Pi ModelRegistry");
		const defaults = limits(role.profile, previous ? {} : undefined, profile);
		const { preset } = resolved;
		const budget = (key: "maxTokens" | "maxTurns" | "timeoutMs") => {
			const requested = request[key] ?? defaults[key];
			if (!Number.isSafeInteger(requested) || requested < 1) throw new Error(`Invalid ${key}`);
			return preset ? Math.min(requested, defaults[key], preset[key] ?? defaults[key]) : requested;
		};
		const maxTokens = budget("maxTokens"), maxTurns = budget("maxTurns"), timeoutMs = budget("timeoutMs");
		if (!Number.isSafeInteger(maxTokens) || maxTokens < 1) throw new Error("Invalid token budget");
		if (!model || !modelRegistry.streamSimple) throw new Error("No active Pi model runtime");
		if (previous && (`${model.provider}/${model.id}` !== previous.model || thinkingLevel !== previous.thinking)) throw new Error("Restore the original role configuration to resume this session");
		if (!task.trim() || task.length > 16000 || !Number.isInteger(maxTurns) || maxTurns < 1 || maxTurns > (role.profile === "analysis" ? 30 : 300) ||
			!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 600000) throw new Error("Invalid task or execution limits");
		signal?.throwIfAborted();
		if (this.closed) throw new Error("Subagent session closed");
		const queued = !!(previous && this.pending(previous.id).length) || [...this.runs.values()].filter(run => run.active && run.status !== "queued").length >= this.capacity.concurrency;
		if (queued && [...this.runs.values()].every(run => run.active) && this.runs.size >= this.capacity.maxRecords) {
			this.counters.rejected++;
			throw new Error("Subagent queue full");
		}
		for (const [id, old] of this.runs) {
			if (this.runs.size < this.capacity.maxRecords) break;
			if (!old.active && !old.waiters && (old.delivery === "delivered" || old.delivery === "collected")) {
				this.runs.delete(id);
				this.alerts.delete(id);
				if (this.book.list().some(item => item.runId === id) || ((old.validation || old.delivery !== "collected" || old.status !== "completed") && !this.archiveLog.get(id)?.checked)) this.archiveLog.set(id, this.checkpoint(old));
				else this.archiveLog.delete(id);
				this.counters.reclaimed++;
			}
		}
		if (this.runs.size >= this.capacity.maxRecords) {
			this.counters.rejected++;
			throw new Error("Subagent records full. Collect outstanding results with wait.");
		}
		const run = new Run(role.id, `${model.provider}/${model.id}`, changed => {
			if (changed.status === "completed") this.counters.completed++;
			const session = changed.agentId && this.conversations.get(changed.agentId);
			if (session) session.lastActivity = Date.now();
			if (changed.changes) {
				this.book.submit(changed.changes, changed.runId, changed.taskId);
				changed.changes = undefined;
			}
			if (!changed.active || (changed.agentId && (changed.status !== "running" || !changed.tool))) this.save();
			this.notify(changed.active ? undefined : changed.summary());
			if (!changed.active) {
				for (const wake of this.requestListeners) wake();
				this.scheduleDelivery();
				this.drain();
			}
		});
		run.taskId = taskId;
		run.executionId = binding.executionId;
		run.nodeId = binding.nodeId;
		run.independent = binding.independent;
		run.turnLimit = maxTurns;
		run.maxTokens = maxTokens;
		run.timeoutMs = timeoutMs;
		this.monitorRuns();
		const target = grants?.edit?.[0] ?? grants?.create?.[0] ?? files[0];
		run.panelTitle = request.panelTitle?.trim() || plan.title || target?.split(/[\\/]/).pop();
		const ownerId = ctx.sessionManager?.getSessionId();
		if (grants) run.intents = new Set([...(grants.edit ?? []), ...(grants.create ?? [])]);
		const conversation: Conversation | undefined = !role.resumable ? undefined : previous ?? {
			engine: "session", createdAt: run.createdAt, lastActivity: run.createdAt, tokens: 0,
			id: randomUUID(), owner: ownerId, cwd: ctx.cwd, model: run.model, thinking: thinkingLevel, history: [], reads: [],
			parentModel: ctx.model && `${ctx.model.provider}/${ctx.model.id}`,
			taskId,
			options: { role: request.role, excludeTools: request.excludeTools, input: request.input, panelTitle: run.panelTitle, files: [...files], directories: [...directories], maxTokens, maxTurns, timeoutMs },
		};
		this.runs.set(run.runId, run);
		if (conversation) {
			run.resumedFrom = conversation.lastRunId;
			conversation.lastRunId = run.runId;
			conversation.lastActivity = Date.now();
			run.agentId = conversation.id;
			this.conversations.set(conversation.id, conversation);
		}
		this.host?.started?.(run.summary());
		if (resolved.capability !== "workspace" && resolved.capability !== "candidate")
			run.requestOwner = { owner: ownerId, cwd: ctx.cwd, reads: conversation?.reads ?? [] };
		const selected = model;
		const resources = profile === "agent" || profile === "reviewer" ? this.host?.resources?.() : undefined;
		const start = async () => {
			this.alerts.delete(run.runId);
			run.begin(timeoutMs);
			this.save();
			this.counters.started++;
			this.counters.queueWaitMs += Math.max(0, run.startedAt! - run.createdAt);
			if (ctx.sessionManager?.getSessionId() !== ownerId) throw new Error("Parent session changed");
			if (queued) resolved.revalidate();
			this.store?.check();
			const prepared = await plan.prepare({
				resources,
				ctx, model: `${run.model}:${thinkingLevel}`, signal: run.controller.signal, runId: run.runId, reads: conversation?.reads,
				restored: !!conversation && this.restored.has(conversation.id),
				candidate: ref => this.book.get(ref),
				setWorker: worker => { run.worker = worker; },
				channel: () => this.channel(run),
			});
			enforceTools(resolved.capability, prepared.tools);
			prepared.tools = restrictTools(profile, prepared.tools, request.excludeTools);
			run.validation = prepared.validation;
			const { input } = prepared;
			run.controller.signal.throwIfAborted();
			if (ctx.sessionManager?.getSessionId() !== ownerId) throw new Error("Parent session changed");
			if (previous && (!ctx.model || `${ctx.model.provider}/${ctx.model.id}` !== (previous.parentModel ?? previous.model))) throw new Error("Parent model changed");
			const projection = conversation ?? (profile === "agent" ? {} : undefined);
			const agent = new Agent({
				sessionId: run.runId,
				steeringMode: "all",
				initialState: { systemPrompt: "", model: selected, thinkingLevel, messages: conversation?.history.slice() ?? [], tools: prepared.tools },
				streamFn: (m, context, options) => {
					run.controller.signal.throwIfAborted();
					return modelRegistry.streamSimple(m, context, options);
				},
				transformContext: projection ? contextTransform({
					conversation: projection, model: selected, settings: this.host?.settings?.(), signal: run.controller.signal, sessionId: run.runId,
					stream: (m, context, options) => modelRegistry.streamSimple(m, context, options),
					charge: usage => {
						const tokens = run.charge(usage, conversation);
						run.compactionTokens += tokens;
						return tokens;
					},
					exhausted: () => run.usage.total >= maxTokens,
					commit: () => { if (conversation) this.save(); },
					failed: () => { run.compactionFailed = true; },
				}) : undefined,
				finishTurn: ({ message }) => {
					run.turns++;
					const exhausted = run.turns >= maxTurns || run.usage.total >= maxTokens;
					run.accepting = !exhausted && (message.stopReason === "toolUse" || agent.hasQueuedMessages());
					if (conversation && message.stopReason === "toolUse" && !run.controller.signal.aborted) conversation.history = checkpoint(agent);
					if (conversation) this.save();
					this.notify();
					return exhausted ? { action: "end" } : undefined;
				},
			});
			const session = await createRestrictedSession(ctx, agent, prepared.prompt, run.controller.signal, profile);
			if (run.controller.signal.aborted || ctx.sessionManager?.getSessionId() !== ownerId) {
				session.dispose();
				throw new Error("Subagent session preparation interrupted");
			}
			if (role.profile === "reviewer" && plan.taskId) run.reviewActivity = new ReviewActivity();
			void run.execute(agent, JSON.stringify({ ...input, ...(run.additional.length ? { additional: run.additional } : {}) }), maxTurns, maxTokens, conversation, session)
				.catch(() => run.finish("failed", "Subagent execution failed"));
		};
		if (queued) {
			run.start = start;
			this.save();
			this.notify();
			return run.summary();
		}
		const cancel = () => run.stop("cancelled");
		signal?.addEventListener("abort", cancel, { once: true });
		try {
			await start();
		} catch (error) {
			// An immediate preparation error is returned to the caller instead of a run handle.
			if (!run.controller.signal.aborted) run.delivery = "collected";
			run.finish("failed", "Could not prepare subagent");
			if (!run.controller.signal.aborted) {
				if (!previous && conversation) this.close(conversation.id);
				throw error;
			}
		} finally {
			signal?.removeEventListener("abort", cancel);
		}
		return run.summary();
	}

	// Inspect retained output without claiming delivery or waiting for a run.
	panelDetail(id: string) {
		const run = this.runs.get(id);
		if (!run) return;
		const review = !!run.validation;
		return { ...this.inspect(id), waitingForReply: !!run.channel?.request && run.active,
			output: review ? undefined : run.output, review, changes: this.book.list().filter(item => item.runId === id) };
	}

	private get(id: string) {
		const run = this.runs.get(id);
		if (!run) throw new Error("Unknown subagent run");
		return run;
	}

	private persistence() { return this.readOnly ? "read-only" : this.persistenceFailed ? "failed" : this.store ? "local" : "memory"; }

	inspect(id: string) {
		const run = this.get(id);
		const lastActivityAt = run.finishedAt ?? run.lastActivityAt ?? run.startedAt ?? run.createdAt;
		const saved = this.archiveLog.get(id);
		const now = Date.now();
		const remaining = {
			turns: run.turnLimit === undefined ? undefined : Math.max(0, run.turnLimit - run.turns),
			tokens: run.maxTokens === undefined ? undefined : Math.max(0, run.maxTokens - run.usage.total),
			timeMs: run.timeoutMs === undefined ? undefined : Math.max(0, run.timeoutMs - (run.startedAt ? (run.finishedAt ?? now) - run.startedAt : 0)),
		};
		return { ...run.summary(), ...this.communication(run), lastActivityAt, persistence: this.persistence(), remaining,
			health: this.healthOf(run, now), failure: failure(run.summary()), progress: run.channel?.progress ?? saved?.progress,
			updates: run.channel?.updates ?? saved?.updates, history: run.channel?.history ?? saved?.history ?? [] };
	}

	attention(taskId?: string) {
		const needsAttention: { runId: string; reason: string; taskId?: string; candidateId?: string }[] = [];
		const candidates = this.book.list();
		const checkpoints = this.checkpoints();
		for (const item of checkpoints) {
			if (taskId && item.taskId !== taskId) continue;
			const run = this.runs.get(item.runId);
			if (item.checked && !run?.active) continue;
			const add = (reason: string) => needsAttention.push({ runId: item.runId, taskId: item.taskId, reason });
			if (run?.active) {
				const state = this.healthOf(run, Date.now());
				add(run.channel?.request ? "reply" : state === "stalled" && run.status === "queued" ? "queue_blocked" : state === "normal" ? run.status : state);
				if (run.channel?.urgent) add("urgent_update");
				if (item.updates?.some(update => ["unknown", "failed"].includes(update.delivery))) add("delivery_problem");
			} else {
				if (item.status !== "completed") add(item.status);
				else if (item.review) add("review_feedback");
				else if (item.delivery !== "collected") add(run ? "verify_result" : "reconcile_result");
			}
		}
		for (const candidate of candidates) {
			const task = candidate.taskId ?? checkpoints.find(entry => entry.runId === candidate.runId)?.taskId;
			if (candidate.status === "submitted" && (!taskId || taskId === task) && !this.applied.has(candidate.digest))
				needsAttention.push({ runId: candidate.runId, taskId: task, reason: "candidate", candidateId: candidate.id });
		}
		return { needsAttention, applicationPending: !!this.application, persistence: this.persistence() };
	}

	private applied = new Set<string>();
	reconcile(id: string) {
		this.requireWriter();
		const run = this.runs.get(id);
		const record = run ? this.checkpoint(run) : this.archiveLog.get(id);
		if (!record || run?.active || (run && !["delivered", "collected"].includes(run.delivery))) throw new Error("Collect the terminal result before reconciliation");
		if (run?.validation && run.status === "completed") {
			this.result(run);
			if (run.error) { this.save(); throw new Error(run.error); }
		}
		this.archiveLog.set(id, { ...record, checked: true });
		this.save();
		return { runId: id, checked: true, persistence: this.persistence() };
	}

	recovery() { return [...this.archiveLog.values()].filter(item => !this.runs.has(item.runId) && !item.checked); }

	reviewActivity(id: string) { return this.runs.get(id)?.reviewActivity?.view(); }

	list(taskId?: string) {
		let intents: ReturnType<SessionRuns["coordination"]>["intents"] | undefined;
		return [...this.runs.values()].filter(run => taskId === undefined || run.taskId === taskId).map(run => {
			const { history: _history, ...summary } = this.inspect(run.runId);
			return { ...summary, ...(run.intents && run.active ? { writeIntents: (intents ??= this.coordination().intents).filter(item => item.runs.includes(run.runId)) } : {}) };
		});
	}

	revoke(id: string) {
		this.requireWriter();
		const run = this.get(id);
		if (!run.active || !run.intents) throw new Error("No active Worker");
		run.stop("cancelled");
		return run.summary();
	}

	async apply(ctx: ExtensionToolContext, ref: Ref, signal: AbortSignal, recovery?: "inspect" | "acknowledge") {
		this.requireWriter();
		const store = this.store;
		if (!store || this.applying) throw new Error("Application requires an idle, persistent owner");
		if (!!this.application !== !!recovery || (this.application && this.application.digest !== ref.digest)) throw new Error("Inspect the matching recovery journal first");
		const candidate = this.book.get(ref);
		const controller = this.applying = new AbortController();
		try {
			const outcome = await applyCandidate(ctx, candidate, AbortSignal.any([signal, controller.signal]), journal => {
				const copy = structuredClone(journal);
				store.save({ ...this.snapshot(), application: copy });
				this.application = copy;
			}, recovery, () => { this.requireWriter(); store.check(); });
			if (outcome.status === "applied" || outcome.status === "already_applied") {
				this.applied.add(candidate.digest);
				this.save();
			}
			return outcome;
		} finally { this.applying = undefined; }
	}

	coordination() {
		const writers = new Map<string, string[]>();
		for (const run of this.runs.values()) if (run.active && run.intents) {
			for (const file of run.intents) writers.set(file, [...(writers.get(file) ?? []), run.runId]);
		}
		return { intents: [...writers].map(([file, runs]) => ({ file, runs, overlap: runs.length > 1 })), conflicts: this.book.conflicts() };
	}

	physical(ctx: ExtensionToolContext, ref: Ref, include: string[], check: string | undefined, signal: AbortSignal) {
		return physicalCheck(ctx, () => { this.requireWriter(); return this.book.get(ref); }, include, check, signal);
	}

	async merge(ctx: ExtensionToolContext, ref: Ref, signal: AbortSignal) {
		this.requireWriter();
		const source = this.book.get(ref);
		const merged = await mergeCandidate(ctx, source, signal);
		this.requireWriter();
		if (this.application || this.applying || this.book.get(source).status !== "submitted") throw new Error("Stale merge source");
		const next = new ChangeBook(this.book.snapshot());
		next.submit(merged, `merge:${source.digest}`, source.taskId ?? this.runs.get(source.runId)?.taskId ?? this.archiveLog.get(source.runId)?.taskId);
		this.store?.save({ ...this.snapshot(), changes: next.snapshot() });
		this.book = next;
		return next.list().find(item => item.id === merged.id);
	}

	journal() { return structuredClone(this.application); }

	changes(ref?: Ref) { return ref ? this.book.get(ref) : this.book.list(); }

	updateChanges(action: "reject" | "revise" | "discard", ref: Ref, source?: Ref) {
		this.requireWriter();
		if (this.application || this.applying) throw new Error("Resolve current application first");
		const next = new ChangeBook(this.book.snapshot());
		next.update(action, ref, source);
		this.store?.save({ ...this.snapshot(), changes: next.snapshot() });
		this.book = next;
		return next.list();
	}

	draft(id: string) {
		const item = this.book.list().find(entry => entry.runId === id);
		if (item) return this.book.get(item);
		return this.runs.get(id)?.worker?.diff();
	}

	async interruptRuns(ids: Set<string>) {
		this.requireWriter();
		const selected = [...this.runs.values()].filter(run => ids.has(run.runId));
		// Fence the entire group before finish() can drain the queue or schedule a follow-up.
		for (const run of selected) run.muted = true;
		for (const run of selected) if (run.active) run.stop(run.status === "queued" ? "cancelled" : "interrupted");
		const deadline = Date.now() + 3000;
		while (selected.some(run => run.active) && Date.now() < deadline)
			await new Promise(resolve => setTimeout(resolve, 25));
		this.save();
		return selected.map(run => run.summary());
	}

	cancel(id: string) {
		this.requireWriter();
		const run = this.get(id);
		run.stop("cancelled");
		return run.summary();
	}

	async wait(id: string, signal?: AbortSignal) {
		const reply = await this.waitGroup([id], "all", signal);
		return reply.status === "results" ? reply.results[0] : { ...reply, waitingOn: id };
	}

	async waitGroup(ids: string[], mode: "any" | "all", signal?: AbortSignal) {
		this.requireWriter();
		if (!ids.length || new Set(ids).size !== ids.length) throw new Error("Specify distinct run IDs");
		const targets = ids.map(id => this.get(id));
		const owned = new Set(targets);
		const ready = () => mode === "all" ? targets.every(run => !run.active) : targets.some(run => !run.active);
		const blocked = () => targets.find(run => run.active && run.channel?.request) ?? [...this.runs.values()].find(item =>
			item.active && !item.waiters && item.channel?.request) ?? [...this.runs.values()].find(item =>
			item.active && (owned.has(item) || !item.waiters) && item.channel?.urgent);
		signal?.throwIfAborted();
		for (const run of targets) run.waiters++;
		try {
			while (!ready()) {
				const pending = blocked();
				if (pending) {
					pending.channel!.claim();
					this.save();
					return { ...this.communication(pending), status: pending.channel!.request ? "waiting_for_reply" as const : "attention" as const,
						waitingOn: ids, mode, output: undefined };
				}
				let wake!: () => void;
				let interrupt!: () => void;
				await new Promise<void>((resolve, reject) => {
					wake = () => { if (ready() || blocked()) resolve(); };
					interrupt = () => reject(new Error("Wait interrupted"));
					this.requestListeners.add(wake);
					signal?.addEventListener("abort", interrupt, { once: true });
				}).finally(() => {
					this.requestListeners.delete(wake);
					signal?.removeEventListener("abort", interrupt);
				});
				signal?.throwIfAborted();
			}
			signal?.throwIfAborted();
			const completed = mode === "any" ? [targets.find(run => !run.active)!] : targets;
			if (this.closed && completed.some(run => run.status !== "cancelled")) throw new Error("Subagent session closed");
			const results = completed.map(run => {
				run.channel?.claim();
				run.delivery = "collected";
				run.settledDeliveryAt ??= Date.now();
				return this.result(run);
			});
			this.save();
			return { status: "results" as const, results, remaining: targets.filter(run => !completed.includes(run)).map(run => run.runId) };
		} finally {
			for (const run of targets) run.waiters--;
			if (targets.some(run => !run.waiters && run.active && (run.channel?.request || run.channel?.urgent))) {
				for (const wake of this.requestListeners) wake();
			}
			this.scheduleDelivery();
		}
	}

	private result(run: Run) {
		if (run.validation && run.status === "completed") {
			try { run.validation.check(); }
			catch {
				run.status = "failed";
				this.archiveLog.delete(run.runId);
				run.error = "Review invalidated by drift";
				run.output = undefined;
				this.notify();
			}
		}
		return { ...run.summary(), changeSet: this.book.list().find(item => item.runId === run.runId), progress: run.channel?.progress ?? this.archiveLog.get(run.runId)?.progress, updates: run.channel?.updates ?? this.archiveLog.get(run.runId)?.updates, output: run.output };
	}

	shutdown() {
		this.applying?.abort();
		this.save();
		this.closed = true;
		this.store?.close?.();
		clearInterval(this.monitor);
		clearTimeout(this.deliveryTimer);
		for (const timer of this.receipts.values()) clearTimeout(timer);
		this.receipts.clear();
		this.host = undefined;
		this.observer = undefined;
		if (!this.readOnly) for (const run of this.runs.values()) run.stop("cancelled");
		this.frozenStats = undefined;
		this.archived.clear();
		this.conversations.clear();
		this.runs.clear();
	}
}
