import { openSettings } from "../lib/settings-overlay.ts";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import {
	loadReviewSettings, validateResolvedReview, saveReviewSettings, settingsPath,
	THINKING_LEVELS, type ReviewSettings, type ThinkingLevel,
	resolveTaskMode, saveTaskMode, type TaskMode, type TaskModeScope,
} from "../lib/csl-settings.ts";

const INHERIT = "Inherit from parent";

function pickSetting(ctx: ExtensionContext, title: string, items: string[]) {
	return ctx.ui.select(title, items);
}

function taskModeOptions(ctx: ExtensionContext) {
	return { workspace: ctx.cwd, host: "pi", sessionId: ctx.sessionManager.getSessionId() };
}

const TASK_MODE_STATUS = "csl-task-mode";

function updateTaskModeStatus(ctx: ExtensionContext) {
	if (ctx.mode !== "tui") return;
	const theme = ctx.ui.theme;
	let text: string;
	try {
		const state = resolveTaskMode(taskModeOptions(ctx));
		text = state.mode === "solo"
			? theme.fg("success", "⚡ SOLO")
			: theme.fg("accent", "✋ CONFIRM");
	} catch {
		text = theme.fg("accent", "✋ CONFIRM") + theme.fg("error", " · config error");
	}
	ctx.ui.setStatus(TASK_MODE_STATUS, text);
}

export default function cslSettings(pi: ExtensionAPI) {
	pi.on("session_start", (_event, ctx) => updateTaskModeStatus(ctx));
	pi.on("session_tree", (_event, ctx) => updateTaskModeStatus(ctx));
	pi.on("before_agent_start", (_event, ctx) => updateTaskModeStatus(ctx));
	pi.on("agent_end", (_event, ctx) => updateTaskModeStatus(ctx));
	pi.on("session_shutdown", (_event, ctx) => {
		if (ctx.mode === "tui") ctx.ui.setStatus(TASK_MODE_STATUS, undefined);
	});

	pi.registerCommand("task-mode", {
		description: "Show task mode or set <session|project|global> <confirm|solo|inherit> (SOLO skips framework confirmations)",
		handler: async (args, ctx) => {
			try {
				const parts = args.trim().split(/\s+/).filter(Boolean);
				if (parts.length && !(parts.length === 1 && parts[0] === "show")) {
					if (parts.length !== 2) throw new Error("Usage: /task-mode [show | session|project|global confirm|solo|inherit]");
					saveTaskMode(parts[0] as TaskModeScope, parts[1] as TaskMode, taskModeOptions(ctx));
				}
				const state = resolveTaskMode(taskModeOptions(ctx));
				ctx.ui.notify(`Task mode: ${state.mode} (source: ${state.source}). Session: ${state.layers.session}; project: ${state.layers.project}; global: ${state.layers.global}. Applies on the next agent turn; host approvals and quality gates are unchanged.`, "info");
			} catch (error) {
				ctx.ui.notify(error instanceof Error ? error.message : String(error), "error");
			} finally {
				updateTaskModeStatus(ctx);
			}
		},
	});

	pi.registerCommand("csl-settings", {
		description: "CSL Agent Kit settings",
		handler: async (_args, ctx) => {
			if (ctx.mode !== "tui") {
				ctx.ui.notify("/csl-settings requires Pi TUI. Saved settings still apply to non-interactive reviews.", "warning");
				return;
			}
			try {
				if (typeof ctx.ui.custom === "function") {
					await openSettings(pi, ctx, () => updateTaskModeStatus(ctx));
					return;
				}
				// Compatibility for hosts with only the standard selector.
				const path = settingsPath();
				for (;;) {
					const current = loadReviewSettings(path);
					const modelRow = `Review · Model: ${current.model ?? INHERIT}`;
					const thinkingRow = `Review · Thinking level: ${current.thinking ?? INHERIT}`;
					let modeLabel: string;
					try {
						const state = resolveTaskMode(taskModeOptions(ctx));
						modeLabel = `${state.mode} (${state.source})`;
					} catch { modeLabel = "Configuration error — use /task-mode to repair"; }
					const taskRow = `Task · Confirmation mode: ${modeLabel}`;
					const rows = [modelRow, thinkingRow, taskRow];
					const selected = await pickSetting(ctx, "CSL Agent Kit Settings (changes apply automatically)", rows);
					if (!selected) return;
					if (selected === taskRow) {
						const scope = await pickSetting(ctx, "Task mode scope (session > project > global)", ["session", "project", "global"]);
						if (!scope) continue;
						const mode = await pickSetting(ctx, "Task mode: solo = SOLO (no framework confirmations; host approvals and quality gates remain)", ["inherit", "confirm", "solo"]);
						if (!mode) continue;
						try {
							saveTaskMode(scope as TaskModeScope, mode as TaskMode, taskModeOptions(ctx));
							const state = resolveTaskMode(taskModeOptions(ctx));
							ctx.ui.notify(`Task mode: ${state.mode} (source: ${state.source}); saved ${scope}: ${mode}. Applies on the next agent turn.`, "info");
						} catch (error) {
							ctx.ui.notify(error instanceof Error ? error.message : String(error), "error");
						} finally {
							updateTaskModeStatus(ctx);
						}
						continue;
					}
					let value: string | undefined;
					let field: keyof ReviewSettings;
					if (selected === modelRow) {
						field = "model";
						const models = ctx.modelRegistry.getAvailable().map((model) => `${model.provider}/${model.id}`).sort();
						value = await pickSetting(ctx, "Review model", [INHERIT, ...models]);
					} else if (selected === thinkingRow) {
						field = "thinking";
						value = await pickSetting(ctx, "Review thinking level (off disables thinking)", [INHERIT, ...THINKING_LEVELS]);
					} else {
						continue;
					}
					if (value === undefined) continue;
					try {
						const next = loadReviewSettings(path);
						if (value === INHERIT) delete next[field];
						else if (field === "model") next.model = value;
						else next.thinking = value as ThinkingLevel;
						// Allow each override to be cleared even if the remaining combination is unavailable.
						// The read-only launch resolver still validates the final effective configuration.
						if (value !== INHERIT) validateResolvedReview(next, ctx, pi.getThinkingLevel());
						saveReviewSettings(next, path);
					} catch (error) {
						ctx.ui.notify(error instanceof Error ? error.message : String(error), "error");
					}
				}
			} catch (error) {
				ctx.ui.notify(error instanceof Error ? error.message : String(error), "error");
			} finally {
				updateTaskModeStatus(ctx);
			}
		},
	});
}
