import type { Theme } from "@earendil-works/pi-coding-agent";
import { CURSOR_MARKER, ScrollView, matchesKey, parseColor, truncateToWidth, visibleWidth, wrapTextWithAnsi, type Editor, type KeybindingsManager, type TUI, type TuiMouseEvent } from "@earendil-works/pi-tui";
import { GuardMessageList, type GuardMessage } from "./guard-messages.ts";

export const guardOverlayOptions = { anchor: "center", width: "92%", maxHeight: "90%", margin: 1 } as const;

import type { guardProgress } from "./guard-presentation.ts";

import { panelText } from "./panel-text.ts";
import { cycleLines, type GuardCycles } from "./guard-cycles.ts";
const tabs = ["Chat", "Execution", "Activity", "Settings"];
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
	cycles?: GuardCycles;
	progress: ReturnType<typeof guardProgress>;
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
	private readonly t = panelText();
	private tab = 0;
	private selected = 0;
	private dismissed = false;
	private showCycles = false;
	private showDetails = false;
	private scrollAfterLayout?: "start" | "end";
	private regions: { y: number; start: number; end: number; action: () => void }[] = [];
	private editorTop = 0;
	private editorOffset = 0;
	private editorHeight = 0;
	private bodyTop = 0;
	private bodyHeight = 1;

	constructor(private tui: TUI, private theme: Theme, private keys: KeybindingsManager, private editor: Editor,
		private getContent: () => GuardOverlayContent, private close: () => void,
		private suggest: (text: string) => { name: string; hint: string; value: string }[], private fillOnEnter = false) {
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
		if (this.tab === 1) this.showCycles = !this.showCycles;
		else this.showDetails = !this.showDetails;
		this.tui.requestRender();
	};

	resetCompletion(): void {
		this.selected = 0;
		this.dismissed = false;
	}

	private completionMenu() {
		const text = this.editor.getText();
		if (this.dismissed || !text.startsWith("/") || text.includes("\n") || this.editor.getCursor().col !== text.length) return;
		const items = this.suggest(text);
		if (items.length) return { items, selected: Math.min(this.selected, items.length - 1) };
	}

	handleInput(data: string): void {
		const menu = this.completionMenu();
		const completing = this.editor.isShowingAutocomplete();
		if (menu && (matchesKey(data, "up") || matchesKey(data, "down"))) {
			this.selected = (menu.selected + (matchesKey(data, "down") ? 1 : -1) + menu.items.length) % menu.items.length;
		} else if (menu && matchesKey(data, "escape")) {
			this.dismissed = true;
		} else if (menu && (matchesKey(data, "tab") || (this.fillOnEnter && this.keys.matches(data, "tui.input.submit")))) {
			const { value } = menu.items[menu.selected];
			this.editor.setText(value);
			this.selected = 0;
			this.dismissed = !value.endsWith(" ");
		} else if ((!completing && this.keys.matches(data, "tui.select.cancel")) || matchesKey(data, "ctrl+c")) this.close();
		else if (!completing && matchesKey(data, "ctrl+d") && this.tab <= 1) this.toggleDetails();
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
		const t = this.t;
		if (width < 34 || height < 16) return [truncateToWidth(t("Guard · Enlarge terminal · Esc closes"), width, "")];
		const view = this.getContent();
		const compact = height < 22 || width < 55;
		const shortHints = compact && width < 48;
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
		const title = tint("#b5d6ca", "#436761", `◇ ${view.name}`);
		const badge = th.style(view.status, { fg: signal, bold: true });
		const caption = view.caption && !compact ? th.fg("muted", `  ${view.caption}`) : "";
		const heading = truncateToWidth(title + caption, Math.max(1, contentWidth - visibleWidth(badge) - 1), "…", true) + " " + badge;
		const lines = [border(`╭${"─".repeat(width - 4)}×─╮`), row(heading, true, true)];
		this.regions.push({ y: 0, start: width - 3, end: width - 2, action: this.close });
		const label = (text: string) => tint("#8fb9ac", "#436761", t(text) + " ".repeat(Math.max(0, 7 - visibleWidth(t(text)))));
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
		if (view.progress.total && !view.progress.available) lines.push(field("CHECKS", "Verification unavailable"));
		else if (view.progress.total) {
			const { verified, total } = view.progress;
			const count = `${verified}/${total} verified`;
			const size = Math.min(28, goalWidth - count.length - 2);
			const filled = Math.floor(size * verified / total);
			const bar = size >= 6 ? th.fg("success", "━".repeat(filled)) + th.fg("dim", "─".repeat(size - filled)) + "  " : "";
			lines.push(field("CHECKS", bar + count));
		}
		if (view.now) lines.push(field("NOW", view.tone === "warning" ? th.style(view.now, { fg: signal }) : view.now));
		if (view.next) lines.push(field("NEXT", view.next));
		const addButtons = (buttons: { text: string; action?: () => void }[], header: boolean, gap: string) => {
			let text = "", x = 2;
			for (const [buttonIndex, button] of buttons.entries()) {
				if (compact && header && buttonIndex > 1) break;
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
				text: th.fg(control.action ? control.color || "success" : "dim", `[${t(control.label)}]`), action: control.action,
			})), true, " ");
		}
		if (!compact) lines.push(rule());
		addButtons(tabs.map(t).map((name, index) => ({
			text: compact ? th.fg(index === this.tab ? "accent" : "muted", index === this.tab ? `[${name}]` : name) : index === this.tab ? tint("#7fc9ac", "#436761", `● ${name}`) : th.fg("muted", `○ ${name}`),
			action: () => this.openTab(index),
		})), false, compact ? " " : "   ");
		if (!compact) lines.push(rule());
		this.bodyTop = lines.length;
		const conversation = this.showDetails ? view.conversation : view.conversation.map(message => {
			if (message.status !== "ERROR" && (message.intermediate || processKinds.has(message.kind))) return { ...message, collapsed: true };
			return message.detail && message.kind !== "summary" ? { ...message, detail: undefined, meta: undefined } : message;
		});
		const page = tabs[this.tab];
		this.content.setMessages(this.tab === 0 ? conversation : [{ author: t(page), kind: "system", text: page === "Execution" ? view.progress.text : page === "Activity" ? view.activity : view.configuration }]);
		const input = [...this.editor.render(contentWidth)];
		const completing = this.editor.isShowingAutocomplete();
		this.editorHeight = Math.min(input.length, completing ? 6 : 4, Math.max(1, height - lines.length - 6));
		const cursor = input.findIndex(line => line.includes(CURSOR_MARKER));
		if (view.inputHint && !completing && cursor >= 0) input[cursor] = `${input[cursor].trimEnd()}${th.fg("dim", shortHints && view.goal && !this.editor.getText() ? "Message Guard · /" : view.inputHint)}`;
		this.editorOffset = Math.max(0, Math.min(input.length - this.editorHeight, cursor - this.editorHeight + 1));
		const menu = this.completionMenu();
		const showDetailButton = (this.tab === 0 || (page === "Execution" && view.cycles?.entries.length)) && !compact && !menu;
		const footerHeight = showDetailButton ? 4 : 3;
		const showShortcutHint = !compact && !!view.shortcutHint && height - lines.length - this.editorHeight >= footerHeight + 3;
		this.bodyHeight = Math.max(1, height - lines.length - this.editorHeight - footerHeight - Number(showShortcutHint));
		const body = this.scroll.render(contentWidth);
		const rendered = page === "Execution" && view.cycles ? [...cycleLines(view.cycles, contentWidth, th, this.showCycles), "", ...body] : body;
		this.scroll.updateLayout(rendered.length, this.bodyHeight, () => this.tui.requestRender());
		if (this.scrollAfterLayout === "start") this.scroll.scrollToStart();
		if (this.scrollAfterLayout === "end") this.scroll.scrollToEnd();
		this.scrollAfterLayout = undefined;
		const visible = rendered.slice(this.scroll.scrollTop, this.scroll.scrollTop + this.bodyHeight);
		while (visible.length < this.bodyHeight) visible.push("");
		if (menu) {
			const count = Math.min(6, this.bodyHeight, menu.items.length);
			const start = Math.min(Math.max(0, menu.selected - Math.floor(count / 2)), menu.items.length - count);
			const choices = menu.items.slice(start, start + count).map(({ name, hint }, index) => {
				const active = start + index === menu.selected;
				const labelWidth = Math.max(13, ...menu.items.map(item => item.name.length + 1));
				const label = active ? th.fg("accent", `› ${th.bold(name.padEnd(labelWidth))}`) : `  ${name.padEnd(labelWidth)}`;
				return label + th.fg("muted", truncateToWidth(hint, contentWidth - labelWidth - 2, "…"));
			});
			visible.splice(-count, count, ...choices);
		}
		lines.push(...visible.map(text => row(text)), rule());
		if (showDetailButton) {
			const details = t((this.tab === 1 ? this.showCycles : this.showDetails) ? "[− Hide details]" : "[+ Show details]");
			this.regions.push({ y: lines.length, start: 2, end: 2 + visibleWidth(details), action: this.toggleDetails });
			lines.push(row(th.fg("accent", details) + th.fg("muted", " · Ctrl+D")));
		}
		this.editorTop = lines.length;
		lines.push(...input.slice(this.editorOffset, this.editorOffset + this.editorHeight).map(text => row(text)));
		lines.push(row(menu ? th.fg("muted", `↑↓ ${menu.selected + 1}/${menu.items.length} · Tab fill · Esc hide`) : view.messageProgress
			? th.fg("accent", `◌ ${view.messageProgress}`)
			: th.fg("muted", t(compact ? "Tab views · PgUp/Dn · Esc" : "Enter send · Tab views · PgUp/PgDn scroll · Esc close"))));
		if (showShortcutHint) lines.push(row(th.fg("dim", view.shortcutHint!)));
		lines.push(border(`╰${"─".repeat(inner)}╯`));
		return lines;
	}

	invalidate(): void { this.content.invalidate(); this.editor.invalidate(); }
}
