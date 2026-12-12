import type { Theme } from "@earendil-works/pi-coding-agent";
import { CURSOR_MARKER, ScrollView, matchesKey, parseColor, truncateToWidth, visibleWidth, wrapTextWithAnsi, type Editor, type KeybindingsManager, type TUI, type TuiMouseEvent } from "@earendil-works/pi-tui";
import { GuardMessageList, type GuardMessage } from "./guard-messages.ts";

export const guardOverlayOptions = { anchor: "center", width: "92%", maxHeight: "90%", margin: 1 } as const;

const tabs = ["Conversation", "Activity", "Settings"];
const processKinds = new Set<GuardMessage["kind"]>(["thinking", "tool-call", "tool-result", "mcp", "progress", "retry"]);
const backgrounds = {
	neutral: ["#202429", "#edf0ed"],
	warning: ["#252218", "#f7f0df"],
	active: ["#19251f", "#eaf3ec"],
	error: ["#2b1e1d", "#f8eae7"],
} as const;

type Control = { label: string; color?: "success" | "warning" | "error"; action?: () => void };
export type GuardOverlayContent = {
	name: string;
	caption?: string;
	status: string;
	signal: string;
	tone: keyof typeof backgrounds;
	goal?: string;
	batch?: string;
	now?: string;
	next?: string;
	controls: Control[][];
	conversation: GuardMessage[];
	activity: string;
	configuration: string;
	messageProgress?: string;
	inputHint?: string;
	shortcutHint?: string;
};

export class GuardOverlay {
	readonly capturesViewportInput = true;
	private content: GuardMessageList;
	private scroll: ScrollView;
	private tab = 0;
	private showDetails = false;
	private scrollAfterLayout?: "start" | "end";
	private regions: { y: number; start: number; end: number; action: () => void }[] = [];
	private editorTop = 0;
	private editorOffset = 0;
	private editorHeight = 0;
	private bodyTop = 0;
	private bodyHeight = 1;

	constructor(private tui: TUI, private theme: Theme, private keys: KeybindingsManager, private editor: Editor,
		private getContent: () => GuardOverlayContent, private close: () => void) {
		this.content = new GuardMessageList(theme, {
			user: ["#4ade80", "#15803d"],
			assistant: ["#60a5fa", "#2563eb"],
			userHeaderBackground: ["#14532d", "#dcfce7"],
			finalResponseHeaderBackground: ["#172b49", "#dbeafe"],
		});
		this.scroll = new ScrollView(this.content, { follow: "end", overscroll: "contain" });
	}

	get focused(): boolean { return this.editor.focused; }
	set focused(value: boolean) { this.editor.focused = value; }

	openTab(tab: number): void {
		if (this.tab === tab) return;
		this.tab = tab;
		this.scrollAfterLayout = "start";
		this.tui.requestRender();
	}

	showConversation(position: "start" | "end"): void {
		this.tab = 0;
		this.scrollAfterLayout = position;
		if (position === "start") this.showDetails = false;
		this.tui.requestRender();
	}

	private toggleDetails = (): void => {
		this.showDetails = !this.showDetails;
		this.tui.requestRender();
	};

	handleInput(data: string): void {
		const completing = this.editor.isShowingAutocomplete();
		if ((!completing && this.keys.matches(data, "tui.select.cancel")) || matchesKey(data, "ctrl+c")) this.close();
		else if (!completing && matchesKey(data, "ctrl+d") && this.tab === 0) this.toggleDetails();
		else if (!completing && (matchesKey(data, "tab") || matchesKey(data, "shift+tab"))) this.openTab((this.tab + (matchesKey(data, "shift+tab") ? tabs.length - 1 : 1)) % tabs.length);
		else if (!completing && matchesKey(data, "pageUp")) this.scroll.scrollBy(-this.bodyHeight);
		else if (!completing && matchesKey(data, "pageDown")) this.scroll.scrollBy(this.bodyHeight);
		else this.editor.handleInput(data);
		this.tui.requestRender();
	}

	handleMouse(event: TuiMouseEvent) {
		if (event.type === "wheel" && event.y >= this.bodyTop && event.y < this.bodyTop + this.bodyHeight) {
			this.scroll.scrollBy(event.wheelDelta || 0);
			this.tui.requestRender();
		} else {
			const region = this.regions.find(item => event.type === "click" && event.button === "left" && event.y === item.y && event.x >= item.start && event.x < item.end);
			if (region) region.action();
			else if (event.y >= this.editorTop && event.y < this.editorTop + this.editorHeight) {
				return this.editor.handleMouse({ ...event, x: event.x - 2, y: event.y - this.editorTop + this.editorOffset }) || { handled: true };
			}
		}
		return { handled: true };
	}

	render(width: number): string[] {
		this.regions = [];
		this.editorHeight = 0;
		this.bodyHeight = 0;
		const height = Math.floor(this.tui.terminal.rows * 0.85) - 2;
		if (width < 34 || height < 16) return [truncateToWidth("Guard · Enlarge terminal · Esc closes", width, "")];
		const view = this.getContent();
		const inner = width - 2, contentWidth = width - 4;
		const th = this.theme;
		const signal = parseColor(view.signal);
		const statusBackground = parseColor(backgrounds[view.tone][th.appearance === "dark" ? 0 : 1]);
		const border = (text: string) => th.fg("borderMuted", text);
		const row = (text = "", header = false, status = false) => {
			const padded = truncateToWidth(` ${text}`, inner, "", true);
			return (header ? th.style("┃", { fg: signal }) : border("│"))
				+ (status ? th.style(padded, { bg: statusBackground }) : padded) + border("│");
		};
		const rule = () => border(`├${"─".repeat(inner)}┤`);
		const tint = (dark: string, light: string, text: string) => th.style(text, { fg: parseColor(th.appearance === "dark" ? dark : light), bold: true });
		const title = tint("#b5d6ca", "#436761", `◇ SESSION GUARD / ${view.name}`);
		const lines = [border(`╭${"─".repeat(width - 4)}×─╮`), row(title + (view.caption ? th.fg("muted", `  ${view.caption}`) : ""), true)];
		this.regions.push({ y: 0, start: width - 3, end: width - 2, action: this.close });
		const label = (text: string) => tint("#8fb9ac", "#436761", text.padEnd(7));
		const field = (name: string, value: string, highlighted = false) => row(`${label(name)}${truncateToWidth(value, contentWidth - 7, "…")}`, true, highlighted);
		const goal = view.goal || "Describe your Goal in chat";
		const goalWidth = contentWidth - 7;
		const goalRows = wrapTextWithAnsi(goal, goalWidth);
		const maxGoalRows = height >= 27 ? 2 : 1;
		for (const [index, part] of goalRows.slice(0, maxGoalRows).entries()) {
			const text = index === maxGoalRows - 1 && goalRows.length > maxGoalRows
				? truncateToWidth(`${part} …`, goalWidth, "…") : part;
			lines.push(field(index === 0 ? "GOAL" : "", th.bold(text)));
		}
		if (view.batch && height >= 22) lines.push(field("BATCH", view.batch));
		lines.push(field("STATUS", th.style(view.status, { fg: signal, bold: true }), true));
		if (view.now) lines.push(field("NOW", view.tone === "warning" ? th.style(view.now, { fg: signal }) : view.now));
		if (view.next && height >= 19) lines.push(field("NEXT", view.next));
		const addButtons = (buttons: { text: string; action?: () => void }[], header: boolean, gap: string) => {
			let text = "", x = 2;
			for (const button of buttons) {
				const span = visibleWidth(button.text);
				if (x > 2 && x + span > width - 1) { lines.push(row(text, header)); text = ""; x = 2; }
				if (button.action && x + span <= width - 1) this.regions.push({ y: lines.length, start: x, end: x + span, action: button.action });
				text += `${text ? gap : ""}${button.text}`;
				x += span + gap.length;
			}
			if (text) lines.push(row(text, header));
		};
		for (const [index, group] of view.controls.entries()) {
			if (index && height - lines.length < 11) break;
			addButtons(group.map(control => ({
				text: th.fg(control.action ? control.color || "success" : "dim", `[${control.label}]`), action: control.action,
			})), true, " ");
		}
		lines.push(rule());
		addButtons(tabs.map((name, index) => ({
			text: index === this.tab ? tint("#7fc9ac", "#436761", `● ${name}`) : th.fg("muted", `○ ${name}`),
			action: () => this.openTab(index),
		})), false, "   ");
		lines.push(rule());
		this.bodyTop = lines.length;
		const conversation = this.showDetails ? view.conversation : view.conversation.map(message => {
			if (message.status !== "ERROR" && (message.intermediate || processKinds.has(message.kind))) return { ...message, collapsed: true };
			return message.detail && message.kind !== "summary" ? { ...message, detail: undefined, meta: undefined } : message;
		});
		this.content.setMessages(this.tab === 0 ? conversation : [{ author: tabs[this.tab], kind: "system", text: this.tab === 1 ? view.activity : view.configuration }]);
		const input = [...this.editor.render(contentWidth)];
		const completing = this.editor.isShowingAutocomplete();
		this.editorHeight = Math.min(input.length, completing ? 6 : 4, Math.max(1, height - lines.length - 6));
		const cursor = input.findIndex(line => line.includes(CURSOR_MARKER));
		if (view.inputHint && !completing && cursor >= 0) input[cursor] = `${input[cursor].trimEnd()}${th.fg("dim", view.inputHint)}`;
		this.editorOffset = Math.max(0, Math.min(input.length - this.editorHeight, cursor - this.editorHeight + 1));
		const footerHeight = this.tab === 0 ? 4 : 3;
		const showShortcutHint = !!view.shortcutHint && height - lines.length - this.editorHeight >= footerHeight + 3;
		this.bodyHeight = Math.max(1, height - lines.length - this.editorHeight - footerHeight - Number(showShortcutHint));
		const rendered = this.scroll.render(contentWidth);
		this.scroll.updateLayout(rendered.length, this.bodyHeight, () => this.tui.requestRender());
		if (this.scrollAfterLayout === "start") this.scroll.scrollToStart();
		if (this.scrollAfterLayout === "end") this.scroll.scrollToEnd();
		this.scrollAfterLayout = undefined;
		const visible = rendered.slice(this.scroll.scrollTop, this.scroll.scrollTop + this.bodyHeight);
		while (visible.length < this.bodyHeight) visible.push("");
		lines.push(...visible.map(text => row(text)), rule());
		if (this.tab === 0) {
			const details = this.showDetails ? "[− Hide details]" : "[+ Show details]";
			this.regions.push({ y: lines.length, start: 2, end: 2 + visibleWidth(details), action: this.toggleDetails });
			lines.push(row(th.fg("accent", details) + th.fg("muted", " · Ctrl+D")));
		}
		this.editorTop = lines.length;
		lines.push(...input.slice(this.editorOffset, this.editorOffset + this.editorHeight).map(text => row(text)));
		lines.push(row(view.messageProgress
			? th.fg("accent", `◌ ${view.messageProgress}`)
			: th.fg("muted", "Enter send · Tab views · PgUp/PgDn scroll · Esc close")));
		if (showShortcutHint) lines.push(row(th.fg("dim", view.shortcutHint!)));
		lines.push(border(`╰${"─".repeat(inner)}╯`));
		return lines;
	}

	invalidate(): void { this.content.invalidate(); this.editor.invalidate(); }
}
