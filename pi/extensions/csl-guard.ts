import type { ExtensionAPI, ExtensionContext, ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { stopExecution, type StopRequest } from "../lib/execution-control.ts";
import { assessWithEvaluator } from "../lib/guard-evaluator.ts";
import { GuardRuntime } from "../lib/guard-runtime.ts";
import { footerLabel, guardLines } from "../lib/guard-label.ts";
import type { Identity } from "../lib/guard-controller.ts";
import type { PanelContent } from "../lib/panel.ts";
import { guardDelivery, guardInstructionType } from "../lib/guard-delivery.ts";
import { guardOverlayOptions, runtimePreview } from "../lib/guard-runtime-preview.ts";
import { bindGuardStatus } from "../lib/guard-status.ts";
import { restoreFocusedTask } from "../lib/task-focus.ts";
import { PANEL_READY_EVENT, PANEL_SECTION_EVENT } from "../lib/panel.ts";

const statusKey = "!csl-guard";
const actions = ["current", "history", "inspect", "create", "update", "pause", "resume", "stop", "reconcile"];
const safe = (s: string) => s.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, " ");
function result(value: unknown) {
	return { content: [{ type: "text" as const, text: JSON.stringify(value) }], details: {} };
}

export default function guardExtension(pi: ExtensionAPI) {
	let runtime: GuardRuntime | undefined, ctx: ExtensionContext | undefined;
	let evaluatorContext: ExtensionToolContext | undefined;
	let label = "",
		unavailable = "Guard requires a persistent main session.";
	let waiting = 0,
		direct = false,
		dialog = false,
		failed = false;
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
		if (!ctx?.hasUI || !ctx.ui.theme) return;
		const active = runtime?.active;
		const refresh = () => {
			if (!ctx) return;
			label = footerLabel(active, ctx.ui.theme, !!runtime);
			ctx.ui.setStatus(statusKey, label);
		};
		refresh();
		if (active?.status === "running" && ctx.mode === "tui") {
			pulse = setInterval(refresh, 500);
			pulse.unref();
		}
		const now = new Date();
		const content: PanelContent = !active
			? undefined
			: ctx.mode !== "tui"
				? guardLines(active, ctx.ui.theme, 80)
				: (_tui, theme) => ({ render: (width) => guardLines(active, theme, width), invalidate() {} });
		pi.events.emit(PANEL_SECTION_EVENT, { id: "guards", content });
		if (active?.status === "pending") {
			const boundary = new Date(now).setHours(24, 0, 0, 0);
			midnight = setTimeout(paint, boundary - now.getTime());
			midnight.unref();
		}
	}
	let automatic: Identity | undefined;
	async function panel() {
		const engine = current(),
			context = ctx!;
		if (context.mode !== "tui") throw new Error("Use inspect outside interactive Pi.");
		if (dialog) return;
		dialog = true;
		let view: ReturnType<typeof runtimePreview> | undefined;
		try {
			await context.ui.custom<void>(
				(tui, theme, _keys, done) => {
					cancelDialog = () => done();
					return (view = runtimePreview(tui, theme, done, engine));
				},
				{ overlay: true, overlayOptions: guardOverlayOptions },
			);
		} finally {
			view?.dispose();
			cancelDialog = undefined;
			dialog = false;
			engine.wake();
		}
	}
	pi.registerCommand("guard", {
		description: "View current mission and history",
		async handler(args, context) {
			ctx = context;
			try {
				if (args.trim()) throw Error("Use /guard to view. Request changes in chat.");
				await panel();
			} catch (e) {
				notify(e);
			}
		},
	});
	pi.registerTool({
		name: "guard_manage",
		label: "Guard",
		exposure: "model-only",
		executionMode: "sequential",
		description:
			"Manage one mission only on direct user requests. Read current before changes. config is JSON. create requires mode, name, instructions. goal requires focused review-locked taskId, goal, criteria. loop requires schedule (intervalSeconds or cron/timeZone), optional runLimit, cadence rate/delay, missed skip/coalesce for rate. Optional durationSeconds, startNow, noProgressLimit. Changes require missionId and revision. update uses patch. reconcile requires runId, attemptId, taskId, taskVersion and evidence. Never repeat uncertain writes. No implicit authorization.",
		parameters: {
			type: "object",
			properties: { action: { type: "string", enum: actions }, config: { type: "string" } },
			required: ["action"],
			additionalProperties: false,
		},
		async execute(_id, params, _signal, _update, context) {
			const p = params as { action: string; config?: string };
			if (!direct || automatic) throw Error("Direct user chat required");
			evaluatorContext = context;
			return result(current().manage(p.action, p.config ? JSON.parse(p.config) : {}));
		},
	});
	pi.registerTool({
		name: "guard_register_task",
		label: "Register run plan",
		exposure: "model-only",
		executionMode: "sequential",
		description: "Register and start this automatic Loop run. Supply JSON with steps or graph and optional required. Every local node needs tracking (none/count/milestone/open). Empty steps require atomicReason. The host binds identity and target.",
		parameters: { type: "object", properties: { plan: { type: "string" } }, required: ["plan"], additionalProperties: false },
		async execute(_id, params) {
			if (!automatic) throw Error("No automatic attempt");
			return result(current().register(automatic, JSON.parse((params as { plan: string }).plan)));
		},
	});
	pi.registerTool({
		name: "guard_record_progress",
		label: "Guard note",
		exposure: "model-only",
		executionMode: "sequential",
		description:
			"Record evidence for this automatic attempt. Set blocked for uncertain effects or authorization holds. Notes cannot prove completion.",
		parameters: {
			type: "object",
			properties: { evidence: { type: "string" }, blocked: { type: "boolean" } },
			required: ["evidence"],
			additionalProperties: false,
		},
		async execute(_id, params) {
			if (!automatic) throw Error("No automatic attempt");
			const p = params as unknown as { evidence: string; blocked?: boolean };
			current().note(automatic, p.evidence, p.blocked === true);
			return result({ recorded: true });
		},
	});
	pi.on("session_start", (_event, context) => {
		runtime?.dispose();
		runtime = undefined;
		automatic = undefined;
		direct = false;
		ctx = context;
		evaluatorContext = undefined;
		const file = context.sessionManager.getSessionFile();
		if (!file) {
			paint();
			return;
		}
		try {
			runtime = new GuardRuntime(file, context.sessionManager.getSessionId(), context.cwd, {
				assess: (input, signal) => {
					if (
						!evaluatorContext ||
						evaluatorContext.cwd !== context.cwd ||
						evaluatorContext.sessionManager.getSessionId() !== context.sessionManager.getSessionId()
					)
						throw Error("Evaluator needs a current tool context. Inspect the Guard from chat and resume.");
					return assessWithEvaluator(evaluatorContext, pi.getThinkingLevel(), input, signal);
				},
				idle: () => Boolean(ctx && !waiting && !automatic && !direct && ctx.isIdle() && !ctx.hasPendingMessages()),
				focus: () => restoreFocusedTask(ctx!.sessionManager.getBranch()),
				send: (details, content) =>
					pi.sendMessage(
						{ customType: guardInstructionType, content, display: true, details },
						{ triggerTurn: true, deliverAs: "followUp" },
					),
				changed: paint,
				error: notify,
			});
		} catch (error) {
			unavailable = String(error);
			notify(error);
		}
		if (context.mode === "tui")
			context.ui.setWidget(
				"csl-guard-status",
				(tui) => {
					const release = bindGuardStatus(
						tui,
						() => label,
						() => {
							void panel().catch(notify);
						},
					);
					return { render: () => [], invalidate() {}, dispose: release };
				},
				{ placement: "belowEditor" },
			);
		paint();
	});
	const unsubscribe = pi.events.on(PANEL_READY_EVENT, paint);
	pi.on("input", (event, context) => {
		ctx = context;
		direct = event.source !== "extension";
		if (event.source !== "extension" && runtime?.active?.attempt)
			runtime.interrupt("User input interrupted this delivery");
	});
	pi.on("before_agent_start", (event, context) => {
		ctx = context;
		failed = false;
		if (event.messageType !== "custom") {
			automatic = undefined;
			return;
		}
		direct = false;
		if (event.message.customType !== guardInstructionType) return;

		const d = guardDelivery(event.message);
		if (!d || !runtime?.receive(d, event.message.content, false)) context.abort();
		else automatic = d;
	});
	pi.on("message_start", ({ message }, context) => {
		if (message.role !== "custom" || message.customType !== guardInstructionType) return;
		direct = false;
		const d = guardDelivery(message);
		if (!d || !runtime?.receive(d, message.content, true)) context.abort();
		else automatic = d;
	});
	// Hide the management schema for this request only. The tool_call gate also
	// covers cached schemas and providers with other request formats.
	pi.on("before_provider_request", (event) => {
		if (!automatic) return;
		const payload = event.payload as { tools?: { name?: string; function?: { name?: string } }[] };
		if (!Array.isArray(payload?.tools)) return;
		const tools = payload.tools.filter((t) => (t.function?.name ?? t.name) !== "guard_manage");
		if (tools.length !== payload.tools.length) return { ...payload, tools: tools.length ? tools : undefined };
	});
	let turns = 0;
	pi.on("turn_start", (_event, context) => {
		if (!automatic) return;
		const guard = runtime?.active;
		if (!guard || ++turns > 32) {
			if (guard) runtime?.interrupt("Guard turn budget exhausted. Check effects before continuing.");
			context.abort();
		}
	});
	pi.on("message_end", ({ message }) => {
		if (message.role === "assistant") failed = message.stopReason !== "stop";
	});
	pi.on("tool_call", (event, context) => {
		if (!automatic) return;
		const g = runtime?.active;
		const gate = runtime?.gate(automatic);
		if (gate === "plan") {
			if (["read", "grep", "find", "ls", "sop_search", "guard_register_task", "guard_record_progress"].includes(event.toolName)) return;
			return { block: true, reason: "Read prerequisites and register a complete run plan before execution." };
		}
		if (gate === "report")
			return { block: true, reason: "Task held or closed. Give the final report without further tools." };
		if (gate !== "allow" || !g || !runtime) {
			context.abort();
			return { block: true, reason: "The mission attempt is no longer active." };
		}
		if (event.toolName === "guard_manage")
			return { block: true, reason: "Automatic attempts cannot manage the mission. Finish the current run." };
	});
	pi.on("ui_prompt_start", (event) => {
		if (event.kind !== "custom" || !dialog) waiting++;
	});
	pi.on("ui_prompt_end", (event) => {
		if (event.kind !== "custom" || !dialog) waiting = Math.max(0, waiting - 1);
		runtime?.wake();
	});
	pi.on("agent_settled", async (event, context) => {
		ctx = context;
		const d = automatic;
		automatic = undefined;
		direct = false;
		turns = 0;
		if (d && event.aborted) {
			try {
				const request: StopRequest = {session: context.sessionManager.getSessionId(), attemptId: d.attemptId};
				pi.events.emit(stopExecution, request);
				if (request.result && (await request.result).safe && runtime?.pauseInterrupted(d)) { failed = false; return; }
			} catch { /* Fall through to unresolved settlement. */ }
		}
		runtime?.settled(d, event.aborted, failed);
		failed = false;
	});
	pi.on("session_tree", () => runtime?.interrupt("Session branch changed", true));
	pi.on("session_shutdown", () => {
		cancelDialog?.();
		unsubscribe();
		clearInterval(pulse);
		clearTimeout(midnight);
		runtime?.dispose();
		runtime = undefined;
		pi.events.emit(PANEL_SECTION_EVENT, { id: "guards", content: undefined });
		if (ctx?.hasUI) {
			ctx.ui.setWidget("csl-guard-status", undefined, { placement: "belowEditor" });
			ctx.ui.setStatus(statusKey, undefined);
		}
		ctx = undefined;
	});
}
