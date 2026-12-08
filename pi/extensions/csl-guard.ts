import { createRequire } from "node:module";
import { join } from "node:path";
import { getAgentDir, getPackageDir, VERSION, type ExtensionAPI, type ExtensionContext, type Theme } from "@earendil-works/pi-coding-agent";
import { truncateToWidth } from "@earendil-works/pi-tui";
import { bindGuardStatus } from "../lib/guard-status.ts";
import { showGuardChat } from "../lib/guard-chat.ts";
import { PANEL_READY_EVENT, PANEL_SECTION_EVENT } from "../lib/panel.ts";

const require = createRequire(import.meta.url);
for (const name of ["bridge", "deployment", "navigation", "schedule", "runtime", "client"]) {
	const file = require.resolve(`../../bin/guards/${name}.js`);
	delete require.cache[file];
}
const { TargetBridge } = require("../../bin/guards/bridge.js");
const runtime = require("../../bin/guards/runtime.js");
const navigation = require("../../bin/guards/navigation.js");

type GuardSummary = { guardId: string; name: string; role: string; phase: string; nextWakeAt: number | null; lastAction: string };
const GUARD_STATUS_KEY = "!csl-guard";
const GUARD_SUBCOMMANDS = [
	{ value: "create", label: "create [JSON]", description: "配置并创建 Guard" },
	{ value: "chat", label: "chat [ID]", description: "在当前 Pi 界面打开 Guard 聊天" },
	{ value: "list", label: "list", description: "列出当前会话的 Guard" },
	{ value: "manage", label: "manage", description: "打开管理菜单" },
	{ value: "inspect", label: "inspect <ID>", description: "查看 Guard 的状态与配置" },
	{ value: "open", label: "open <ID>", description: "在 Rex 中打开 Guard 查看窗口" },
	{ value: "attach", label: "attach <ID>", description: "同 open，连接 Guard 查看窗口" },
	{ value: "back", label: "back <ID>", description: "返回绑定的 Rex 工作会话" },
	{ value: "pause", label: "pause <ID>", description: "暂停自动监督" },
	{ value: "resume", label: "resume <ID>", description: "恢复监督" },
	{ value: "stop", label: "stop <ID>", description: "停止 Guard，保留记录" },
	{ value: "restart", label: "restart <ID>", description: "重启同一个 Guard" },
	{ value: "delete", label: "delete <ID>", description: "停止 Guard 并删除定义，保留会话记录" },
	{ value: "schedule", label: "schedule <ID> <JSON>", description: "更新唤醒计划" },
	{ value: "configure", label: "configure <ID> <JSON>", description: "更新角色、目标、职责或完成条件" },
];

function messageText(message: unknown): string {
	const content = (message as { content?: unknown } | undefined)?.content;
	if (typeof content === "string") return content;
	return Array.isArray(content) ? content.filter(block => block?.type === "text").map(block => block.text).join("\n") : "";
}
function history(ctx: ExtensionContext) {
	return ctx.sessionManager.buildSessionProjection().entries.flatMap(entry => entry.messages
		.filter(message => ["user", "assistant", "toolResult", "custom"].includes(message.role))
		.map(message => ({ id: entry.sourceEntry.id, role: message.role, text: runtime.clean(messageText(message), 1500), truncated: messageText(message).length > 1500 })));
}
function taskReference(ctx: ExtensionContext): string | null {
	for (const entry of [...ctx.sessionManager.getBranch()].reverse()) {
		if (entry.type === "custom" && entry.customType === "csl-task-focus") return (entry.data as { taskId?: string })?.taskId || null;
	}
	return null;
}

class GuardSection {
	constructor(private rows: GuardSummary[], private theme: Theme, private open: (guardId: string) => void) {}
	render(width: number): string[] {
		const visible = this.rows.slice(0, 3);
		return ["🛡 Guards · /guard 查看与管理", ...visible.map((row, index) => {
			const wake = row.nextWakeAt ? new Date(row.nextWakeAt).toLocaleTimeString() : "—";
			const color = row.phase === "disconnected" || row.phase === "needs_attention" ? "warning" : "muted";
			return `${index === visible.length - 1 ? "└─" : "├─"} ${runtime.clean(row.name, 100)} (${runtime.clean(row.role, 100)}) · ${this.theme.fg(color, row.phase)} · ${wake} · ${runtime.clean(row.lastAction, 500)}`;
		}), ...(this.rows.length > 3 ? [`   另有 ${this.rows.length - 3} 个 Guard；/guard list 查看全部`] : [])]
			.map(line => truncateToWidth(line.replace(/\n/g, " "), Math.max(0, width), ""));
	}
	handleMouse(event: { type: string; button: string; y: number }) {
		if (event.type !== "click" || event.button !== "left" || event.y < 1 || event.y > Math.min(this.rows.length, 3)) return;
		this.open(this.rows[event.y - 1].guardId);
		return { handled: true, render: false };
	}
	invalidate(): void {}
}

export default function cslGuard(pi: ExtensionAPI): void {
	let bridge: InstanceType<typeof TargetBridge> | undefined;
	let context: ExtensionContext | undefined;
	let panelReady = false;
	let statusLabel = "🛡 Guard · idle";
	let entryOpening: Promise<unknown> | undefined;
	let chatOpening: Promise<void> | undefined;
	let chatAbort: AbortController | undefined;
	const notify = (error: unknown) => context?.ui.notify(runtime.clean(error instanceof Error ? error.message : error), "error");
	const paint = (rows: GuardSummary[]) => {
		if (!context?.hasUI) return;
		const phases = [...new Set(rows.map(row => row.phase))].map(phase => `${rows.filter(row => row.phase === phase).length} ${phase}`);
		statusLabel = `🛡 Guard · ${rows.length === 0 ? "idle" : rows.length === 1 ? rows[0].phase : phases.join(" · ")}`;
		context.ui.setStatus(GUARD_STATUS_KEY, statusLabel);
		pi.events.emit(PANEL_SECTION_EVENT, { id: "guards", content: rows.length ? context.mode === "tui"
			? (_tui: unknown, theme: Theme) => new GuardSection(rows, theme, guardId => { void navigation.open(bridge, guardId).catch(notify); })
			: rows.map(row => `Guard ${row.name}: ${row.phase} · ${row.guardId}`) : undefined });
	};
	const unsubscribe = pi.events.on(PANEL_READY_EVENT, () => { panelReady = true; if (bridge) paint(bridge.summaries()); });
	const getBridge = (ctx: ExtensionContext) => {
		context = ctx;
		const sessionFile = ctx.sessionManager.getSessionFile();
		if (!sessionFile) throw new Error("Guard 需要持久工作会话；请先保存当前 Pi 会话。");
		if (!bridge) bridge = new TargetBridge({
			sessionId: ctx.sessionManager.getSessionId(), sessionFile, cwd: ctx.cwd,
			model: ctx.model && { provider: ctx.model.provider, id: ctx.model.id }, thinkingLevel: ctx.thinkingLevel,
			agentDir: getAgentDir(), sdkEntry: join(getPackageDir(), "dist/index.js"), sdkVersion: VERSION,
			targetBlock: process.env.REX_BLOCK,
			history: () => history(context!),
			status: () => ({ idle: context!.isIdle(), pending: context!.hasPendingMessages(), task: taskReference(context!), lastResult: [...history(context!)].reverse().find(message => message.role === "assistant")?.text || "" }),
			sendPrompt: (prompt: string) => pi.sendUserMessage(prompt, { deliverAs: "followUp", expandPromptTemplates: false }),
			changed: paint, error: notify,
		});
		bridge.adapter.model = ctx.model && { provider: ctx.model.provider, id: ctx.model.id };
		bridge.adapter.thinkingLevel = ctx.thinkingLevel;
		return bridge;
	};
	const openEntry = (ctx: ExtensionContext): Promise<unknown> => {
		if (entryOpening) return entryOpening;
		const operation = async () => {
			const current = getBridge(ctx);
			const rows: GuardSummary[] = current.summaries();
			if (!rows.length) return navigation.openDeployment(current);
			if (rows.length === 1) return navigation.open(current, rows[0].guardId);
			const labels = rows.map(row => `${row.name} · ${row.phase} · ${row.guardId}`);
			const selected = await ctx.ui.select("选择 Guard 会话", labels);
			if (selected) return navigation.open(current, rows[labels.indexOf(selected)].guardId);
		};
		entryOpening = operation().finally(() => { entryOpening = undefined; });
		return entryOpening;
	};
	const openChat = (ctx: ExtensionContext, guardId?: string): Promise<void> => {
		if (ctx.mode !== "tui") return Promise.reject(new Error("/guard chat 需要 Pi 交互界面。"));
		if (chatOpening) return chatOpening;
		const abort = new AbortController();
		chatAbort = abort;
		const operation = async () => {
			const current = getBridge(ctx);
			const rows: GuardSummary[] = current.summaries();
			if (guardId) current.guard(guardId);
			else if (rows.length === 1) guardId = rows[0].guardId;
			else if (rows.length > 1) {
				const labels = rows.map(row => `${row.name} · ${row.phase} · ${row.guardId}`);
				const selected = await ctx.ui.select("选择 Guard 聊天", labels, { signal: abort.signal });
				if (!selected) return;
				guardId = rows[labels.indexOf(selected)].guardId;
			}
			if (guardId) await current.start();
			if (!abort.signal.aborted) await showGuardChat(ctx, current.targetId, guardId, abort.signal);
		};
		chatOpening = operation().finally(() => { if (chatAbort === abort) chatAbort = undefined; chatOpening = undefined; });
		return chatOpening;
	};
	const prepare = async (ctx: ExtensionContext) => {
		if (ctx.mode !== "tui") throw new Error("非交互模式请使用 /guard create <JSON>。");
		if (chatOpening) throw new Error("请先关闭当前 Guard 聊天窗口。");
		const name = await ctx.ui.input("Guard 名称 · 内置角色 Session Guard");
		if (!name?.trim()) return;
		const current = getBridge(ctx);
		const guard = await current.create({ name }, { setupRequired: true });
		await openChat(ctx, guard.guardId);
	};
	const choose = async (ctx: ExtensionContext) => {
		const current = getBridge(ctx);
		const rows: GuardSummary[] = current.summaries();
		if (!rows.length) { ctx.ui.notify("暂无 Guard。用 /guard create 创建。", "info"); return; }
		const labels = rows.map(row => `${row.name} · ${row.phase} · ${row.guardId}`);
		const selected = await ctx.ui.select("选择 Guard", labels);
		if (!selected) return;
		const row = rows[labels.indexOf(selected)];
		const action = await ctx.ui.select(row.name, ["open", "inspect", "pause", "resume", "stop", "restart", "delete"]);
		if (action) {
			const result = await manage(action, row.guardId, undefined, ctx);
			if (result !== undefined && action === "inspect") ctx.ui.notify(JSON.stringify(result, null, 2), "info");
		}
	};
	const manage = async (action: string, guardId: string | undefined, input: unknown, ctx: ExtensionContext) => {
		const current = getBridge(ctx);
		if (action === "list") return current.summaries();
		if (action === "create") {
			if (!panelReady) ctx.ui.notify("统一面板未加载；请同时启用 csl-panel、csl-task-overlay 和 csl-guard。", "warning");
			return current.create(input);
		}
		if (!guardId) throw new Error("请使用 /guard list 中的完整 Guard ID。");
		if (action === "inspect") return current.summaries().find((row: GuardSummary) => row.guardId === guardId) || current.guard(guardId);
		if (action === "open" || action === "attach") return navigation.open(current, guardId);
		if (action === "back") return navigation.back(current.guard(guardId).targetBlock);
		if (["pause", "resume", "stop", "restart", "delete", "schedule", "configure"].includes(action)) return current.control(guardId, action, input || {});
		throw new Error("支持 create/list/inspect/open/back/pause/resume/stop/restart/delete/schedule/configure。");
	};

	pi.registerCommand("guard", {
		description: "管理 Session Guard · 点击查看全部子命令",
		getArgumentCompletions: (prefix) => {
			const suggestions = GUARD_SUBCOMMANDS.filter((item) => item.value.startsWith(prefix.trimStart()));
			return suggestions.length ? suggestions : null;
		},
		handler: async (args, ctx) => {
			try {
				const text = args.trim();
				if (!text) { await openEntry(ctx); return; }
				if (text === "create") { await prepare(ctx); return; }
				if (text === "manage") { await choose(ctx); return; }
				if (/^chat(?:\s|$)/.test(text)) {
					const parts = text.split(/\s+/);
					if (parts.length > 2) throw new Error("用法：/guard chat [完整ID]");
					await openChat(ctx, parts[1]); return;
				}
				const [action, rest = ""] = [text.split(/\s/, 1)[0], text.slice(text.split(/\s/, 1)[0].length).trim()];
				const guardId = action === "create" ? undefined : rest.split(/\s/, 1)[0];
				const json = action === "create" ? rest : rest.slice((guardId || "").length).trim();
				const result = await manage(action, guardId, json ? JSON.parse(json) : undefined, ctx);
				if (result !== undefined) ctx.ui.notify(JSON.stringify(result, null, 2), "info");
			} catch (error) { notify(error); }
		},
	});
	pi.registerTool({
		name: "guard_manage", label: "Session Guard", exposure: "model-only", executionMode: "sequential",
		description: "按用户要求管理绑定当前 Pi 会话的 Guard；创建不会扩大目标任务授权。配置使用JSON字符串。",
		parameters: { type: "object", properties: { action: { type: "string", enum: ["create", "list", "inspect", "open", "pause", "resume", "stop", "restart", "delete", "schedule", "configure"] }, guardId: { type: "string" }, config: { type: "string" } }, required: ["action"], additionalProperties: false },
		async execute(_id, params, _signal, _update, ctx) {
			const input = params as unknown as { action: string; guardId?: string; config?: string };
			const value = await manage(input.action, input.guardId, input.config ? JSON.parse(input.config) : undefined, ctx);
			return { content: [{ type: "text", text: JSON.stringify(value ?? { cancelled: true }) }], details: value };
		},
	});
	pi.on("session_start", async (event, ctx) => {
		context = ctx;
		paint([]);
		if (ctx.mode === "tui") {
			ctx.ui.addAutocompleteProvider(provider => ({
				triggerCharacters: provider.triggerCharacters,
				getSuggestions: (...args) => provider.getSuggestions(...args),
				shouldTriggerFileCompletion: (...args) => provider.shouldTriggerFileCompletion?.(...args) ?? true,
				applyCompletion(lines, line, col, item, prefix) {
					const completion = provider.applyCompletion(lines, line, col, item, prefix);
					const draft = completion.lines[0];
					if (item.value === "guard" && /^\/[a-z-]*$/i.test(prefix) && completion.lines.length === 1 && draft?.trim() === "/guard") {
						// The editor inserts the command and closes its menu before another menu can open.
						queueMicrotask(() => {
							if (ctx.ui.getEditorText() !== draft) return;
							const labels = GUARD_SUBCOMMANDS.map(({ label, description }) => `${label} · ${description}`);
							void ctx.ui.select("选择 Guard 子命令", labels).then(selected => {
								const command = selected && GUARD_SUBCOMMANDS[labels.indexOf(selected)];
								if (command && ctx.ui.getEditorText() === draft) ctx.ui.setEditorText(`${draft.trimEnd()} ${command.value} `);
							}).catch(notify);
						});
					}
					return completion;
				},
			}));
			ctx.ui.setWidget("csl-guard-status", tui => {
				const release = bindGuardStatus(tui, () => statusLabel, () => { if (context) void openEntry(context).catch(notify); });
				return { render: () => [], invalidate() {}, dispose: release };
			}, { placement: "belowEditor" });
		}
		if (!ctx.sessionManager.getSessionFile()) return;
		try {
			const current = getBridge(ctx);
			const owner = runtime.read(join(current.dir, "owner.json"));
			if (event.reason === "reload" && owner?.pid === process.pid && owner.reloading) await current.start({ reload: true });
			paint(current.summaries());
		} catch (error) { notify(error); }
	});
	pi.on("model_select", (event, ctx) => { context = ctx; if (bridge) bridge.adapter.model = { provider: event.model.provider, id: event.model.id }; });
	pi.on("input", async (event, ctx) => {
		context = ctx;
		if (!bridge?.closeServer) return;
		if (event.source === "extension" && /^\[CSL Guard /.test(event.text)) {
			if (bridge.stopped || bridge.closed || bridge.waiting) return { action: "handled" as const };
			return;
		}
		if (event.source !== "extension") await bridge.event("input");
	});
	pi.on("before_agent_start", async (_event, ctx) => { context = ctx; if (bridge?.closeServer) await bridge.event("running"); });
	pi.on("message_start", event => { if (bridge?.closeServer && event.message.role === "user") bridge.received(messageText(event.message)); });
	pi.on("message_end", async (_event, ctx) => { context = ctx; if (bridge?.closeServer) await bridge.event("progress"); });
	pi.on("ui_prompt_start", () => { if (bridge?.closeServer) { bridge.waiting++; bridge.revision++; bridge.tick(); } });
	pi.on("ui_prompt_end", () => { if (bridge?.closeServer) { bridge.waiting = Math.max(0, bridge.waiting - 1); bridge.revision++; bridge.tick(); } });
	pi.on("agent_settled", async (event, ctx) => {
		context = ctx;
		if (!bridge?.closeServer) return;
		await bridge.event("settled", { aborted: event.aborted });
		const last = [...ctx.sessionManager.buildSessionProjection().messages].reverse().find(message => message.role === "assistant");
		if (last?.role === "assistant" && last.stopReason === "error" && !event.aborted) await bridge.event("error");
	});
	pi.on("session_tree", async (_event, ctx) => { context = ctx; if (bridge?.closeServer) await bridge.event("tree"); });
	pi.on("session_shutdown", async event => {
		chatAbort?.abort();
		unsubscribe();
		try { await bridge?.shutdown(event.reason); } finally {
			pi.events.emit(PANEL_SECTION_EVENT, { id: "guards", content: undefined });
			if (context?.hasUI) {
				context.ui.setWidget("csl-guard-status", undefined, { placement: "belowEditor" });
				context.ui.setStatus(GUARD_STATUS_KEY, undefined);
			}
			context = undefined; bridge = undefined;
		}
	});
}
