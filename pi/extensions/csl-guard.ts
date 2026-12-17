import { createRequire } from "node:module";
import { join } from "node:path";
import { DynamicBorder, keyHint, getAgentDir, getMarkdownTheme, getPackageDir, UserMessageComponent, VERSION, type ExtensionAPI, type ExtensionContext, type Theme } from "@earendil-works/pi-coding-agent";
import { Input, Text, parseColor, truncateToWidth, visibleWidth, type TUI } from "@earendil-works/pi-tui";
import { bindGuardStatus } from "../lib/guard-status.ts";
import { guardDelivery, guardInstructionType, type GuardDelivery } from "../lib/guard-delivery.ts";
import { guardStatuses, guardStatusText, type GuardDisplay } from "../lib/guard-state.ts";
import { GuardChatSession, showGuardChat } from "../lib/guard-chat.ts";
import { selectGuardModel } from "../lib/guard-model.ts";
import { PANEL_READY_EVENT, PANEL_SECTION_EVENT } from "../lib/panel.ts";

const require = createRequire(import.meta.url);
for (const name of ["bridge", "core", "lifecycle", "deployment", "navigation", "schedule", "runtime", "client", "model-settings", "combined-request", "combined-dispatches", "intent"]) {
	const file = require.resolve(`../../bin/guards/${name}.js`);
	delete require.cache[file];
}
const { TargetBridge } = require("../../bin/guards/bridge.js");
const runtime = require("../../bin/guards/runtime.js");
const navigation = require("../../bin/guards/navigation.js");
const modelSettings = require("../../bin/guards/model-settings.js");

type GuardSummary = GuardDisplay & { guardId: string; name: string; role: string; nextWakeAt: number | null; error?: string };
const guardNameTitle = "Guard name · Next, describe your Goal in chat";
const firstGuardName = "supervisor";

// Pi's standard input dialog accepts a placeholder but does not render it.
function promptFirstGuardName(ctx: ExtensionContext, signal: AbortSignal) {
	return ctx.ui.custom<string | undefined>((_tui, theme, keys, done) => {
		const input = new Input({ placeholder: firstGuardName, placeholderStyle: text => theme.fg("dim", text) });
		const border = new DynamicBorder();
		const title = new Text(theme.fg("accent", guardNameTitle), 1, 0);
		const hints = new Text(`${keyHint("tui.select.confirm", "submit")}  ${keyHint("tui.select.cancel", "cancel")}`, 1, 0);
		const cancel = () => done(undefined);
		signal.addEventListener("abort", cancel, { once: true });
		return {
			get focused() { return input.focused; },
			set focused(value: boolean) { input.focused = value; },
			handleInput(data: string) {
				if (keys.matches(data, "tui.select.cancel")) cancel();
				else if (keys.matches(data, "tui.select.confirm") || data === "\n") done(input.getValue().trim() || firstGuardName);
				else input.handleInput(data);
			},
			render(width: number) {
				const edge = border.render(width);
				return [...edge, "", ...title.render(width), "", ...input.render(width), "", ...hints.render(width), "", ...edge];
			},
			invalidate() { input.invalidate(); title.invalidate(); hints.invalidate(); },
			dispose() { signal.removeEventListener("abort", cancel); },
		};
	});
}

const GUARD_STATUS_KEY = "!csl-guard";
const GUARD_PANEL_TITLE = { dark: parseColor("#7dd3fc"), light: parseColor("#075985") };

function formatGuardStatus(state: GuardDisplay, theme?: Theme): string {
	const text = guardStatusText(state);
	return theme ? theme.style(text, { fg: parseColor(guardStatuses[state.status][theme.appearance]), bold: true }) : text;
}
const GUARD_SUBCOMMANDS = [
	{ value: "model", label: "model", description: "设置新 Guard 的全局默认模型和 thinking 等级" },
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
function history(ctx: ExtensionContext, supervisionStartedAt?: number) {
	return ctx.sessionManager.buildSessionProjection().entries
		.filter(({ sourceEntry }) => !supervisionStartedAt || (sourceEntry.type === "message" || sourceEntry.type === "custom_message" && guardDelivery(sourceEntry)) && Date.parse(sourceEntry.timestamp) > supervisionStartedAt)
		.flatMap(entry => entry.messages
			.filter(message => ["user", "assistant", "toolResult", "custom"].includes(message.role))
			.map(message => {
				const output = messageText(message);
				const error = message.role === "assistant" && message.stopReason === "error" ? message.errorMessage : undefined;
				const text = [output, error].filter(Boolean).join("\n");
				return { id: entry.sourceEntry.id, at: Date.parse(entry.sourceEntry.timestamp), ...(message.role === "toolResult" && message.toolName === "guard_record_progress" && { progressReceipt: true }), role: message.role === "custom" && guardDelivery(message) ? "user" : message.role, text: runtime.clean(text, 1500), truncated: text.length > 1500 };
			}));
}
function taskReference(ctx: ExtensionContext): string | null {
	for (const entry of [...ctx.sessionManager.getBranch()].reverse()) {
		if (entry.type === "custom" && entry.customType === "csl-task-focus") return (entry.data as { taskId?: string })?.taskId || null;
	}
	return null;
}

class GuardSection {
	constructor(private rows: GuardSummary[], private theme: Theme, private open?: (guardId: string) => void) {}
	render(width: number): string[] {
		const heading = this.theme.style("🛡 Guards", { fg: GUARD_PANEL_TITLE[this.theme.appearance], bold: true });
		const hint = this.theme.fg("muted", this.open ? "Click a Guard to chat" : "Use /guard to chat");
		const visible = this.rows.slice(0, 3);
		const extra = this.rows.length - visible.length;
		return [`${heading} · ${hint}`, ...visible.map((row, index) => {
			const branch = this.theme.fg("muted", index === visible.length - 1 ? "└─" : "├─");
			const status = formatGuardStatus(row, this.theme);
			const wake = row.nextWakeAt ? new Date(row.nextWakeAt).toLocaleTimeString() : "—";
			const suffix = ` · ${status} · ${wake}`;
			const name = this.theme.bold(runtime.clean(row.name, 100).replace(/\n/g, " "));
			const role = this.theme.fg("muted", `(${runtime.clean(row.role, 100).replace(/\n/g, " ")})`);
			const identity = truncateToWidth(`${name} ${role}`, Math.max(8, width - visibleWidth(`${branch} ${suffix}`)), "…");
			const detail = runtime.clean(row.error || row.detail || (row.status === "need_attention" ? "Open chat for details" : ""), 120).replace(/\s+/g, " ").trim();
			const hint = truncateToWidth(detail, 56, "…");
			return `${branch} ${identity}${suffix}${hint ? ` · ${this.theme.fg("muted", hint)}` : ""}`;
		}), ...(extra > 0 ? [this.theme.fg("muted", `   ${extra} more · /guard list`)] : [])]
			.map(line => truncateToWidth(line, Math.max(0, width), ""));
	}
	handleMouse(event: { type: string; button: string; y: number }) {
		if (!this.open || event.type !== "click" || event.button !== "left" || event.y < 1 || event.y > Math.min(this.rows.length, 3)) return;
		this.open(this.rows[event.y - 1].guardId);
		return { handled: true, render: false };
	}
	invalidate(): void {}
}

export default function cslGuard(pi: ExtensionAPI): void {
	let bridge: InstanceType<typeof TargetBridge> | undefined;
	let context: ExtensionContext | undefined;
	let panelReady = false;
	let statusLabel = "";
	let statusRows: GuardSummary[] = [];
	let guardTui: TUI | undefined;
	let chatOpening: Promise<void> | undefined;
	let chatAbort: AbortController | undefined;
	const chats = new Map<string, GuardChatSession>();
	let modelAbort: AbortController | undefined;
	const notify = (error: unknown) => context?.ui.notify(runtime.clean(error instanceof Error ? error.message : error), "error");
	const updateStatus = (ctx: ExtensionContext) => {
		const theme = ctx.mode === "tui" ? ctx.ui.theme : undefined;
		const counts = new Map<string, { count: number; state: GuardDisplay }>();
		for (const state of statusRows) {
			const key = guardStatusText(state);
			counts.set(key, { state, count: (counts.get(key)?.count ?? 0) + 1 });
		}
		const phases = [...counts.values()].map(({ count, state }) => `${statusRows.length > 1 ? `${count} ` : ""}${formatGuardStatus(state, theme)}`);
		const label = `🛡 Guard · ${phases.join(" · ") || formatGuardStatus({ status: "idle" }, theme)}`;
		if (label === statusLabel) return;
		statusLabel = label;
		ctx.ui.setStatus(GUARD_STATUS_KEY, label);
	};
	const paint = (rows: GuardSummary[]) => {
		const ctx = context;
		if (!ctx?.hasUI) return;
		statusRows = [...rows].sort((a, b) => Number(b.status === "need_attention") - Number(a.status === "need_attention"));
		updateStatus(ctx);
		const open = (guardId: string) => { void openChat(ctx, { guardId }).catch(notify); };
		pi.events.emit(PANEL_SECTION_EVENT, { id: "guards", content: rows.length ? ctx.mode === "tui"
			? (tui: TUI, theme: Theme) => new GuardSection(statusRows, theme, tui.mode === "fullscreen" ? open : undefined)
			: statusRows.map(row => `Guard ${row.name}: ${formatGuardStatus(row)} · ${row.guardId}`) : undefined });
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
			history: (supervisionStartedAt?: number) => history(context!, supervisionStartedAt),
			deliveryHistory: () => context!.sessionManager.getBranch().flatMap(entry => {
				const { id, timestamp } = entry;
				const at = Date.parse(timestamp);
				if (entry.type === "custom_message") {
					const delivery = guardDelivery(entry);
					return [{ id, at, role: delivery ? "user" : "custom", text: delivery ? messageText(entry) : "", guardDelivery: delivery }];
				}
				if (entry.type === "branch_summary") return [{ id, at, role: "custom", text: "" }];
				if (entry.type !== "message") return [];
				const { message } = entry;
				const stopReason = message.role === "assistant" ? message.stopReason : undefined;
				return [{ id, at, role: message.role, stopReason, text: messageText(message) }];
			}),
			status: () => ({ idle: context!.isIdle(), pending: context!.hasPendingMessages(), task: taskReference(context!), lastResult: [...history(context!)].reverse().find(message => message.role === "assistant")?.text || "" }),
			sendPrompt: (prompt: string, delivery: GuardDelivery) => pi.sendMessage({ customType: guardInstructionType, content: prompt, display: true, details: delivery }, { triggerTurn: true, deliverAs: "followUp" }),
			changed: paint, error: notify,
		});
		bridge.adapter.model = ctx.model && { provider: ctx.model.provider, id: ctx.model.id };
		bridge.adapter.thinkingLevel = ctx.thinkingLevel;
		return bridge;
	};
	const openChat = (ctx: ExtensionContext, { guardId, create }: { guardId?: string; create?: "always" | "if-empty" } = {}): Promise<void> => {
		if (ctx.mode !== "tui") return Promise.reject(new Error(create === "always" ? "非交互模式请使用 /guard create <JSON>。" : "/guard chat 需要 Pi 交互界面。"));
		if (chatOpening) {
			if (create === "always") return Promise.reject(new Error("请先关闭当前 Guard 窗口。"));
			return chatOpening;
		}
		const abort = new AbortController();
		chatAbort = abort;
		const operation = async () => {
			const current = getBridge(ctx);
			const rows: GuardSummary[] = current.summaries();
			if (create === "always" || (create === "if-empty" && !rows.length)) {
				const name = rows.length === 0
					? await promptFirstGuardName(ctx, abort.signal)
					: await ctx.ui.input(guardNameTitle, undefined, { signal: abort.signal });
				if (!name?.trim() || abort.signal.aborted) return;
				const guard = await current.create({ name }, { setupRequired: true });
				guardId = guard.guardId;
			} else if (guardId) current.guard(guardId);
			else if (rows.length === 1) guardId = rows[0].guardId;
			else if (rows.length > 1) {
				const labels = rows.map(row => `${row.name} · ${guardStatusText(row)} · ${row.guardId}`);
				const selected = await ctx.ui.select("选择 Guard 聊天", labels, { signal: abort.signal });
				if (!selected) return;
				guardId = rows[labels.indexOf(selected)].guardId;
			}
			if (guardId) await current.start();
			if (!guardTui) throw new Error("Guard 聊天需要已加载的 Pi 终端界面。");
			if (abort.signal.aborted) return;
			let chat = guardId ? chats.get(guardId) : undefined;
			if (!chat) {
				chat = new GuardChatSession(current.targetId, guardId);
				if (guardId) chats.set(guardId, chat);
			}
			await showGuardChat(ctx, guardTui, chat, abort.signal);
		};
		chatOpening = operation().finally(() => { if (chatAbort === abort) chatAbort = undefined; chatOpening = undefined; });
		return chatOpening;
	};
	const choose = async (ctx: ExtensionContext) => {
		const current = getBridge(ctx);
		const rows: GuardSummary[] = current.summaries();
		if (!rows.length) { ctx.ui.notify("暂无 Guard。用 /guard create 创建。", "info"); return; }
		const labels = rows.map(row => `${row.name} · ${guardStatusText(row)} · ${row.guardId}`);
		const selected = await ctx.ui.select("选择 Guard", labels);
		if (!selected) return;
		const row = rows[labels.indexOf(selected)];
		const action = await ctx.ui.select(row.name, ["chat", "inspect", "pause", "resume", "stop", "restart", "delete"]);
		if (action === "chat") { await openChat(ctx, { guardId: row.guardId }); return; }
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
		if (["pause", "resume", "stop", "restart", "delete", "schedule", "configure"].includes(action)) {
			const result = await current.control(guardId, action, input || {});
			const chat = chats.get(guardId);
			if (action === "delete") {
				chat?.dispose();
				chats.delete(guardId);
			} else if (action === "stop" || action === "restart") chat?.interrupt();
			return result;
		}
		throw new Error("支持 create/list/inspect/open/back/pause/resume/stop/restart/delete/schedule/configure。");
	};

	pi.registerMessageRenderer<GuardDelivery>(guardInstructionType, (message, { outputPad }) =>
		new UserMessageComponent(`🛡 ${messageText(message)}`, getMarkdownTheme(), outputPad));

	pi.registerCommand("guard", {
		description: "管理 Session Guard · 点击查看全部子命令",
		getArgumentCompletions: (prefix) => {
			const suggestions = GUARD_SUBCOMMANDS.filter((item) => item.value.startsWith(prefix.trimStart()));
			return suggestions.length ? suggestions : null;
		},
		handler: async (args, ctx) => {
			try {
				const text = args.trim();
				if (!text) { await openChat(ctx, { create: "if-empty" }); return; }
				if (text === "model") {
					if (modelAbort) throw new Error("请先完成当前 Guard 默认模型选择。");
					const abort = new AbortController();
					modelAbort = abort;
					try {
						const settings = await selectGuardModel(ctx, "Guard 全局默认", modelSettings.loadDefaults() || { model: ctx.model, thinkingLevel: ctx.thinkingLevel }, abort.signal);
						if (settings && !abort.signal.aborted) {
							modelSettings.saveDefaults(settings);
							ctx.ui.notify(`Guard 默认配置已保存：${settings.model.provider}/${settings.model.id} · ${settings.thinkingLevel}。新建 Guard 将使用它。`, "info");
						}
					} finally { if (modelAbort === abort) modelAbort = undefined; }
					return;
				}
				if (text === "create") { await openChat(ctx, { create: "always" }); return; }
				if (text === "manage") { await choose(ctx); return; }
				if (/^chat(?:\s|$)/.test(text)) {
					const parts = text.split(/\s+/);
					if (parts.length > 2) throw new Error("用法：/guard chat [完整ID]");
					await openChat(ctx, { guardId: parts[1] }); return;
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
		name: "guard_record_progress", label: "Record Guard Progress", exposure: "model-only", executionMode: "sequential",
		description: "Record cumulative verified progress for the active automatic Guard attempt. Cite a specific record or artifact. Mark complete only if every agreed condition is verified.",
		parameters: {
			type: "object", additionalProperties: false,
			properties: { wakeId: { type: "string", description: "Optional delivery ID. Omit it to use the active attempt." }, completedUnits: { type: "integer", minimum: 0 }, complete: { type: "boolean" }, evidence: { type: "string" } },
			required: ["completedUnits", "evidence"],
		},
		async execute(_id, params) {
			if (!bridge?.closeServer) throw new Error("There is no active Guard attempt in this session.");
			const value = bridge.recordSupervisionProgress(params);
			return { content: [{ type: "text", text: JSON.stringify(value) }], details: value };
		},
	});
	pi.registerTool({
		name: "guard_manage", label: "Session Guard", exposure: "model-only", executionMode: "sequential",
		description: "按用户要求管理绑定当前 Pi 会话的 Guard。创建前告知用户缺少的监督目标、职责或完成条件，已知值和默认值无需再问。创建不会扩大目标任务授权。配置使用 JSON 字符串。",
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
				guardTui = tui;
				const release = bindGuardStatus(tui, () => statusLabel, () => { if (context) void openChat(context, { create: "if-empty" }).catch(notify); });
				return { render: () => [], invalidate() { if (context) updateStatus(context); }, dispose() { release(); if (guardTui === tui) guardTui = undefined; } };
			}, { placement: "belowEditor" });
		}
		if (!ctx.sessionManager.getSessionFile()) return;
		try {
			const current = getBridge(ctx);
			const owner = runtime.read(join(current.dir, "owner.json"));
			if (event.reason === "reload" && owner?.pid === process.pid && owner.reloading) await current.start({ reload: true });
			else if (current.configs().length) await current.start();
			paint(current.summaries());
		} catch (error) { notify(error); }
	});
	pi.on("model_select", (event, ctx) => { context = ctx; if (bridge) bridge.adapter.model = { provider: event.model.provider, id: event.model.id }; });
	pi.on("input", async (event, ctx) => {
		context = ctx;
		if (!bridge?.closeServer) return;
		if (event.source !== "extension") await bridge.event("input");
	});
	pi.on("before_agent_start", async (event, ctx) => {
		context = ctx;
		if (event.messageType === "custom" && event.message.customType === guardInstructionType) {
			const delivery = guardDelivery(event.message);
			if (!delivery || !bridge?.closeServer || !bridge.canReceive(delivery, messageText(event.message))) { ctx.abort(); return; }
		}
		if (bridge?.closeServer) await bridge.event("running");
	});
	pi.on("message_start", (event, ctx) => {
		if (!bridge?.closeServer || event.message.role !== "custom" || event.message.customType !== guardInstructionType) return;
		const delivery = guardDelivery(event.message);
		const text = messageText(event.message);
		if (!delivery || !bridge.canReceive(delivery, text)) { ctx.abort(); return; }
		bridge.received(delivery, text);
	});
	pi.on("message_end", async (_event, ctx) => { context = ctx; if (bridge?.closeServer) await bridge.event("progress"); });
	pi.on("ui_prompt_start", () => { if (bridge?.closeServer) { bridge.waiting++; bridge.revision++; bridge.tick(); } });
	pi.on("ui_prompt_end", () => { if (bridge?.closeServer) { bridge.waiting = Math.max(0, bridge.waiting - 1); bridge.revision++; bridge.tick(); } });
	pi.on("agent_settled", async (event, ctx) => {
		context = ctx;
		if (!bridge?.closeServer) return;
		const result = [...ctx.sessionManager.getBranch()].reverse().find(entry => entry.type === "message" && entry.message.role === "assistant");
		const failed = result?.type === "message" && result.message.role === "assistant" && result.message.stopReason !== "stop";
		await bridge.event("settled", { aborted: event.aborted, failed, eventId: result?.id });
	});
	pi.on("session_tree", async (_event, ctx) => { context = ctx; if (bridge?.closeServer) await bridge.event("tree"); });
	pi.on("session_shutdown", async event => {
		chatAbort?.abort();
		for (const chat of chats.values()) chat.dispose();
		chats.clear();
		modelAbort?.abort();
		unsubscribe();
		try { await bridge?.shutdown(event.reason); } finally {
			pi.events.emit(PANEL_SECTION_EVENT, { id: "guards", content: undefined });
			if (context?.hasUI) {
				context.ui.setWidget("csl-guard-status", undefined, { placement: "belowEditor" });
				context.ui.setStatus(GUARD_STATUS_KEY, undefined);
				statusLabel = "";
			}
			context = undefined; bridge = undefined;
		}
	});
}
