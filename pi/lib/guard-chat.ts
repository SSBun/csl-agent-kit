import { createRequire } from "node:module";
import { getMarkdownTheme, getSelectListTheme, type ExtensionContext, type KeybindingsManager, type Theme } from "@earendil-works/pi-coding-agent";
import { CURSOR_MARKER, Editor, Markdown, ScrollView, matchesKey, parseColor, truncateToWidth, type AutocompleteItem, type TUI, type TuiMouseEvent } from "@earendil-works/pi-tui";

import { selectGuardModel, type GuardModelSettings } from "./guard-model.ts";

const require = createRequire(import.meta.url);
const chatCommands: (AutocompleteItem & { parameter?: string })[] = [
	{ value: "/model", label: "/model", description: "Select this Guard's model and thinking level" },
	{ value: "/send", label: "/send", description: "Dispatch an instruction to the idle target session", parameter: "<instruction>" },
	{ value: "/check", label: "/check", description: "Request a supervision check now" },
	{ value: "/status", label: "/status", description: "Show status and saved configuration" },
	{ value: "/deliveries", label: "/deliveries", description: "Inspect unconfirmed deliveries and target evidence" },
	{ value: "/resolve", label: "/resolve", description: "Resolve a delivery after checking its evidence", parameter: "<delivery-id> [confirm]" },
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
type ViewerState = { phase: string; writable: boolean; controller: boolean; canStartNewSupervision?: boolean };
type Viewer = { submit(text: string): Promise<unknown>; setModel(settings: GuardModelSettings): Promise<unknown>; close(): void };
type RunTargetAction = () => Promise<{ message: string; type: "info" | "warning" }>;
type TargetAction = { run: RunTargetAction; release: () => void; reopen: boolean; draft?: string };
type Feedback = { message: string; draft?: string };
type Snapshot = { name?: string; phase?: string; role?: string; goal?: string; completionCriteria?: string[]; schedule?: { intervalSeconds?: number; cron?: string; timeZone?: string }; nextWakeAt?: number | null; targetSessionId?: string; model?: GuardModelSettings["model"]; thinkingLevel?: GuardModelSettings["thinkingLevel"]; setupRequired?: boolean; inputReceipts?: { state: string }[] };

class GuardChatEditor extends Editor {
	protected override confirmAutocomplete(): "none" | "applied" {
		return super.confirmAutocomplete() === "none" ? "none" : "applied";
	}
}

export class GuardChat {
	readonly capturesViewportInput = true;
	private clean: (text: unknown, max?: number) => string = require("../../bin/guards/runtime.js").clean;
	private editor: Editor;
	private markdown = new Markdown("", 0, 0, getMarkdownTheme());
	private scroll = new ScrollView(this.markdown, { follow: "end", overscroll: "contain" });
	private viewer?: Viewer;
	private targetAction?: TargetAction;
	private connection = new AbortController();
	private state: ViewerState = { phase: "connecting", writable: false, controller: false };
	private setupRequired?: boolean;
	private modelSettings?: Partial<GuardModelSettings>;
	private metadata: Snapshot = {};
	private text = "";
	private name = "Guard";
	private disposed = false;
	private finished = false;
	private unfinishedInput?: string;
	private width = 0;
	private editorTop = 0;
	private editorOffset = 0;
	private editorHeight = 0;
	private controls: { y: number; start: number; end: number; command: string }[] = [];

	constructor(private tui: TUI, private theme: Theme, private keys: KeybindingsManager, private done: (action?: TargetAction) => void,
		private signal: AbortSignal, targetId: string, guardId?: string,
		private chooseModel?: (current: Partial<GuardModelSettings> | undefined, signal: AbortSignal) => Promise<GuardModelSettings | undefined>,
		private feedback?: Feedback) {
		this.editor = new GuardChatEditor(tui, { borderColor: line => theme.fg("borderMuted", line), selectList: getSelectListTheme() }, { paddingX: 0, autocompleteMaxVisible: 3 });
		this.editor.setAutocompleteProvider({
			triggerCharacters: ["/"],
			getSuggestions: async (lines, cursorLine, cursorCol) => {
				const prefix = lines[0];
				if (!this.viewer || cursorLine !== 0 || lines.length !== 1 || cursorCol !== prefix.length || !/^\/[a-z]*$/.test(prefix)) return null;
				const { writable, controller, canStartNewSupervision } = this.state;
				const available: Record<string, boolean> = {
					"/model": writable && !!this.chooseModel,
					"/send": writable && controller,
					"/check": writable,
					"/deliveries": controller,
					"/resolve": controller,
					"/start": writable && (this.setupRequired === true || !!canStartNewSupervision),
					"/schedule": writable,
					"/configure": writable,
					"/resume": controller,
					"/restart": controller,
					"/pause": controller,
					"/stop": controller,
				};
				const items = chatCommands.filter(({ value }) => value.startsWith(prefix) && available[value] !== false);
				return items.length ? { items, prefix } : null;
			},
			applyCompletion: (_lines, _cursorLine, _cursorCol, item) => {
				const text = chatCommands.some(command => command.value === item.value && command.parameter) ? `${item.value} ` : item.value;
				return { lines: [text], cursorLine: 0, cursorCol: text.length };
			},
		});
		this.editor.onChange = () => this.tui.requestRender();
		this.editor.disableSubmit = true;
		this.editor.onSubmit = text => this.submit(text);
		if (this.feedback?.draft) this.editor.setText(this.feedback.draft);
		this.signal.addEventListener("abort", this.close, { once: true });
		if (signal.aborted) { this.close(); return; }
		if (!guardId) {
			this.state.phase = "idle";
			this.append("No Guard deployed. Close this overlay and run /guard create to configure one.");
			return;
		}
		const { main } = require("../../bin/guards/client.js");
		let hasSnapshot = false;
		void main(targetId, guardId, {
			input: false, block: null, history: true, compact: true, signal: this.connection.signal,
			onMetadata: (snapshot: Snapshot) => {
				if (this.disposed) return;
				this.metadata = { ...this.metadata, ...snapshot };
				this.modelSettings = { model: this.metadata.model, thinkingLevel: this.metadata.thinkingLevel };
				this.tui.requestRender();
			},
			print: (text: string) => this.append(text),
			onSnapshot: (snapshot: Snapshot) => {
				if (this.disposed) return;
				this.name = this.clean(snapshot.name || "Guard", 100);
				this.setupRequired = snapshot.setupRequired;
				this.modelSettings = { model: snapshot.model, thinkingLevel: snapshot.thinkingLevel };
				hasSnapshot = true;
				this.text = "";
				this.markdown.setText("");
				if (snapshot.inputReceipts?.some(input => input.state === "unknown")) this.append("Some input results are unconfirmed. Check history before submitting again.\n");
				const feedback = this.feedback?.message;
				if (feedback) queueMicrotask(() => this.append(`\n${feedback}\n`));
			},
			onState: (state: ViewerState) => { if (!this.disposed) { this.state = state; this.tui.requestRender(); } },
			onTargetAction: (run: RunTargetAction, reopen: boolean) => {
				if (this.disposed || this.signal.aborted) throw new Error("Guard overlay closed; the action was not submitted.");
				this.targetAction = { run, reopen, draft: this.unfinishedInput, release: () => this.disconnect() };
				this.close();
			},
			onClose: this.close,
		}).then((viewer: Viewer) => {
			if (this.disposed) viewer.close();
			else {
				this.viewer = viewer;
				this.editor.disableSubmit = false;
				if (this.feedback && !hasSnapshot) this.append(`\n${this.feedback.message}\n`);
				this.tui.requestRender();
			}
		}).catch((error: Error) => { this.state.phase = "error"; this.append(`\nUnable to connect to Guard: ${error.message}\n`); });
	}

	get focused(): boolean { return this.editor.focused; }
	set focused(value: boolean) { this.editor.focused = value; }

	private append(text: string): void {
		if (this.disposed) return;
		this.text += this.clean(text, 48000);
		if (this.text.length > 48000) this.text = "Earlier content was truncated. Reopen to load recent public history.\n" + this.text.slice(-40000);
		this.markdown.setText(this.text);
		this.tui.requestRender();
	}

	private submit(text: string): void {
		if (!text.trim()) return;
		if (!this.viewer) { this.append("\nNo Guard connection is available.\n"); return; }
		this.editor.disableSubmit = true;
		this.unfinishedInput = text;
		this.append(`\n\nYou (pending): ${text}\n`);
		const operation = text.trim() === "/model" ? this.changeModel() : this.viewer.submit(text);
		void operation.then(() => {
			if (!this.disposed) this.editor.addToHistory(text);
		}).catch(() => {
			if (!this.disposed && !this.editor.getExpandedText()) this.editor.setText(text);
		}).finally(() => {
			this.editor.disableSubmit = false;
			this.unfinishedInput = undefined;
			if (!this.disposed) this.tui.requestRender();
		});
	}

	private async changeModel(): Promise<void> {
		try {
			if (!this.state.writable || !this.chooseModel) throw new Error("Select a model in a connected, writable Guard overlay.");
			const settings = await this.chooseModel(this.modelSettings, this.connection.signal);
			if (!settings || this.disposed || this.signal.aborted) return;
			await this.viewer!.setModel(settings);
			this.modelSettings = settings;
			this.append(`\nGuard model updated: ${settings.model.provider}/${settings.model.id} · ${settings.thinkingLevel}。\n`);
		} catch (error) {
			this.append(`\nModel update unconfirmed: ${(error as Error).message}. Check the current configuration before retrying.\n`);
			throw error;
		}
	}

	close = (): void => {
		if (this.finished) return;
		this.finished = true;
		this.dispose();
		this.done(this.targetAction);
	};

	private disconnect(): void {
		this.connection.abort();
		this.viewer?.close();
	}

	dispose(): void {
		if (this.disposed) return;
		this.disposed = true;
		this.signal.removeEventListener("abort", this.close);
		if (!this.targetAction) this.disconnect();
	}

	handleInput(data: string): void {
		const completing = this.editor.isShowingAutocomplete();
		if ((!completing && this.keys.matches(data, "tui.select.cancel")) || matchesKey(data, "ctrl+c")) { this.close(); return; }
		if (this.unfinishedInput && !completing && this.keys.matches(data, "tui.input.submit")) { this.append("\nThe previous request is still pending. Your current draft was not sent.\n"); return; }
		if (!completing && matchesKey(data, "pageUp")) this.scroll.scrollBy(-Math.max(1, this.scroll.viewportHeight - 1));
		else if (!completing && matchesKey(data, "pageDown")) this.scroll.scrollBy(Math.max(1, this.scroll.viewportHeight - 1));
		else this.editor.handleInput(data);
		this.tui.requestRender();
	}

	handleMouse(event: TuiMouseEvent) {
		if (event.type === "wheel") { this.scroll.scrollBy(event.wheelDelta || 0); this.tui.requestRender(); return { handled: true }; }
		const control = this.controls.find(item => event.type === "click" && event.button === "left" && event.y === item.y && event.x >= item.start && event.x < item.end);
		if (control && !this.unfinishedInput && !this.editor.getExpandedText().trim()) { this.submit(control.command); return { handled: true }; }
		if (event.type === "click" && event.button === "left" && event.y === 0 && event.x >= this.width - 3) this.close();
		else if (event.y >= this.editorTop && event.y < this.editorTop + this.editorHeight) {
			return this.editor.handleMouse({ ...event, x: event.x - 2, y: event.y - this.editorTop + this.editorOffset }) || { handled: true };
		}
		return { handled: true };
	}

	render(width: number): string[] {
		this.width = width;
		this.controls = [];
		const completing = this.editor.isShowingAutocomplete();
		const height = Math.max(1, Math.min(this.tui.terminal.rows - 2, Math.floor(this.tui.terminal.rows * 0.8)));
		if (width < 32 || height < 16) return [truncateToWidth("Guard · Enlarge terminal · Esc closes", Math.max(0, width), "")];
		const th = this.theme, inner = width - 2, contentWidth = width - 4;
		const styles = {
			idle: ["Not deployed", "#a4b1bd", "#67756f"], connecting: ["Connecting", "#8eb7da", "#38627f"],
			starting: ["Starting", "#8eb7da", "#38627f"], configuring: ["Setting up", "#e6bf72", "#93631e"],
			sleeping: ["Sleeping", "#82ceaa", "#426f5a"], watching: ["Watching", "#82ceaa", "#426f5a"],
			waiting_user: ["Waiting for you", "#e6bf72", "#93631e"], thinking: ["Thinking", "#8eb7da", "#38627f"],
			tool_running: ["Running tool", "#e6bf72", "#93631e"], paused: ["Paused", "#a4b1bd", "#67756f"],
			completed: ["Completed", "#82ceaa", "#426f5a"], stopped: ["Stopped", "#dd918c", "#a4564a"],
			error: ["Connection failed", "#dd918c", "#a4564a"], disconnected: ["Disconnected", "#dd918c", "#a4564a"],
			needs_attention: ["Needs attention", "#dd918c", "#a4564a"],
		} as const;
		const phase = this.state.phase as keyof typeof styles;
		const style = styles[phase] || [this.clean(this.state.phase, 100), "#a4b1bd", "#67756f"];
		const signal = parseColor(style[th.appearance === "dark" ? 1 : 2]);
		const tone = style[1] === "#e6bf72" ? ["#252218", "#f7f0df"] : style[1] === "#dd918c" ? ["#2b1e1d", "#f8eae7"] : style[1] === "#a4b1bd" ? ["#202429", "#edf0ed"] : ["#19251f", "#eaf3ec"];
		const statusBg = parseColor(tone[th.appearance === "dark" ? 0 : 1]);
		const label = (text: string) => th.style(text, { fg: parseColor(th.appearance === "dark" ? "#8fb9ac" : "#436761"), bold: true });
		const border = (text: string) => th.fg("borderMuted", text);
		const row = (text = "", header = false, status = false) => {
			const value = truncateToWidth(` ${text}`, inner, "", true);
			return (header ? th.style("┃", { fg: signal }) : border("│")) + (status ? th.style(value, { bg: statusBg }) : value) + border("│");
		};
		const rule = () => border(`├${"─".repeat(inner)}┤`);
		const mode = phase === "idle" ? "Not deployed" : phase === "error" ? "Connection failed" : !this.viewer ? "Connecting"
			: this.unfinishedInput ? "Request pending" : this.state.writable ? "Chat available" : this.state.controller ? "Control only · chat unavailable" : "Read-only / disconnected";
		const header = [border(`╭${"─".repeat(width - 4)}×─╮`), row(label(`◇ SESSION GUARD / ${this.name.replace(/[\r\n]/g, " ")}`), true)];
		const wake = this.metadata.nextWakeAt ? new Date(this.metadata.nextWakeAt).toLocaleTimeString("en-GB") : "Not scheduled";
		header.push(row(th.style(style[0], { fg: signal, bold: true }) + th.fg("muted", ` · ${mode}`), true, true));
		const schedule = this.metadata.schedule;
		const plan = schedule?.intervalSeconds ? `Every ${schedule.intervalSeconds}s` : schedule?.cron ? `${schedule.cron} (${schedule.timeZone || "UTC"})` : "Not configured";
		const model = this.modelSettings?.model;
		const cells = [
			[label("MODEL"), model ? `${model.provider} / ${model.id}` : "Not available", `Thinking: ${this.modelSettings?.thinkingLevel || "—"}`],
			[label("SCHEDULE"), plan, `Next: ${wake}`],
			[label("ROLE"), this.clean(this.metadata.role || "Not configured", 200).replace(/[\r\n]/g, " "), ""],
			[label("COMPLETION"), this.clean(this.metadata.completionCriteria?.join("; ") || "Not configured", 2000).replace(/[\r\n]/g, " "), ""],
		];
		if (height >= 23 && width >= 44) {
			const columns = width >= 116 ? 4 : 2;
			const cellWidth = Math.floor((contentWidth - (columns - 1) * 3) / columns);
			for (let start = 0; start < cells.length; start += columns) {
				for (let line = 0; line < 3; line++) header.push(row(cells.slice(start, start + columns).map(cell => truncateToWidth(cell[line], cellWidth, "…", true)).join(border(" │ ")), true));
			}
		} else {
			header.push(row(`${label("MODEL")} ${model?.id || "—"} · ${this.modelSettings?.thinkingLevel || "—"}`, true));
			header.push(row(`${label("SCHEDULE")} ${plan} · ${wake}`, true));
			header.push(row(`${label("ROLE")} ${cells[2][1]}`, true));
			header.push(row(`${label("COMPLETION")} ${cells[3][1]}`, true));
		}
		const actions = [
			{ text: phase === "paused" || phase === "stopped" ? "[Resume]" : "[Pause]", command: phase === "paused" || phase === "stopped" ? "/resume" : "/pause", enabled: this.state.controller },
			{ text: "[Check]", command: "/check", enabled: this.state.writable },
			{ text: "[Config]", command: "/status", enabled: !!this.viewer },
			{ text: "[Stop]", command: "/stop", enabled: this.state.controller },
		];
		let actionX = 2;
		const actionY = header.length;
		header.push(row(actions.map(action => {
			const enabled = action.enabled && !!this.viewer && !this.unfinishedInput && !this.editor.getExpandedText().trim();
			if (enabled) this.controls.push({ y: actionY, start: actionX, end: Math.min(width - 1, actionX + action.text.length), command: action.command });
			actionX += action.text.length + 1;
			return th.fg(enabled ? action.command === "/stop" ? "error" : "success" : "dim", action.text);
		}).join(" "), true));
		header.push(rule());
		const input = [...this.editor.render(contentWidth)];
		this.editorHeight = Math.min(input.length, Math.max(1, Math.min(completing ? 6 : 4, height - header.length - 4)));
		const cursor = input.findIndex(line => line.includes(CURSOR_MARKER));
		if (this.viewer && !completing && cursor >= 0) {
			const draft = this.editor.getText();
			const placeholder = draft ? chatCommands.find(command => draft.trimEnd() === command.value)?.parameter : "Type / for commands";
			if (placeholder && this.editor.getCursor().col === draft.length) input[cursor] = `${input[cursor].trimEnd()}${th.fg("dim", placeholder)}`;
		}
		this.editorOffset = Math.max(0, Math.min(input.length - this.editorHeight, cursor - this.editorHeight + 1));
		const bodyHeight = Math.max(1, height - header.length - this.editorHeight - 3);
		const body = this.scroll.render(contentWidth);
		this.scroll.updateLayout(body.length, bodyHeight, () => this.tui.requestRender());
		const visible = body.slice(this.scroll.scrollTop, this.scroll.scrollTop + bodyHeight);
		while (visible.length < bodyHeight) visible.push("");
		const lines = [...header, ...visible.map(text => row(text)), rule()];
		this.editorTop = lines.length;
		lines.push(...input.slice(this.editorOffset, this.editorOffset + this.editorHeight).map(text => row(text)));
		const hint = phase === "idle" ? "Esc closes · /guard create to deploy" : "Enter send · Shift+Enter newline · PgUp/PgDn scroll · Esc close";
		lines.push(row(th.fg("dim", hint)), border(`╰${"─".repeat(inner)}╯`));
		return lines;
	}

	invalidate(): void { this.markdown.invalidate(); this.editor.invalidate(); }
}

export async function showGuardChat(ctx: ExtensionContext, targetId: string, guardId: string | undefined, signal: AbortSignal): Promise<void> {
	let overlay: { setHidden(hidden: boolean): void; focus(): void } | undefined;
	const chooseModel = async (current: Partial<GuardModelSettings> | undefined, connectionSignal: AbortSignal) => {
		const selectionSignal = AbortSignal.any([signal, connectionSignal]);
		overlay?.setHidden(true);
		try { return await selectGuardModel(ctx, "Current Guard", current, selectionSignal); }
		finally { if (!selectionSignal.aborted) { overlay?.setHidden(false); overlay?.focus(); } }
	};
	let feedback: Feedback | undefined;
	while (!signal.aborted) {
		const action = await ctx.ui.custom<TargetAction | undefined>((tui, theme, keys, done) => new GuardChat(tui, theme, keys, done, signal, targetId, guardId, chooseModel, feedback), {
			overlay: true, overlayOptions: { anchor: "center", width: "90%", maxHeight: "85%", margin: 1 },
			onHandle: handle => { overlay = handle; },
		});
		if (!action) return;
		try {
			if (signal.aborted) return;
			const { message, type } = await action.run();
			if (!action.reopen && type === "info") {
				ctx.ui.notify(message, type);
				return;
			}
			feedback = { message, draft: type === "warning" ? action.draft : undefined };
		} catch (error) {
			const failure = error as Error & { code?: string };
			const message = failure.code ? `${failure.code}: ${failure.message}` : `${failure.message}. Check the current state before retrying.`;
			feedback = { message, draft: action.draft };
		} finally {
			action.release();
		}
	}
}
