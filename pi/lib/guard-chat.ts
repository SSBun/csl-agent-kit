import { createRequire } from "node:module";
import { getMarkdownTheme, getSelectListTheme, type ExtensionContext, type KeybindingsManager, type Theme } from "@earendil-works/pi-coding-agent";
import { CURSOR_MARKER, Editor, Markdown, ScrollView, matchesKey, truncateToWidth, visibleWidth, type TUI, type TuiMouseEvent } from "@earendil-works/pi-tui";

const require = createRequire(import.meta.url);
type ViewerState = { phase: string; writable: boolean; controller: boolean };
type Viewer = { submit(text: string): Promise<unknown>; close(): void };
type SendInstruction = () => Promise<{ message: string; type: "info" | "warning" }>;
type ManualDispatch = { send: SendInstruction; release: () => void };
type Snapshot = { name: string; phase: string; inputReceipts?: { state: string }[] };

export class GuardChat {
	readonly capturesViewportInput = true;
	private clean: (text: unknown, max?: number) => string = require("../../bin/guards/runtime.js").clean;
	private editor: Editor;
	private markdown = new Markdown("", 0, 0, getMarkdownTheme());
	private scroll = new ScrollView(this.markdown, { follow: "end", overscroll: "contain" });
	private viewer?: Viewer;
	private dispatch?: ManualDispatch;
	private connection = new AbortController();
	private state: ViewerState = { phase: "connecting", writable: false, controller: false };
	private text = "";
	private name = "Guard";
	private disposed = false;
	private finished = false;
	private submitting = false;
	private width = 0;
	private editorTop = 0;
	private editorOffset = 0;
	private editorHeight = 0;

	constructor(private tui: TUI, private theme: Theme, private keys: KeybindingsManager, private done: (dispatch?: ManualDispatch) => void,
		private signal: AbortSignal, targetId: string, guardId?: string) {
		this.editor = new Editor(tui, { borderColor: line => theme.fg("borderMuted", line), selectList: getSelectListTheme() }, { paddingX: 0 });
		this.editor.onChange = () => this.tui.requestRender();
		this.editor.disableSubmit = true;
		this.editor.onSubmit = text => this.submit(text);
		this.signal.addEventListener("abort", this.close, { once: true });
		if (signal.aborted) { this.close(); return; }
		if (!guardId) {
			this.state.phase = "idle";
			this.append("尚未部署 Guard。关闭浮窗后运行 /guard create，输入名称即可进入配置会话。");
			return;
		}
		const { main } = require("../../bin/guards/client.js");
		void main(targetId, guardId, {
			input: false, block: null, history: true, signal: this.connection.signal,
			print: (text: string) => this.append(text),
			onSnapshot: (snapshot: Snapshot) => {
				if (this.disposed) return;
				this.name = this.clean(snapshot.name, 100);
				this.text = "";
				this.markdown.setText("");
				if (snapshot.inputReceipts?.some(input => input.state === "unknown")) this.append("有输入结果未确认，请先检查历史，勿直接重复提交。\n");
			},
			onState: (state: ViewerState) => { if (!this.disposed) { this.state = state; this.tui.requestRender(); } },
			onDispatch: (send: SendInstruction) => {
				if (this.disposed || this.signal.aborted) throw new Error("Guard 浮窗已关闭，指令未发送。");
				this.dispatch = { send, release: () => this.disconnect() };
				this.close();
			},
			onClose: this.close,
		}).then((viewer: Viewer) => {
			if (this.disposed) viewer.close();
			else { this.viewer = viewer; this.editor.disableSubmit = false; this.tui.requestRender(); }
		}).catch((error: Error) => { this.state.phase = "error"; this.append(`\n无法连接 Guard：${error.message}\n`); });
	}

	get focused(): boolean { return this.editor.focused; }
	set focused(value: boolean) { this.editor.focused = value; }

	private append(text: string): void {
		if (this.disposed) return;
		this.text += this.clean(text, 48000);
		if (this.text.length > 48000) this.text = "较早显示内容已截取；重新打开可载入最近公开历史。\n" + this.text.slice(-40000);
		this.markdown.setText(this.text);
		this.tui.requestRender();
	}

	private submit(text: string): void {
		if (!text.trim()) return;
		if (!this.viewer) { this.append("\n当前没有可用的 Guard 连接。\n"); return; }
		this.editor.disableSubmit = true;
		this.submitting = true;
		this.append(`\n\n你（待确认）：${text}\n`);
		void this.viewer.submit(text).then(() => {
			if (!this.disposed) this.editor.addToHistory(text);
		}).catch(() => {
			if (!this.disposed && !this.editor.getExpandedText()) this.editor.setText(text);
		}).finally(() => {
			this.editor.disableSubmit = false;
			this.submitting = false;
			if (!this.disposed) this.tui.requestRender();
		});
	}

	close = (): void => {
		if (this.finished) return;
		this.finished = true;
		this.dispose();
		this.done(this.dispatch);
	};

	private disconnect(): void {
		this.connection.abort();
		this.viewer?.close();
	}

	dispose(): void {
		if (this.disposed) return;
		this.disposed = true;
		this.signal.removeEventListener("abort", this.close);
		if (!this.dispatch) this.disconnect();
	}

	handleInput(data: string): void {
		if (this.keys.matches(data, "tui.select.cancel") || matchesKey(data, "ctrl+c")) { this.close(); return; }
		if (this.submitting && this.keys.matches(data, "tui.input.submit")) { this.append("\n上一次请求仍在确认，当前草稿尚未发送。\n"); return; }
		if (matchesKey(data, "pageUp")) this.scroll.scrollBy(-Math.max(1, this.scroll.viewportHeight - 1));
		else if (matchesKey(data, "pageDown")) this.scroll.scrollBy(Math.max(1, this.scroll.viewportHeight - 1));
		else this.editor.handleInput(data);
		this.tui.requestRender();
	}

	handleMouse(event: TuiMouseEvent) {
		if (event.type === "wheel") { this.scroll.scrollBy(event.wheelDelta || 0); this.tui.requestRender(); return { handled: true }; }
		if (event.type === "click" && event.button === "left" && event.y === 0 && event.x >= this.width - 3) this.close();
		else if (event.y >= this.editorTop && event.y < this.editorTop + this.editorHeight) {
			return this.editor.handleMouse({ ...event, x: event.x - 2, y: event.y - this.editorTop + this.editorOffset }) || { handled: true };
		}
		return { handled: true };
	}

	render(width: number): string[] {
		this.width = width;
		const height = Math.max(1, Math.min(this.tui.terminal.rows - 2, Math.floor(this.tui.terminal.rows * 0.8)));
		if (width < 20 || height < 10) return [truncateToWidth("Guard · 窗口过小，请增大终端；Esc 关闭", Math.max(0, width), "")];
		const inner = width - 2;
		const contentWidth = inner - 2;
		const border = (text: string) => this.theme.fg("accent", text);
		const row = (text: string) => {
			const value = truncateToWidth(` ${text}`, inner, "");
			return border("│") + value + " ".repeat(Math.max(0, inner - visibleWidth(value))) + border("│");
		};
		const input = this.editor.render(contentWidth);
		this.editorHeight = Math.min(input.length, Math.max(3, Math.min(8, height - 7)));
		const cursor = input.findIndex(line => line.includes(CURSOR_MARKER));
		this.editorOffset = Math.max(0, Math.min(input.length - this.editorHeight, cursor - this.editorHeight + 1));
		const bodyHeight = height - this.editorHeight - 5;
		const body = this.scroll.render(contentWidth);
		this.scroll.updateLayout(body.length, bodyHeight, () => this.tui.requestRender());
		const visible = body.slice(this.scroll.scrollTop, this.scroll.scrollTop + bodyHeight);
		while (visible.length < bodyHeight) visible.push("");
		this.editorTop = 3 + bodyHeight;
		const name = this.name.replace(/[\r\n]/g, " ");
		const mode = this.state.phase === "idle" ? "未部署" : this.state.phase === "error" ? "连接失败" : !this.viewer ? "连接中" : this.submitting ? "请求处理中" : this.state.writable ? "可对话" : this.state.controller ? "可控制 · 模型输入未连接" : "只读 / 未连接";
		const phase = this.state.phase === "configuring" ? "待配置" : this.clean(this.state.phase, 100);
		const hint = this.state.phase === "idle" ? "Esc 返回，再运行 /guard create" : "Enter 发送 · Shift+Enter 换行 · PgUp/PgDn 历史 · Esc 返回";
		return [border(`╭${"─".repeat(width - 4)}×─╮`), row(this.theme.bold(`🛡 ${name}`)),
			row(this.theme.fg("muted", `${phase} · ${mode}`)), ...visible.map(row),
			...input.slice(this.editorOffset, this.editorOffset + this.editorHeight).map(row),
			row(this.theme.fg("dim", hint)), border(`╰${"─".repeat(inner)}╯`)];
	}

	invalidate(): void { this.markdown.invalidate(); this.editor.invalidate(); }
}

export async function showGuardChat(ctx: ExtensionContext, targetId: string, guardId: string | undefined, signal: AbortSignal): Promise<void> {
	const dispatch = await ctx.ui.custom<ManualDispatch | undefined>((tui, theme, keys, done) => new GuardChat(tui, theme, keys, done, signal, targetId, guardId), {
		overlay: true, overlayOptions: { anchor: "center", width: "90%", maxHeight: "85%", margin: 1 },
	});
	if (!dispatch) return;
	try {
		if (signal.aborted) return;
		const { message, type } = await dispatch.send();
		ctx.ui.notify(message, type);
	} catch (error) {
		const failure = error as Error & { code?: string };
		const message = failure.code ? `${failure.code}: ${failure.message}` : `${failure.message}。请核对目标会话后再操作。`;
		ctx.ui.notify(message, "warning");
	} finally {
		dispatch.release();
	}
}
