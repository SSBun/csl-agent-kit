import type { ExtensionAPI, ExtensionContext, ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { assessWithEvaluator } from '../lib/guard-evaluator.ts';
import { EmbeddedGuard } from "../lib/embedded-guard.ts";
import { activeGuards, footerLabel, guardLines } from "../lib/guard-label.ts";
import { branchIndex } from "../lib/task-references.ts";
import type { PanelContent } from "../lib/panel.ts";
import { guardDelivery, guardInstructionType } from "../lib/guard-delivery.ts";
import { guardOverlayOptions, runtimePreview } from "../lib/guard-runtime-preview.ts";
import { bindGuardStatus } from "../lib/guard-status.ts";
import { restoreFocusedTask } from "../lib/task-focus.ts";
import { PANEL_READY_EVENT, PANEL_SECTION_EVENT } from "../lib/panel.ts";

const statusKey = "!csl-guard";
const controls = ["pause", "resume", "stop", "restart"];
const actions = ["resolve", "create", "list", "inspect", "open", ...controls, "delete", "schedule", "configure"];
const safe = (s: string) => s.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, " ");
function result(value: unknown) {
	return { content: [{ type: "text" as const, text: JSON.stringify(value) }], details: {} };
}


export default function guardExtension(pi: ExtensionAPI) {
	let runtime: EmbeddedGuard | undefined, ctx: ExtensionContext | undefined;
	let evaluatorContext: ExtensionToolContext | undefined;
	let label = "", unavailable = "Guard requires a persistent main session.";
	let waiting = 0, automatic = false, direct = false, dialog = false, failed = false;
	let cancelDialog: (() => void) | undefined;
	const notify = (message: unknown) => ctx?.ui.notify(safe(String(message)), "error");
	function current() {
		if (!runtime) throw new Error(unavailable);
		return runtime;
	}
	let midnight: ReturnType<typeof setTimeout> | undefined;
	let pulse: ReturnType<typeof setInterval> | undefined;
	function paint() {
		clearTimeout(midnight);
		clearInterval(pulse);
		if (!ctx?.hasUI) return;
		const active = activeGuards(runtime?.list() ?? []);
		const refresh = () => {
			if (!ctx) return;
			label = footerLabel(active[0], ctx.ui.theme, !!runtime);
			ctx.ui.setStatus(statusKey, label);
		};
		refresh();
		if (active[0]?.status === "running" && ctx.mode === "tui") {
			pulse = setInterval(refresh, 500);
			pulse.unref();
		}
		const now = new Date();
		const content: PanelContent = !active.length ? undefined : ctx.mode !== "tui" ? guardLines(active, ctx.ui.theme, 80)
			: (_tui, theme) => ({ render: width => guardLines(active, theme, width), invalidate() {} });
		pi.events.emit(PANEL_SECTION_EVENT, { id: "guards", content });
		if (active.some(row => row.status === "waiting")) {
			const boundary = new Date(now).setHours(24, 0, 0, 0);
			midnight = setTimeout(paint, boundary - now.getTime());
			midnight.unref();
		}
	}
	function control(engine: EmbeddedGuard, action: string, key?: string) {
		const cancel = automatic && key !== undefined && engine.current()?.guardId === key && ["stop", "pause"].includes(action);
		const value = engine.manage(action, key);
		if (cancel) ctx?.abort();
		return value;
	}
	async function panel(key?: string) {
		const engine = current(), context = ctx!;
		if (context.mode !== "tui") throw new Error("Use inspect outside interactive Pi.");
		if (dialog) return;
		dialog = true;
		let view: ReturnType<typeof runtimePreview> | undefined;
		try {
			const rows = engine.list();
			if (!rows.length) return context.ui.notify("No Guard yet. Describe the task, schedule and completion check in the main chat.", "info");
			if (!key && rows.length > 1) {
				const choice = await context.ui.select("Guards", rows.map(g => `${g.guardId}  ${safe(g.plan.name)} · ${g.status}`));
				if (!choice) return;
				key = choice.split(" ")[0];
			}
			const guard = engine.get(key ?? rows[0].guardId);
			await context.ui.custom<void>((tui, theme, _keys, done) => {
				cancelDialog = () => done();
				view = runtimePreview(tui, theme, done, { guard, control(action) {
					try { control(engine, action, guard.guardId); } catch (error) { notify(error); }
				} });
				return view;
			}, { overlay: true, overlayOptions: guardOverlayOptions });
		} finally { view?.dispose(); cancelDialog = undefined; dialog = false; engine.wake(); }
	}
	pi.registerCommand("guard", {
		description: "Inspect or control in-session Guards",
		getArgumentCompletions: prefix => ["list", ...controls, "inspect"].filter(s => s.startsWith(prefix)).map(value => ({ value, label: value })),
		async handler(args, context) {
			ctx = context;
			try {
				const [action, key, extra] = args.trim().split(/\s+/);
				if (!action || ["open", "inspect", "list"].includes(action)) return await panel(key);
				if (extra || !controls.includes(action)) throw new Error("Use /guard or describe changes in the main chat.");
				const rows = current().list();
				const g = control(current(), action, key ?? (rows.length === 1 ? rows[0].guardId : undefined));
				if (!Array.isArray(g)) context.ui.notify(`Guard ${g.guardId} · ${g.status}`, "info");
			} catch (error) { notify(error); }
		},
	});
	pi.registerTool({
		name: "guard_manage", label: "Guard", exposure: "model-only", executionMode: "sequential",
		description: "Manage embedded Guards only on direct user requests. List first. JSON config: name, goal, instruction, mode and criteria (string array). goal mode requires a focused review-locked taskId. loop mode creates a Task per round; supply single-round instruction, schedule {intervalSeconds} or {cron,timeZone}, optional rounds, cadence rate/delay, missed skip/coalesce, durationSeconds, startNow. For external delivery use a dedicated tool returning details.deliveryId and exact match fields, optional minimumDeliverySeconds. No generic shell/browser quota enforcement. Omit mode only for legacy tool/task plans. No implicit approvals. Inspect after changes.",
		parameters: { type: "object", properties: { action: { type: "string", enum: actions }, guardId: { type: "string" }, config: { type: "string" } }, required: ["action"], additionalProperties: false },
		async execute(_id, params, _signal, _update, toolContext) {
			const { action, guardId, config } = params as unknown as { action: string; guardId?: string; config?: string };
			const engine = current();
			if (toolContext && direct && !automatic) evaluatorContext = toolContext;
			if (action === 'inspect' && config) return result(engine.evaluation(guardId,JSON.parse(config).evaluation));
			if (action === "list") return result({ guards: engine.manage(action), legacyIds: engine.legacy });
			if (action !== "inspect" && (!direct || automatic || engine.current())) throw new Error("Guard changes require a direct user turn");
			if (action === "open") { void panel(guardId).catch(notify); return result({ requested: true }); }
			const input = config ? JSON.parse(config) : undefined;
			if (action === "create" && input && typeof input === "object" && !Array.isArray(input) &&
				(input.name === undefined || (typeof input.name === "string" && !input.name.trim()))) {
				const number = input.taskId && ctx && branchIndex(ctx.sessionManager.getBranch()).numbers.get(input.taskId);
				input.name = number ? `T${number}` : "Scheduled Task";
			}
			const value = engine.manage(action, guardId, input);
			if (Array.isArray(value)) return result(value);
			const { history, ...state } = value;
			return result({ ...state, history: history.slice(0, 5).map(({ receipts, ...entry }) => ({ ...entry, calls: receipts.length })) });
		},
	});
	pi.registerTool({
		name: "guard_record_progress", label: "Guard note", exposure: "model-only", executionMode: "sequential",
		description: "Record a note on this Guard attempt. Set blocked for missing authorization, uncertain effects or external holds. Notes cannot prove completion.",
		parameters: { type: "object", properties: { evidence: { type: "string" }, blocked: { type: "boolean" }, wakeId: { type: "string" }, completedUnits: { type: "integer" }, complete: { type: "boolean" } }, required: ["evidence"], additionalProperties: false },
		async execute(_id, params) {
			const note = params as unknown as { evidence: string; blocked?: boolean; wakeId?: string };
			current().note(note.evidence, note.blocked === true, note.wakeId);
			return result({ recorded: true, accepted: false });
		},
	});
	pi.on("session_start", (_event, context) => {
		ctx = context;
		evaluatorContext = undefined;
		const file = context.sessionManager.getSessionFile();
		if (!file) { paint(); return; }
		try {
			runtime = new EmbeddedGuard(file, context.sessionManager.getSessionId(), context.cwd, {
				assess: (input,signal) => {
					if (!evaluatorContext || evaluatorContext.cwd !== context.cwd || evaluatorContext.sessionManager.getSessionId() !== context.sessionManager.getSessionId())
						throw Error('Evaluator needs a current tool context. Inspect the Guard from chat and resume.');
					return assessWithEvaluator(evaluatorContext,pi.getThinkingLevel(),input,signal);
				},
				idle: () => Boolean(ctx && !waiting && ctx.isIdle() && !ctx.hasPendingMessages()),
				focus: () => restoreFocusedTask(ctx!.sessionManager.getBranch()),
				send: (g, a, content) => pi.sendMessage({ customType: guardInstructionType, content, display: true,
					details: { guardId: g.guardId, wakeId: a.attempt } }, { triggerTurn: true, deliverAs: "followUp" }),
				changed: paint, error: notify,
			});
			if (runtime.legacy.length) context.ui.notify("Legacy records retained. No legacy jobs started. Check old deliveries before creating a plan.", "info");
		} catch (error) { unavailable = String(error); notify(error); }
		if (context.mode === "tui") context.ui.setWidget("csl-guard-status", tui => {
			const release = bindGuardStatus(tui, () => label, () => { void panel().catch(notify); });
			return { render: () => [], invalidate() {}, dispose: release };
		}, { placement: "belowEditor" });
		paint();
	});
	const unsubscribe = pi.events.on(PANEL_READY_EVENT, paint);
	pi.on("input", (event, context) => {
		ctx = context; direct = event.source !== "extension" && !automatic;
		if (event.source !== "extension" && runtime?.current()) runtime.interrupt("User input interrupted this delivery");
	});
	pi.on("before_agent_start", (event, context) => {
		ctx = context; failed = false;
		if (event.messageType !== "custom") return;
		direct = false;
		if (event.message.customType !== guardInstructionType) return;
		automatic = true;
		const d = guardDelivery(event.message);
		if (!d || !runtime?.receive(d.guardId, d.wakeId, event.message.content, false)) context.abort();
	});
	pi.on("message_start", ({ message }, context) => {
		if (message.role !== "custom" || message.customType !== guardInstructionType) return;
		automatic = true; direct = false;
		const d = guardDelivery(message);
		if (!d || !runtime?.receive(d.guardId, d.wakeId, message.content, true)) context.abort();
	});
	function batchVerified() {
		const g = runtime?.current();
		return !!g?.plan.tool && !!g.pending && g.pending.receipts.filter(r => r.matched && r.ok).length >= g.plan.minimum;
	}
	// Hide the management schema for this request only. The tool_call gate also
	// covers cached schemas and providers with other request formats.
	pi.on("before_provider_request", event => {
		if (!automatic) return;
		const payload = event.payload as { tools?: { name?: string; function?: { name?: string } }[] };
		if (!Array.isArray(payload?.tools)) return;
		const finished = batchVerified();
		const tools = payload.tools.filter(t => {
			const name = t?.function?.name ?? t?.name;
			return name !== "guard_manage" && !(finished && (name === "guard_record_progress" || name === runtime?.current()?.plan.tool));
		});
		if (tools.length !== payload.tools.length) return { ...payload, tools: tools.length ? tools : undefined };
	});
	let turns = 0;
	pi.on("turn_start", (_event, context) => {
		if (!automatic) return;
		const guard = runtime?.current();
		if (!guard || ++turns > Math.max(32, guard.plan.minimum + 2)) {
			if (guard) runtime?.interrupt("Guard turn budget exhausted. Check effects before continuing.");
			context.abort();
		}
	});
	pi.on("message_end", ({ message }) => { if (message.role === "assistant") failed = message.stopReason !== "stop"; });
	pi.on("tool_call", (event, context) => {
		if (!automatic) return;
		const g = runtime?.current();
		if (!g?.pending?.seen || !runtime?.eligible()) {
			context.abort();
			return { block: true, reason: "Guard delivery no longer active" };
		}
		if (event.toolName === "guard_manage") return { block: true, reason: "Automatic rounds cannot manage Guards. Finish this batch." };
		if (!runtime.reserve(event.toolCallId,event.toolName,event.input)) return {block:true,reason:'Delivery already reserved or outside the round contract'};
		if (event.toolName === g.plan.tool && batchVerified()) {
			return { block: true, reason: "Required calls already succeeded. End this batch." };
		}
	});
	pi.on("tool_execution_start", e => runtime?.toolStart(e.toolCallId, e.toolName));
	pi.on("tool_result", e => { runtime?.toolResult(e.toolCallId, e.toolName, e.input, !e.isError,(e.details as {deliveryId?:unknown}|undefined)?.deliveryId); });
	pi.on("tool_execution_end", e => runtime?.toolEnd(e.toolCallId, e.toolName, !e.isError && e.durationMs !== undefined));
	pi.on("ui_prompt_start", event => { if (event.kind !== "custom" || !dialog) waiting++; });
	pi.on("ui_prompt_end", event => { if (event.kind !== "custom" || !dialog) waiting = Math.max(0, waiting - 1); runtime?.wake(); });
	pi.on("agent_settled", (event, context) => {
		const userAbort = event.aborted && (!automatic || !!runtime?.current());
		ctx = context; automatic = false; direct = false; turns = 0;
		runtime?.settled(userAbort, failed); failed = false;
	});
	pi.on("session_tree", () => runtime?.interrupt("Session branch changed", true));
	pi.on("session_shutdown", () => {
		cancelDialog?.(); unsubscribe(); clearInterval(pulse); clearTimeout(midnight); runtime?.dispose(); runtime = undefined;
		pi.events.emit(PANEL_SECTION_EVENT, { id: "guards", content: undefined });
		if (ctx?.hasUI) {
			ctx.ui.setWidget("csl-guard-status", undefined, { placement: "belowEditor" });
			ctx.ui.setStatus(statusKey, undefined);
		}
		ctx = undefined;
	});
}
