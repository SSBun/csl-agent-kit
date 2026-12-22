import { createRequire } from "node:module";
import { getSelectListTheme, type ExtensionContext, type Theme } from "@earendil-works/pi-coding-agent";
import { Editor, getKeybindings, type AutocompleteItem, type KeybindingsManager, type OverlayHandle, type TUI, type TuiMouseEvent } from "@earendil-works/pi-tui";

import { guardCycles, type GuardCycles } from "./guard-cycles.ts";
import type { GuardDisplay } from "./guard-state.ts";
import { guardBadge, guardProgress, guardSignal, statusLine, type GuardSignal, type GuardCriterion } from "./guard-presentation.ts";
import { guardOverlayOptions, GuardOverlay, type GuardOverlayContent } from "./guard-overlay.ts";

import { guardHistoryMessages, type GuardMessage, type GuardHistoryItem } from "./guard-messages.ts";
import { selectGuardModel, type GuardModelSettings } from "./guard-model.ts";

const require = createRequire(import.meta.url);
const clean: (text: unknown, max?: number) => string = require("../../bin/guards/runtime.js").clean;
const closeCommands = new Set(["/detach", "/back", "/guard detach", "/guard back"]);
const chatCommands: (AutocompleteItem & { parameter?: string })[] = [
	{ value: "/model", label: "/model", description: "Select this Guard's model and thinking level" },
	{ value: "/send", label: "/send", description: "Dispatch an instruction to the idle target session", parameter: "<instruction>" },
	{ value: "/cancel-dispatch", label: "/cancel-dispatch", description: "Cancel an instruction that is waiting to be sent" },
	{ value: "/check", label: "/check", description: "Check the target's public status" },
	{ value: "/status", label: "/status", description: "Show status and saved configuration" },
	{ value: "/deliveries", label: "/deliveries", description: "Inspect unconfirmed deliveries and target evidence" },
	{ value: "/review-deliveries", label: "/review-deliveries", description: "Review the choices for old deliveries" },
	{ value: "/resolve", label: "/resolve", description: "Resolve a delivery after checking its evidence", parameter: "<delivery-id> [confirm]" },
	{ value: "/clean", label: "/clean", description: "Stop tracking all unconfirmed deliveries for this Guard" },
	{ value: "/start", label: "/start", description: "Start the configured supervision round" },
	{ value: "/schedule", label: "/schedule", description: "Change the check schedule", parameter: '<JSON, e.g. {"intervalSeconds":120}>' },
	{ value: "/configure", label: "/configure", description: "Update role, goal, responsibilities or completion criteria", parameter: "<configuration JSON>" },
	{ value: "/resume", label: "/resume", description: "Resume automatic supervision" },
	{ value: "/restart", label: "/restart", description: "Restart the Guard process and keep its session" },
	{ value: "/pause", label: "/pause", description: "Pause automatic supervision; keep chat available" },
	{ value: "/stop", label: "/stop", description: "Stop the Guard process" },
	{ value: "/back", label: "/back", description: "Return to the main session" },
	{ value: "/detach", label: "/detach", description: "Close the overlay" },
];
type ViewerState = GuardDisplay & { phase: string; writable: boolean; controller: boolean; canStartNewSupervision?: boolean; deliveryReview?: boolean };
type Viewer = { submit(text: string): Promise<{ inputId?: string } | undefined>; setModel(settings: GuardModelSettings): Promise<unknown>; clearIntent(): boolean; close(): void };
type PublicEvent = {
	seq: number;
	at: number;
	kind: string;
	value: string | { action?: string; evidence?: string; reason?: string; phase?: string; status?: string; detail?: string };
};
type Snapshot = {
	name?: string;
	phase?: string;
	role?: string;
	goal?: string;
	responsibilities?: string[];
	completionCriteria?: string[];
	schedule?: { intervalSeconds?: number; cron?: string; timeZone?: string };
	nextWakeAt?: number | null;
	targetPhase?: string | null;
	reviewingGoal?: boolean;
	goalProgress?: { excerpt?: string } | null;
	error?: string | null;
	targetSessionId?: string;
	lastAction?: string;
	goalMode?: "single" | "scheduled";
	batch?: string | null;
	reportedUnits?: number | null;
	execution?: {
		startedAt?: number;
		criteria?: GuardCriterion[]; sleeping?: boolean; wakeAt?: number | null; timerAt?: number | null;
		retryReason?: string | null; detail?: string; events?: { id: string; at: number; message: string }[];
	};
	dispatchHooks?: string[];
	model?: GuardModelSettings["model"];
	thinkingLevel?: GuardModelSettings["thinkingLevel"];
	setupRequired?: boolean;
	inputReceipts?: { state: string }[];
	chatActivity?: { stage: "queued" | "thinking" | "tool" | "replying"; tool?: string } | null;
	events?: PublicEvent[];
};

const idleState = { status: "idle", phase: "connecting", writable: false, controller: false } as const;

type ChatAttachment = { change(): void; close(): void; chooseModel(): Promise<void> };

export class GuardChatSession {
	readonly activity = new Map<number, { at: number; text: string }>();
	state: ViewerState = { ...idleState };
	cycles?: GuardCycles;
	metadata: Snapshot = {};
	viewer?: Viewer;
	draft = "";
	unfinishedInput?: GuardMessage;
	private messages: GuardMessage[] = [];
	private submissions: GuardMessage[] = [];
	private transitions: GuardMessage[] = [];
	private lastSignal?: GuardSignal;
	connectionNotice?: GuardSignal;

	private transition(signal: GuardSignal, detail?: string): void {
		const row = statusLine(signal, detail && clean(detail, 500));
		const previous = this.transitions.at(-1);
		if (this.lastSignal === signal && previous?.text === row.text) return;
		this.lastSignal = signal;
		this.transitions = [...this.transitions.slice(-39), row];
		this.noticeOpen = false;
		this.attachment?.change();
	}

	private notices: GuardMessage[] = [];
	private noticeOpen = false;
	private intentState: { pending?: unknown; recentTurns: { user: string; guard: string }[] } = { recentTurns: [] };
	private attachment?: ChatAttachment;
	private connection?: AbortController;
	private dispatchPending = false;

	constructor(private targetId: string, private guardId?: string) {
		if (guardId) return;
		this.state.phase = "idle";
		this.append("No Guard deployed. Close this overlay and run /guard create to configure one.");
	}

	get connectionSignal(): AbortSignal | undefined { return this.connection?.signal; }

	get conversation(): GuardMessage[] {
		const events: GuardMessage[] = this.metadata.execution?.events?.map(event => ({
			author: "Event processing", kind: "system", text: `${new Date(event.at).toLocaleTimeString("en-GB")} · ${event.message}`, at: event.at,
		})) || [];
		return [...this.messages, ...this.submissions, ...this.transitions, ...this.notices, ...events].sort((a, b) => (a.at || 0) - (b.at || 0));
	}

	attach(attachment: ChatAttachment): () => void {
		this.attachment = attachment;
		this.connect();
		return () => {
			if (this.attachment !== attachment) return;
			this.attachment = undefined;
			this.noticeOpen = false;
			if (!this.unfinishedInput && this.viewer?.clearIntent()) this.append("The earlier proposal expired when the overlay closed. Ask again to get a new proposal.");
			this.releaseConnectionWhenIdle();
		};
	}

	interrupt(): void {
		this.intentState.pending = undefined;
		if (this.unfinishedInput) {
			this.unfinishedInput.status = "CANCELLED";
			this.unfinishedInput = undefined;
			this.append("Guard control interrupted the pending chat request.");
		}
		this.disconnect();
		if (this.attachment) this.connect();
	}

	dispose(): void {
		const attachment = this.attachment;
		this.attachment = undefined;
		this.unfinishedInput = undefined;
		this.intentState.pending = undefined;
		this.disconnect();
		attachment?.close();
	}

	private releaseConnectionWhenIdle(): void {
		// The daemon owns chat after it returns an input receipt. Confirmed queued dispatches still require this writer.
		if (!this.attachment && !this.unfinishedInput && !this.dispatchPending) this.disconnect();
	}

	private disconnect(): void {
		const connection = this.connection;
		this.connection = undefined;
		this.viewer = undefined;
		this.dispatchPending = false;
		this.state = { ...this.state, writable: false, controller: false };
		this.metadata.chatActivity = null;
		connection?.abort();
	}

	private connect(): void {
		if (!this.guardId || this.connection) return;
		const connection = new AbortController();
		this.connection = connection;
		this.connectionNotice = undefined;
		const current = () => this.connection === connection;
		const { main } = require("../../bin/guards/client.js");
		void main(this.targetId, this.guardId, {
			input: false, block: null, history: true, compact: true, intentMode: true, configurationPanel: true,
			intentState: this.intentState, signal: connection.signal,
			closeOverlay: () => { if (current()) this.attachment?.close(); },
			onDispatchPending: (pending: boolean) => {
				if (!current()) return;
				this.dispatchPending = pending;
				this.releaseConnectionWhenIdle();
			},
			onChooseModel: () => {
				if (!this.attachment || !current()) throw new Error("Open the Guard chat to choose a model.");
				return this.attachment.chooseModel();
			},
			onMetadata: (snapshot: Snapshot) => {
				if (!current()) return;
				if (snapshot.phase && !["connecting", "reconnecting"].includes(snapshot.phase)) this.connectionNotice = undefined;
				this.updateMetadata(snapshot);
			},
			onActivity: (event: PublicEvent) => { if (current() && this.recordActivity(event)) this.attachment?.change(); },
			print: (text: string) => { if (current()) this.append(text); },
			onHistory: (history: GuardHistoryItem[]) => {
				if (!current()) return;
				const streaming = !!this.metadata.chatActivity || ["thinking", "tool_running"].includes(this.state.phase);
				this.messages = guardHistoryMessages(history, streaming);
				this.removeEchoes();
				this.noticeOpen = false;
				this.attachment?.change();
			},
			onMessage: (event: Parameters<GuardChatSession["receiveMessage"]>[0]) => { if (current()) this.receiveMessage(event); },
			onConnection: (signal: GuardSignal, detail?: string) => {
				if (!current()) return;
				this.connectionNotice = signal === "Restored" ? undefined : signal;
				this.transition(signal, detail);
			},
			onSnapshot: (snapshot: Snapshot) => {
				if (current()) this.connectionNotice = undefined;
				if (current() && snapshot.inputReceipts?.some(input => input.state === "unknown")) this.append("Some input results are unconfirmed. Check history before submitting again.\n");
			},
			onState: (state: ViewerState) => {
				if (!current()) return;
				this.state = state;
				if (!this.connectionNotice && !["connecting", "reconnecting"].includes(state.phase)) {
					const heading = GuardChat.goalStatus(state, this.metadata);
					const signal = guardSignal(heading.status, state.status);
					if (signal !== this.lastSignal) {
						if (signal === "Configuring") this.lastSignal = signal;
						else this.transition(signal, signal === "Scheduled" && this.metadata.nextWakeAt
							? new Date(this.metadata.nextWakeAt).toLocaleString() : undefined);
					}
				}
				this.attachment?.change();
			},
			onClose: () => {
				if (!current()) return;
				this.disconnect();
				this.attachment?.close();
			},
		}).then((viewer: Viewer) => {
			if (!current()) { viewer.close(); return; }
			this.viewer = viewer;
			this.attachment?.change();
		}).catch((error: Error) => {
			if (!current()) return;
			this.disconnect();
			this.state = { ...this.state, phase: "disconnected", detail: error.message };
			this.connectionNotice = "Disconnected";
			this.transition("Disconnected", error.message);
		});
	}

	updateMetadata({ events, ...metadata }: Snapshot): void {
		this.metadata = { ...this.metadata, ...metadata };
		if (this.guardId && metadata.execution?.startedAt) {
			this.cycles = guardCycles(this.targetId, this.guardId, metadata.execution.startedAt);
		} else if ("execution" in metadata) this.cycles = undefined;
		for (const event of events || []) this.recordActivity(event);
		this.attachment?.change();
	}

	private removeEchoes(): void {
		const saved = new Set(this.messages.map(message => message.inputId).filter(Boolean));
		this.submissions = this.submissions.filter(message => !saved.has(message.inputId));
	}

	async submit(text: string): Promise<void> {
		if (!this.viewer || this.unfinishedInput) return;
		const message: GuardMessage = { author: "You", text, status: "PENDING", at: Date.now() };
		this.unfinishedInput = message;
		this.submissions.push(message);
		this.submissions = this.submissions.slice(-24);
		this.noticeOpen = false;
		this.attachment?.change();
		try {
			const receipt = await this.viewer.submit(text);
			if (this.unfinishedInput !== message) return;
			message.inputId = receipt?.inputId;
			message.status = undefined;
			this.removeEchoes();
		} catch (error) {
			if (this.unfinishedInput !== message) return;
			message.status = "ERROR";
			throw error;
		} finally {
			if (this.unfinishedInput === message) {
				this.unfinishedInput = undefined;
				this.releaseConnectionWhenIdle();
				this.attachment?.change();
			}
		}
	}

	private recordActivity({ seq, at, kind, value }: PublicEvent): boolean {
		if (this.activity.has(seq)) return false;
		let text: string | undefined;
		if (kind === "error" && typeof value === "string") text = `Error: ${value}`;
		else if (typeof value === "object" && value) {
			if (kind === "state") text = [`Status: ${value.status || value.phase}`, value.detail].filter(Boolean).join(" · ");
			else if (kind === "run") text = `Guard turn started${value.reason ? ` (${value.reason})` : ""}.`;
			else if (kind === "report") text = [`Report${value.action ? ` (${value.action})` : ""}`, value.evidence].filter(Boolean).join(": ");
			else if (kind === "configuration") text = "Guard configuration updated.";
		}
		if (!text) return false;
		this.activity.set(seq, { at, text: clean(text, 2000) });
		if (this.activity.size > 100) this.activity.delete(Math.min(...this.activity.keys()));
		return true;
	}

	append(text: string): void {
		if (!text.trim()) return;
		const value = clean(text, 12000);
		const previous = this.notices.at(-1);
		if (this.noticeOpen && previous) previous.text = (previous.text + value).slice(-12000);
		else this.notices.push({ author: "System", kind: "system", text: value, at: Date.now() });
		this.notices.at(-1)!.at = Date.now();
		this.notices = this.notices.slice(-8);
		this.noticeOpen = true;
		this.attachment?.change();
	}

	private receiveMessage(event: { kind: string; text?: string; value?: { name?: string; id?: string; state?: string; arguments?: string; output?: string; action?: string; evidence?: string } }): void {
		this.noticeOpen = false;
		if (event.kind === "text") {
			const last = this.messages.at(-1);
			if (last?.author === "Guard" && !last.kind && last.status === "STREAMING") last.text = (last.text + clean(event.text, 12000)).slice(-24000);
			else this.messages.push({ author: "Guard", status: "STREAMING", text: clean(event.text, 12000), at: Date.now() });
		} else if (event.kind === "tool") {
			const value = event.value || {}, name = clean(value.name || "Tool", 200), running = value.state === "running";
			if (running) {
				const previous = this.messages.at(-1);
				if (previous?.author === "Guard" && previous.status === "STREAMING") {
					previous.intermediate = true;
					previous.status = undefined;
				}
			} else {
				const call = [...this.messages].reverse().find(message => message.author === name && message.status === "RUNNING" && (!value.id || message.meta === value.id));
				if (call) call.status = value.state === "error" ? "FAILED" : "FINISHED";
			}
			this.messages.push({ author: name, kind: name.startsWith("mcp") ? "mcp" : running ? "tool-call" : "tool-result", status: running ? "RUNNING" : value.state === "error" ? "ERROR" : "FINISHED", text: running ? "Executing tool" : value.state === "error" ? "Tool failed. Expand details to view its output." : "Tool output", detail: clean(running ? value.arguments : value.output, 4000), meta: value.id, at: Date.now() });
		} else if (event.kind === "report") {
			this.messages.push({ author: "Guard report", kind: "summary", finalResponse: true, status: event.value?.action?.toUpperCase(), text: clean(event.value?.evidence, 4000), at: Date.now() });
		} else if (event.kind === "error") {
			this.notices.push({ author: "Guard", kind: "error", status: "ERROR", text: clean(event.text, 4000), at: Date.now() });
			this.notices = this.notices.slice(-8);
		}
		this.messages = this.messages.slice(-100);
		this.attachment?.change();
	}

}

export class GuardChat {
	readonly capturesViewportInput = true;
	private editor: Editor;
	private overlay: GuardOverlay;
	private removeAttachment?: () => void;
	private modelDialog = new AbortController();
	private more = false;
	private disposed = false;
	private finished = false;
	private countdown?: ReturnType<typeof setInterval>;
	private selectingModel = false;

	constructor(private tui: TUI, private theme: Theme, private keys: KeybindingsManager, private done: () => void,
		private signal: AbortSignal, private session: GuardChatSession,
		private chooseModel?: (current: Partial<GuardModelSettings> | undefined, signal: AbortSignal) => Promise<GuardModelSettings | undefined>) {
		this.editor = new Editor(tui, { borderColor: line => theme.fg("borderMuted", line), selectList: getSelectListTheme() }, { paddingX: 0 });
		this.overlay = new GuardOverlay(tui, theme, keys, this.editor, () => this.overlayContent(), this.close, prefix => {
			if (!this.viewer || !/^\/[a-z-]*$/.test(prefix)) return [];
			const { writable, controller, canStartNewSupervision } = this.state;
			const available: Record<string, boolean> = {
				"/model": writable && !!this.chooseModel,
				"/send": writable && controller,
				"/cancel-dispatch": controller,
				"/check": writable || controller,
				"/deliveries": controller,
				"/review-deliveries": controller,
				"/resolve": controller,
				"/clean": controller,
				"/start": (writable || controller) && (this.metadata.setupRequired === true || !!canStartNewSupervision),
				"/schedule": writable,
				"/configure": writable,
				"/resume": controller,
				"/restart": controller,
				"/pause": controller,
				"/stop": controller,
			};
			return chatCommands.filter(({ value }) => value.startsWith(prefix) && available[value] !== false)
				.map(({ value, parameter, description }) => ({ name: value, hint: description ?? "", value: parameter ? `${value} ` : value }));
		}, true);
		this.editor.setText(session.draft);
		this.editor.onChange = () => { this.overlay.resetCompletion(); session.draft = this.editor.getExpandedText(); this.tui.requestRender(); };
		this.refresh();
		this.editor.onSubmit = text => this.submit(text);
		if (signal.aborted) { this.close(); return; }
		this.signal.addEventListener("abort", this.close, { once: true });
		this.removeAttachment = session.attach({ change: this.refresh, close: this.close, chooseModel: () => this.changeModel() });
	}

	get focused(): boolean { return this.overlay.focused; }
	set focused(value: boolean) { this.overlay.focused = value; }
	private get viewer() { return this.session.viewer; }
	private get state() { return this.session.state; }
	private get metadata() { return this.session.metadata; }
	private get modelSettings() { return { model: this.metadata.model, thinkingLevel: this.metadata.thinkingLevel }; }
	private get unfinishedInput() { return this.session.unfinishedInput || this.selectingModel; }

	private refresh = (): void => {
		if (this.disposed) return;
		if (this.metadata.nextWakeAt && this.state.status === "monitoring") {
			this.countdown ??= setInterval(() => this.tui.requestRender(), 1000);
		} else {
			clearInterval(this.countdown);
			this.countdown = undefined;
		}
		this.editor.disableSubmit = !this.viewer || !(this.state.writable || this.state.controller) || !!this.unfinishedInput;
		this.tui.requestRender();
	};

	private submit(text: string): void {
		const command = text.trim();
		if (!command) return;
		if (closeCommands.has(command)) { this.close(); return; }
		if (!this.viewer || this.unfinishedInput) return;
		this.overlay.showConversation("end");
		const operation = command === "/model" ? this.changeModel() : this.session.submit(text);
		void operation.then(() => {
			if (!this.disposed) this.editor.addToHistory(text);
		}).catch(() => {
			if (!this.disposed && !this.editor.getExpandedText()) this.editor.setText(text);
		});
	}

	private async changeModel(): Promise<void> {
		this.selectingModel = true;
		this.refresh();
		try {
			const viewer = this.viewer, connection = this.session.connectionSignal;
			if (!viewer || !connection || !this.state.writable || !this.chooseModel) throw new Error("Select a model in a connected, writable Guard overlay.");
			viewer.clearIntent();
			const selection = AbortSignal.any([connection, this.modelDialog.signal]);
			const settings = await this.chooseModel(this.modelSettings, selection);
			if (!settings || selection.aborted) return;
			await viewer.setModel(settings);
			this.session.updateMetadata(settings);
			this.session.append(`\nGuard model updated: ${settings.model.provider}/${settings.model.id} · ${settings.thinkingLevel}.\n`);
		} catch (error) {
			this.session.append(`\nModel update unconfirmed: ${(error as Error).message}. Check the current configuration before retrying.\n`);
			throw error;
		}
	}


	close = (): void => {
		if (this.finished) return;
		this.finished = true;
		this.dispose();
		this.done();
	};

	dispose(): void {
		if (this.disposed) return;
		this.disposed = true;
		clearInterval(this.countdown);
		this.signal.removeEventListener("abort", this.close);
		this.modelDialog.abort();
		this.removeAttachment?.();
	}

	handleInput(data: string): void {
		if (this.unfinishedInput && this.keys.matches(data, "tui.input.submit")) {
			const draft = this.editor.getText().trim();
			if (closeCommands.has(draft)) { this.close(); return; }
			this.session.append("\nThe previous request is still pending. Your current draft was not sent.\n");
			return;
		}
		this.overlay.handleInput(data);
	}

	handleMouse(event: TuiMouseEvent) { return this.overlay.handleMouse(event); }
	render(width: number): string[] { return this.overlay.render(width); }
	invalidate(): void { this.overlay.invalidate(); }

	static goalStatus(state: ViewerState, metadata: Snapshot, notice?: GuardSignal): Pick<GuardOverlayContent, "status" | "tone" | "now" | "next"> {
		const { status, phase, detail, deliveryReview } = state;
		const { error, targetPhase, reviewingGoal, execution, nextWakeAt } = metadata;
		if (notice) return { status: notice, tone: notice === "Starting" ? "neutral" : "warning",
			now: notice === "Starting" ? "Starting Guard…" : notice === "Reconnecting" ? "Reconnecting to Guard…" : "Check the connection details in Chat." };
		const result = { status: "", tone: "active" } as const;
		if (["connecting", "starting", "disconnected", "reconnecting"].includes(phase) && status !== "need_attention") {
			return { ...result, status: phase === "starting" ? "Starting" : phase === "disconnected" ? "Disconnected" : "Connecting", tone: "neutral", now: detail || "Connecting to Guard." };
		}
		if (status === "completed") return { ...result, now: "Guard verified the goal.", next: "Open Progress to review the evidence." };
		if (status === "need_attention") return {
			...result, status: targetPhase === "waiting_user" ? "Needs approval" : "Needs attention", tone: "warning", now: detail || error || "Supervision is blocked.",
			next: targetPhase === "waiting_user" ? "Review the request in the main session."
				: phase === "disconnected" || phase === "stopped" ? "Resolve the issue and restart Guard."
					: "Resolve the blocker, then resume supervision.",
		};
		if (phase === "paused" || phase === "stopped") return {
			...result, status: phase === "paused" ? "Paused" : "Stopped", tone: "neutral", now: phase === "paused" ? "Supervision paused." : "Guard stopped.", next: "Resume when ready.",
		};
		if (status === "configuring") return { ...result, tone: "warning", now: "Guard is waiting for a goal.", next: "Describe the desired result in chat." };
		if (status === "idle") return { ...result, status: "Ready", tone: "neutral", now: "Ready to start.", next: "Start supervision." };
		if (targetPhase === "waiting_user") return { ...result, status: "Needs approval", tone: "warning", now: "The main session is waiting for approval.", next: "Review the request in the main session." };
		if (deliveryReview) return { ...result, status: "Needs attention", tone: "warning", now: "A prior delivery needs review.", next: "Open Deliveries to review the receipt." };
		if (reviewingGoal) return { ...result, status: "Reviewing", now: "Guard is reviewing the result and evidence.", next: "Guard decides whether to continue, finish, or report a blocker." };
		const seconds = nextWakeAt ? Math.ceil((nextWakeAt - Date.now()) / 1000) : 0;
		const wake = nextWakeAt ? `${seconds > 0 ? `in ${seconds}s` : "due"} · ${new Date(nextWakeAt).toLocaleString()}` : "";
		if (execution?.sleeping && !execution.retryReason && wake) return { ...result, status: "Scheduled", now: "Waiting for the next scheduled task.", next: `Next batch ${wake}` };
		if (targetPhase === "running") return { ...result, now: "The main agent is working.", next: "Guard reviews the result when the main agent stops." };
		if (execution?.retryReason && execution.wakeAt && wake) return {
			...result, status: "Retrying", now: execution.detail || detail || "Waiting to reassess the goal.",
			next: `${nextWakeAt === execution.timerAt ? "Scheduled check" : "Retry"} ${wake}`,
		};
		return { ...result, now: detail || "Waiting for a main-session event.", next: wake ? `Scheduled check ${wake}` : "Review the next main-session result." };
	}

	private messageProgress(): string | undefined {
		if (this.session.unfinishedInput) return "Guard is processing your message…";
		const activity = this.metadata.chatActivity;
		switch (activity?.stage) {
			case "queued": return "Message queued…";
			case "thinking": return "Guard is thinking…";
			case "tool": return activity.tool ? `Guard is running ${activity.tool}…` : "Guard is running a tool…";
			case "replying": return "Guard is replying…";
		}
	}

	private overlayContent(): GuardOverlayContent {
		const { status, phase, controller, writable, deliveryReview } = this.state;
		const metadata = this.metadata, schedule = metadata.schedule;
		const plan = metadata.goalMode !== "scheduled" && !metadata.dispatchHooks?.includes("timer") ? "On target events"
			: schedule?.intervalSeconds ? `After ${schedule.intervalSeconds}s` : schedule?.cron ? `${schedule.cron} (${schedule.timeZone || "UTC"})` : "Not configured";
		const heading = GuardChat.goalStatus(this.state, metadata, this.session.connectionNotice);
		const model = this.modelSettings?.model;
		const modelLabel = model ? `${model.provider} / ${model.id}` : "Not available";
		const thinking = this.modelSettings?.thinkingLevel || "—";
		const line = (value: unknown, max: number) => clean(value, max).replace(/[\r\n]/g, " ");
		const list = (items?: string[]) => items?.length ? items.map(item => `- ${clean(item, 2000)}`).join("\n") : "Not configured";
		const action = (command: string, enabled: boolean) => enabled ? () => {
			if (!this.unfinishedInput && !this.editor.getExpandedText().trim()) this.submit(command);
		} : undefined;
		const canSend = !!this.viewer && !this.unfinishedInput && !this.editor.getExpandedText().trim();
		const showReturn = metadata.targetPhase === "waiting_user" || status === "need_attention";
		const primary = status === "completed" ? { label: "Start new goal", action: action("/start", canSend && (writable || controller)) }
			: status === "monitoring" ? { label: "Pause", action: action("/pause", canSend && controller) }
				: status === "idle" && metadata.setupRequired ? { label: "Start", action: action("/start", canSend && controller) }
					: { label: "Resume", action: action("/resume", canSend && controller) };
		const controls: GuardOverlayContent["controls"] = [[
			...(showReturn ? [{ label: "Return to main", color: "warning" as const, action: this.close }] : []),
			...(status === "configuring" ? [] : [primary]),
			...(status === "completed" ? [{ label: "Evidence", action: () => this.overlay.openTab(1) }] : []),
			{ label: "Settings", action: () => this.overlay.openTab(3) },
			{ label: this.more ? "Less" : "More", action: controller ? () => { this.more = !this.more; this.tui.requestRender(); } : undefined },
		]];
		if (this.more && controller) controls.push([
			{ label: "Check", action: action("/check", canSend && (writable || controller)) },
			{ label: "Stop", color: "error", action: action("/stop", canSend && phase !== "stopped") },
			{ label: "Restart", action: action("/restart", canSend) },
			{ label: "Deliveries", action: action("/deliveries", canSend) },
		]);
		if (deliveryReview && controller) controls.push([
			{ label: "Ignore old deliveries", action: action("忽略旧投递", canSend) },
			{ label: "Continue review", action: action("继续处理旧投递", canSend) },
		]);
		const activity = [...this.session.activity.values(), ...(metadata.execution?.events || []).map(event => ({ at: event.at, text: event.message }))]
			.sort((a, b) => b.at - a.at).map(event => `${new Date(event.at).toLocaleTimeString("en-GB")} · ${event.text}`);
		if (metadata.goalProgress?.excerpt) activity.unshift(`**Verified progress**\n\n${clean(metadata.goalProgress.excerpt, 600)}`);
		if (metadata.lastAction) activity.unshift(`**Last recorded action**\n\n${clean(metadata.lastAction, 4000)}`);
		const configuration = [
			`**Goal**\n\n${clean(metadata.goal || "Describe your Goal in chat.", 4000)}`,
			`**Completion criteria**\n\n${list(metadata.completionCriteria)}`,
			`**Responsibilities**\n\n${list(metadata.responsibilities)}`,
			`**Settings**\n\nModel: ${modelLabel} · Thinking: ${thinking}\n\nSchedule: ${plan}\n\nRole: ${clean(metadata.role || "Not configured", 2000)}`,
		];
		if (metadata.targetSessionId) configuration.push(`Target session: ${line(metadata.targetSessionId, 200)}`);
		if (metadata.dispatchHooks) configuration.push(`**Automatic dispatch**\n\n${metadata.dispatchHooks.join(", ") || "Observation only"}`);
		configuration.push(`**Goal mode**\n\n${metadata.goalMode === "scheduled" ? "Scheduled" : "Single"}`);
		const draft = this.editor.getText();
		const inputHint = this.viewer && this.editor.getCursor().col === draft.length
			? draft ? chatCommands.find(command => draft.trimEnd() === command.value)?.parameter : metadata.goal ? "Message your Guard · / for commands" : "Describe your Goal"
			: undefined;
		const badge = guardBadge(this.theme, status, heading.status);
		const mode = this.viewer && !writable ? controller ? "Lifecycle controls available" : "Read-only" : "";
		return {
			name: line(metadata.name || "Guard", 100), ...heading, status: badge.label, signal: badge.color,
			cycles: this.session.cycles,
			progress: guardProgress(metadata.completionCriteria, metadata.execution?.criteria, metadata.reportedUnits),
			goal: line(metadata.goal, 4000).trim(),
			batch: metadata.batch ? line(metadata.batch, 160) : undefined,
			now: [line(heading.now, 240), mode].filter(Boolean).join(" · "),
			next: line(heading.next, 240),
			controls, inputHint, messageProgress: this.messageProgress(), configuration: configuration.join("\n\n"),
			activity: activity.join("\n\n") || "No Guard activity recorded.",
			conversation: this.session.conversation,
			shortcutHint: phase === "idle" ? "/guard create to deploy" : "Shift+Enter newline",
		};
	}
}

export async function showGuardChat(ctx: ExtensionContext, tui: TUI, session: GuardChatSession, signal: AbortSignal): Promise<void> {
	if (signal.aborted) return;
	let overlay: OverlayHandle | undefined;
	const chooseModel = async (current: Partial<GuardModelSettings> | undefined, connectionSignal: AbortSignal) => {
		const selectionSignal = AbortSignal.any([signal, connectionSignal]);
		overlay?.setHidden(true);
		try { return await selectGuardModel(ctx, "Current Guard", current, selectionSignal); }
		finally { if (!selectionSignal.aborted) { overlay?.setHidden(false); overlay?.focus(); } }
	};
	await new Promise<void>(resolve => {
		const chat = new GuardChat(tui, ctx.ui.theme, getKeybindings(), () => { overlay?.hide(); resolve(); }, signal, session, chooseModel);
		if (!signal.aborted) overlay = tui.showOverlay(chat, guardOverlayOptions);
	});
}
