import { getSelectListTheme, type ExtensionAPI, type KeybindingsManager, type Theme } from "@earendil-works/pi-coding-agent";
import { CURSOR_MARKER, Editor, ScrollView, Text, matchesKey, parseColor, truncateToWidth, visibleWidth, type TUI, type TuiMouseEvent } from "@earendil-works/pi-tui";
import { createPreviewMessages, type PreviewMessage } from "../lib/guard-preview-messages.ts";

type Phase = "waiting_user" | "watching" | "paused" | "stopped";
const phases = {
	waiting_user: { label: "? Waiting for you", color: "warning", note: "Supervision is on hold until you resume." },
	watching: { label: "◎ Watching session", color: "success", note: "Automatic supervision is active (simulated)." },
	paused: { label: "Ⅱ Paused", color: "warning", note: "Automatic checks are paused. Chat is still available." },
	stopped: { label: "■ Stopped", color: "error", note: "Supervision is stopped (simulated)." },
} as const;
const tabs = ["Conversation", "Activity", "Configuration"];

export class GuardPreview {
	readonly capturesViewportInput = true;
	private editor: Editor;
	private content = new Text("", 0, 0);
	private scroll = new ScrollView(this.content, { follow: "end", overscroll: "contain" });
	private phase: Phase = "waiting_user";
	private tab = 0;
	private interval = 120;
	private model = "openai / gpt-6";
	private thinking = "high";
	private messages: PreviewMessage[] = createPreviewMessages();
	private showSamplesFromStart = true;
	private activity = ["13:01:54  Connection restored (sample).", "13:01:32  Waiting for user input.", "13:01:12  Session attached (sample)."];
	private regions: { y: number; start: number; end: number; action: () => void }[] = [];
	private editorTop = 0;
	private editorOffset = 0;
	private editorHeight = 0;
	private bodyHeight = 1;
	private bodyTop = 0;
	private closed = false;

	constructor(private tui: TUI, private theme: Theme, private keys: KeybindingsManager, private done: () => void) {
		this.editor = new Editor(tui, { borderColor: line => theme.fg("borderMuted", line), selectList: getSelectListTheme() }, { paddingX: 0 });
		this.editor.onChange = () => tui.requestRender();
		this.editor.onSubmit = text => this.submit(text);
	}

	get focused(): boolean { return this.editor.focused; }
	set focused(value: boolean) { this.editor.focused = value; }

	private close(): void {
		if (this.closed) return;
		this.closed = true;
		this.done();
	}

	private record(text: string): void {
		this.activity.unshift(`${new Date().toLocaleTimeString("en-GB")}  ${text}`);
		this.activity = this.activity.slice(0, 100);
		this.tui.requestRender();
	}

	private setPhase(phase: Phase): void {
		this.phase = phase;
		this.record(`${phases[phase].label} (simulated).`);
	}

	private resume = (): void => this.setPhase(this.phase === "watching" ? "paused" : "watching");
	private check = (): void => {
		this.messages.push({ author: "Engagement · CHECK", text: this.phase === "stopped"
			? "Resume the Guard before checking. No live action was taken."
			: "Preview check complete. The sample session is waiting for user input. No instruction was dispatched." });
		this.messages = this.messages.slice(-100);
		this.tab = 0;
		this.scroll.scrollToEnd();
		this.record("Manual check requested (simulated).");
	};

	private submit(text: string): void {
		const value = text.trim();
		if (!value) return;
		this.editor.setText("");
		this.editor.addToHistory(text);
		if (value === "/resume") this.setPhase("watching");
		else if (value === "/pause") this.setPhase("paused");
		else if (value === "/stop") this.setPhase("stopped");
		else if (value === "/check") this.check();
		else if (value === "/configure") this.tab = 2;
		else if (value === "/samples") {
			this.messages = createPreviewMessages();
			this.tab = 0;
			this.showSamplesFromStart = true;
			this.record("Message gallery restored (preview only).");
		}
		else if (/^\/schedule\s+\d+$/.test(value) && Number(value.split(/\s+/)[1]) >= 10 && Number(value.split(/\s+/)[1]) <= 86400) {
			this.interval = Number(value.split(/\s+/)[1]);
			this.record(`Check interval changed to ${this.interval}s (preview only).`);
		} else if (/^\/thinking (low|medium|high)$/.test(value)) {
			this.thinking = value.split(" ")[1];
			this.record(`Thinking changed to ${this.thinking} (preview only).`);
		} else if (/^\/model\s+\S/.test(value) && value.length <= 120) {
			this.model = value.slice(7).trim();
			this.record("Model label updated (preview only).");
		} else {
			this.messages.push({ author: "You", text: value }, { author: "Engagement · PREVIEW", text: value.startsWith("/")
				? "Commands: /samples, /resume, /pause, /stop, /check, /configure, /schedule <10–86400 seconds>, /thinking <low|medium|high>, /model <label>."
				: "Message received in this preview. Nothing was sent to a live Guard." });
			this.messages = this.messages.slice(-100);
			this.tab = 0;
			this.scroll.scrollToEnd();
		}
		this.tui.requestRender();
	}

	private renderMessage(message: PreviewMessage): string {
		const th = this.theme;
		const styles = {
			thinking: { icon: "⋯", label: "THINKING", color: "muted" },
			"tool-call": { icon: "↗", label: "TOOL CALL", color: "accent" },
			"tool-result": { icon: "↙", label: "TOOL RESULT", color: "success" },
			mcp: { icon: "◇", label: "MCP INVOKE", color: "accent" },
			permission: { icon: "?", label: "PERMISSION", color: "warning" },
			error: { icon: "✕", label: "ERROR", color: "error" },
			system: { icon: "○", label: "SYSTEM", color: "muted" },
			progress: { icon: "◌", label: "PROGRESS", color: "warning" },
			retry: { icon: "↻", label: "RETRY", color: "warning" },
			cancelled: { icon: "■", label: "CANCELLED", color: "muted" },
			attachment: { icon: "▧", label: "ATTACHMENT", color: "accent" },
			summary: { icon: "✓", label: "SUMMARY", color: "success" },
		} as const;
		const style = message.kind ? styles[message.kind] : { icon: message.author === "You" ? "›" : "◆", label: message.author === "You" ? "USER" : "ASSISTANT", color: message.author === "You" ? "success" : "accent" } as const;
		const color = message.status === "ERROR" ? "error" : message.status === "RUNNING" ? "warning" : style.color;
		const heading = th.bold(th.fg(color, `${style.icon} ${style.label}  ${message.author}`));
		const status = message.status ? `  ${th.fg(color, `[${message.status}]`)}` : "";
		const lines = [heading + status];
		if (message.meta) lines.push(th.fg("dim", `  ${message.meta}`));
		lines.push(`  ${message.text}`);
		if (message.detail) {
			lines.push(th.fg("borderMuted", "  ├─ Details"));
			lines.push(...message.detail.split("\n").map(line => th.fg("borderMuted", "  │ ") + th.fg("muted", line)));
			lines.push(th.fg("borderMuted", "  ╰─"));
		}
		return lines.join("\n");
	}

	handleInput(data: string): void {
		if (this.keys.matches(data, "tui.select.cancel") || matchesKey(data, "ctrl+c")) { this.close(); return; }
		if (matchesKey(data, "ctrl+r")) this.resume();
		else if (matchesKey(data, "ctrl+k")) this.check();
		else if (matchesKey(data, "ctrl+s")) this.setPhase("stopped");
		else if (matchesKey(data, "tab") || matchesKey(data, "shift+tab")) {
			this.tab = (this.tab + (matchesKey(data, "shift+tab") ? 2 : 1)) % 3;
			this.scroll.scrollToStart();
		} else if (matchesKey(data, "pageUp")) this.scroll.scrollBy(-this.bodyHeight);
		else if (matchesKey(data, "pageDown")) this.scroll.scrollBy(this.bodyHeight);
		else this.editor.handleInput(data);
		this.tui.requestRender();
	}

	handleMouse(event: TuiMouseEvent) {
		if (event.type === "wheel" && event.y >= this.bodyTop && event.y < this.editorTop) {
			this.scroll.scrollBy(event.wheelDelta || 0);
			this.tui.requestRender();
		} else if (event.type === "click" && event.button === "left") {
			const region = this.regions.find(item => item.y === event.y && event.x >= item.start && event.x < item.end);
			if (region) { region.action(); this.tui.requestRender(); }
			else if (event.y >= this.editorTop && event.y < this.editorTop + this.editorHeight) {
				this.editor.handleMouse({ ...event, x: event.x - 2, y: event.y - this.editorTop + this.editorOffset });
			}
		}
		return { handled: true };
	}

	render(width: number): string[] {
		this.regions = [];
		const height = Math.max(1, Math.floor(this.tui.terminal.rows * 0.85) - 2);
		if (width < 38 || height < 22) return [truncateToWidth("Guard preview · Enlarge terminal · Esc closes", Math.max(0, width), "")];
		const inner = width - 2, contentWidth = width - 4;
		const th = this.theme, state = phases[this.phase];
		const border = (text: string) => th.fg("borderMuted", text);
		const signalColors = {
			waiting_user: { dark: "#e6bf72", light: "#93631e", darkBg: "#252218", lightBg: "#f7f0df" },
			watching: { dark: "#82ceaa", light: "#426f5a", darkBg: "#19251f", lightBg: "#eaf3ec" },
			paused: { dark: "#a4b1bd", light: "#67756f", darkBg: "#202429", lightBg: "#edf0ed" },
			stopped: { dark: "#dd918c", light: "#a4564a", darkBg: "#2b1e1d", lightBg: "#f8eae7" },
		}[this.phase];
		const signal = parseColor(signalColors[th.appearance]);
		const statusBackground = parseColor(th.appearance === "dark" ? signalColors.darkBg : signalColors.lightBg);
		const row = (text = "", header = false, status = false) => {
			const padded = truncateToWidth(` ${text}`, inner, "", true);
			return (header ? th.style("┃", { fg: signal }) : border("│"))
				+ (status ? th.style(padded, { bg: statusBackground }) : padded) + border("│");
		};
		const rule = () => border(`├${"─".repeat(inner)}┤`);
		const tint = (dark: string, light: string, text: string) => th.style(text, { fg: parseColor(th.appearance === "dark" ? dark : light), bold: true });
		const title = "◇ SESSION GUARD / Engagement ";
		const lines = [border(`╭${"─".repeat(inner)}╮`), row(`${tint("#b5d6ca", "#436761", title)}${th.fg("muted", "  DESIGN PREVIEW")}`, true)];
		lines.push(row(th.fg("muted", "csl-agent-kit / sample session · No live connection"), true));
		lines.push(row(th.style(state.label, { fg: signal, bold: true }) + th.fg("muted", this.phase === "watching" ? ` · Next check: in ${this.interval}s (sample)` : " · Next check: on resume"), true, true));
		if (width >= 90 && height >= 28) lines.push(row(th.fg("muted", state.note), true));
		const label = (text: string) => tint("#8fb9ac", "#436761", text);
		const cells = [
			[label("MODEL"), this.model, `Thinking: ${this.thinking}`],
			[label("SCHEDULE"), `Every ${this.interval}s`, "Automatic supervision"],
			[label("ROLE"), "Task supervisor", "Observe · assess · prompt"],
			[label("COMPLETION"), "Target verified", "Keep approval boundaries"],
		];
		const columns = width >= 116 ? 4 : 2;
		const cellWidth = Math.floor((contentWidth - (columns - 1) * 3) / columns);
		for (let start = 0; start < cells.length; start += columns) {
			const group = cells.slice(start, start + columns);
			for (let line = 0; line < (height >= 30 ? 3 : 2); line++) {
				lines.push(row(group.map(cell => truncateToWidth(cell[line] + (line === 1 && height < 30 && start === 0 && cell === group[0] ? ` · ${this.thinking}` : ""), cellWidth, "…", true)).join(border(" │ ")), true));
			}
		}
		const controls = [
			{ label: this.phase === "watching" ? " Pause " : " Resume ", color: "success", action: this.resume },
			{ label: " Check ", color: "success", action: this.check },
			{ label: " Config ", color: "warning", action: () => { this.tab = 2; this.scroll.scrollToStart(); } },
			{ label: " Stop ", color: "error", action: () => this.setPhase("stopped") },
		] as const;
		let x = 2;
		const controlsY = lines.length;
		lines.push(row(controls.map(control => {
			this.regions.push({ y: controlsY, start: x, end: x + control.label.length, action: control.action });
			x += control.label.length + 1;
			return th.fg(control.color, `[${control.label.trim()}]`);
		}).join(" "), true));
		lines.push(rule());
		x = 2;
		const tabsY = lines.length;
		lines.push(row(tabs.map((name, index) => {
			const label = `${index === this.tab ? "●" : "○"} ${name}`;
			this.regions.push({ y: tabsY, start: x, end: x + visibleWidth(label), action: () => { this.tab = index; this.scroll.scrollToStart(); } });
			x += visibleWidth(label) + 3;
			return index === this.tab ? tint("#7fc9ac", "#436761", label) : th.fg("muted", label);
		}).join("   ")));
		lines.push(rule());
		this.bodyTop = lines.length;
		const body = this.tab === 0 ? this.messages.map(message => this.renderMessage(message)).join("\n\n")
			: this.tab === 1 ? `${th.bold("ACTIVITY · SIMULATED")}\n\n${this.activity.join("\n\n")}`
			: `${th.bold("CONFIGURATION · PREVIEW ONLY")}\n\nModel: ${this.model}\nThinking: ${this.thinking}\nSchedule: every ${this.interval} seconds\nRole: Task supervisor\nCompletion: target verified\n\nObjective: keep the session moving toward its agreed target.\nPreserve user decisions and approval boundaries.\n\nEdit with:\n/schedule 180\n/thinking medium\n/model provider / model-id\n\nAll changes stay in this preview. Closing discards them.`;
		this.content.setText(body);
		const input = [...this.editor.render(contentWidth)];
		this.editorHeight = Math.min(input.length, 4);
		const cursor = input.findIndex(line => line.includes(CURSOR_MARKER));
		this.editorOffset = Math.max(0, Math.min(input.length - this.editorHeight, cursor - this.editorHeight + 1));
		this.bodyHeight = Math.max(1, height - lines.length - this.editorHeight - 5);
		const rendered = this.scroll.render(contentWidth);
		this.scroll.updateLayout(rendered.length, this.bodyHeight, () => this.tui.requestRender());
		if (this.showSamplesFromStart) {
			this.scroll.scrollToStart();
			this.showSamplesFromStart = false;
		}
		const visible = rendered.slice(this.scroll.scrollTop, this.scroll.scrollTop + this.bodyHeight);
		while (visible.length < this.bodyHeight) visible.push("");
		lines.push(...visible.map(text => row(text)), rule(), row(th.fg("muted", "MESSAGE YOUR GUARD · /samples resets gallery")));
		this.editorTop = lines.length;
		lines.push(...input.slice(this.editorOffset, this.editorOffset + this.editorHeight).map(text => row(text)));
		lines.push(row(th.fg("muted", "Enter send · Tab views · PgUp/PgDn scroll · Esc close")));
		lines.push(row(th.fg("dim", "Ctrl+R resume/pause · Ctrl+K check · Ctrl+S stop")), border(`╰${"─".repeat(inner)}╯`));
		return lines;
	}

	invalidate(): void { this.content.invalidate(); this.editor.invalidate(); }
}

export default function guardPreview(pi: ExtensionAPI): void {
	pi.registerCommand("guard-preview", {
		description: "Preview the Guard terminal UI with sample data; no live Guard actions",
		handler: async (_args, ctx) => {
			if (ctx.mode !== "tui") { ctx.ui.notify("Guard preview requires Pi interactive mode.", "error"); return; }
			await ctx.ui.custom<void>((tui, theme, keys, done) => new GuardPreview(tui, theme, keys, done), {
				overlay: true, overlayOptions: { anchor: "center", width: "92%", maxHeight: "90%", margin: 1 },
			});
		},
	});
}
