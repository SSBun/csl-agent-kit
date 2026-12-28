import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { ExtensionAPI, ExtensionContext, SessionEntry } from "@earendil-works/pi-coding-agent";
import { guardDelivery } from "../lib/guard-delivery.ts";
import { formatSopLine, registerSopDiscovery, SOP_CANDIDATES_HOOK_ID, type SopCandidate } from "../lib/sop-discovery.ts";

interface TriggerPrompt {
	id: string;
	content: string;
}

interface ChangedFile {
	path: string;
	operation: "created" | "modified";
}

interface TriggerContext {
	sessionId?: string;
	prompt?: string;
	toolName?: string;
	toolCommand?: string;
	toolSuccess?: boolean;
	compactTrigger?: string;
	changedFiles?: ChangedFile[] | null;
	nativeEvent?: string;
	nativePayload?: object;
}

interface TitleHookModule {
	titleResultFile(requestId: string): string;
}

interface AgentHooksModule {
	createEvent(input: {
		event: string;
		host: string;
		workspace: string;
		sessionId?: string | null;
		prompt?: string | null;
		tool?: object | null;
		compact?: object | null;
		changedFiles?: ChangedFile[] | null;
		nativeEvent?: string | null;
		nativePayload?: object;
	}): object;
	runEvent(
		payload: object,
		options: { host: string; workspace: string; hookInputs?: Record<string, object>; onlyHooks?: string[] },
	): { prompts: TriggerPrompt[]; diagnostics: string[]; blocked: boolean; reason?: string };
}

interface AgentHooksRuleEntry {
	id: string;
	rule: {
		event: string;
		action: string;
		script?: string;
		timeout?: number;
		enabled: boolean;
	};
	valid: boolean;
	scope: string;
	errors: { code: string }[];
}

const require = createRequire(import.meta.url);
const baseDir = dirname(fileURLToPath(import.meta.url));
const packageRoot = join(baseDir, "..", "..");
const agentHooks = require(
	join(packageRoot, "skills", "meta", "agent-hooks", "scripts", "agent-hooks.js"),
) as AgentHooksModule;
const titleHook = require(
	join(packageRoot, "skills", "meta", "agent-hooks", "scripts", "refresh-tab-title.js"),
) as TitleHookModule;
const { taskModePrompt } = require(
	join(packageRoot, "skills", "meta", "task-core-lib", "shared", "lib", "task-mode.js"),
) as { taskModePrompt(options: { workspace: string; host: string; sessionId: string }): string };

const MUTATING_TOOLS = new Set(["bash", "edit", "write", "apply_patch"]);
const PI_FILE_TOOLS = new Set(["edit", "write"]);
const DESIGN_FETCH_TOOL = /mcp__.*figma.*(get_design_context|get_metadata|get_screenshot|get_figjam|get_variable_defs|get_libraries|search_design_system)|mcp__mastergo_magic_mcp.*(getDesignSections|getDsl|getD2c|getMeta|getDesignTexts|getDesignSvgs|extractSvg)/i;
const DESIGN_REMINDER = [
	"CSL Agent Kit reminder: Figma/MasterGo design data was fetched.",
	"Before implementing or summarizing the UI, use the figma-describe skill to produce a framework-agnostic description of layer hierarchy, layout, spacing, typography, colors, repeated components, and visual states.",
	"Skip this only when the user explicitly asks to bypass figma-describe for this turn.",
].join("\n");

const DEFAULT_SCRIPT_TIMEOUT = 10;
const MAX_OUTPUT = 64 * 1024;
const TITLE_HOOK_ID = "inner:refresh-tab-title";
const CONTRACT_HOOK_ID = "inner:csl-agent-kit-contract";
const PROMPT_CONTEXT_SECTION = "csl_prompt_context";
const MAX_TITLE_CONTEXT = 12_000;
const TITLE_RESULT_TIMEOUT = 25_000;
const TITLE_RESULT_POLL_INTERVAL = 100;

function toolCategory(toolName: string | null): string | null {
	if (toolName === "bash") return "shell";
	if (toolName && ["edit", "write", "apply_patch"].includes(toolName)) return "file";
	if (typeof toolName === "string" && toolName.startsWith("mcp__")) return "mcp";
	return toolName ? "tool" : null;
}

/**
 * Build an Agent Hooks event payload for a Pi hook event.
 * Normalize Pi events for Agent Hooks.
 */
function buildPayload(
	event: string,
	workspace: string,
	context: TriggerContext,
) {
	const toolName = context.toolName ?? null;
	const tool =
		event === "before-tool" || event === "after-tool"
			? {
					name: toolName,
					category: toolCategory(toolName),
					command: context.toolCommand ?? null,
					success: context.toolSuccess ?? null,
				}
			: null;
	const prompt = event === "prompt-submit" || event === "session-start" ? (context.prompt ?? null) : null;
	const compact =
		event === "before-compact" || event === "after-compact" ? { trigger: context.compactTrigger ?? null } : null;
	return agentHooks.createEvent({
		event,
		host: "pi",
		workspace,
		sessionId: context.sessionId ?? null,
		prompt,
		tool,
		compact,
		changedFiles: context.changedFiles ?? null,
		nativeEvent: context.nativeEvent ?? null,
		nativePayload: context.nativePayload,
	});
}

function messageText(content: unknown): string {
	if (typeof content === "string") return content.trim();
	if (!Array.isArray(content)) return "";
	return content
		.filter((part): part is { type: "text"; text: string } =>
			Boolean(part) && typeof part === "object" && part.type === "text" && typeof part.text === "string",
		)
		.map((part) => part.text.trim())
		.filter(Boolean)
		.join("\n");
}

export function buildTitleContext(entries: SessionEntry[], latestPrompt: string): string {
	const sections: string[] = [];
	let lastUserText = "";

	for (const entry of entries) {
		if (entry.type !== "message" || (entry.message.role !== "user" && entry.message.role !== "assistant")) continue;
		const text = messageText(entry.message.content);
		if (!text) continue;
		if (entry.message.role === "user") lastUserText = text;
		sections.push(`${entry.message.role === "user" ? "User" : "Assistant"}: ${text}`);
	}

	const latest = latestPrompt.trim();
	if (latest && latest !== lastUserText) sections.push(`User: ${latest}`);

	const chars = Array.from(sections.join("\n\n"));
	if (chars.length <= MAX_TITLE_CONTEXT) return chars.join("");
	const marker = Array.from("[older conversation omitted]\n\n");
	return [...marker, ...chars.slice(-(MAX_TITLE_CONTEXT - marker.length))].join("");
}

function latestUserPrompt(entries: SessionEntry[]): string {
	for (let i = entries.length - 1; i >= 0; i -= 1) {
		const entry = entries[i];
		if (entry.type !== "message" || entry.message.role !== "user") continue;
		const text = messageText(entry.message.content);
		if (text) return text;
	}
	return "";
}

function pendingFileChange(
	toolName: string,
	input: { path?: string },
	workspace: string,
): ChangedFile | null {
	if (!PI_FILE_TOOLS.has(toolName) || typeof input.path !== "string") return null;

	const absolutePath = resolve(workspace, input.path);
	const workspacePath = relative(workspace, absolutePath);
	if (!workspacePath || workspacePath === ".." || workspacePath.startsWith(`..${sep}`) || isAbsolute(workspacePath)) {
		return null;
	}

	return {
		path: workspacePath.split(sep).join("/"),
		operation: toolName === "write" && !existsSync(absolutePath) ? "created" : "modified",
	};
}

/**
 * Join Agent Hooks inject-prompt outputs into a labelled context block.
 */
function formatPrompts(prompts: TriggerPrompt[]): string {
	return prompts.map((prompt) => `[Agent Hooks ${prompt.id}]\n${prompt.content}`).join("\n\n");
}

interface TitleRefreshResult {
	ok: boolean;
	changed?: boolean;
	title?: string;
	reason?: string;
}

function watchTitleResult(requestId: string, ctx: { ui: { notify(message: string, level?: "info" | "warning" | "error"): void } }): void {
	const resultFile = titleHook.titleResultFile(requestId);
	const deadline = Date.now() + TITLE_RESULT_TIMEOUT;

	const poll = () => {
		let result: TitleRefreshResult | undefined;
		try {
			result = JSON.parse(readFileSync(resultFile, "utf8")) as TitleRefreshResult;
			unlinkSync(resultFile);
		} catch {
			// The detached worker has not published its result yet.
		}

		if (result) {
			if (result.ok) {
				ctx.ui.notify(
					result.changed
						? `Tab title refreshed: ${result.title || "(unnamed)"}`
						: `Tab title unchanged: ${result.title || "current title"}`,
					"info",
				);
			} else {
				ctx.ui.notify(
					`Tab title refresh failed: ${(result.reason || "unknown error").replace(/-/g, " ")}`,
					"error",
				);
			}
			return;
		}

		if (Date.now() >= deadline) {
			ctx.ui.notify("Tab title refresh failed: timed out", "error");
			return;
		}
		setTimeout(poll, TITLE_RESULT_POLL_INTERVAL);
	};

	setTimeout(poll, TITLE_RESULT_POLL_INTERVAL);
}

export default function cslContextHooks(pi: ExtensionAPI) {
	const cliHint: string = require(join(packageRoot, "bin", "launcher.js")).loadCli();
	const sopDiscovery = registerSopDiscovery(pi);
	let sessionPrompts: TriggerPrompt[] = [];
	let initialSubmissionDispatched = false;
	let queuedPromptContexts: string[] | undefined;
	let queuedBatchApplied = false;
	let activeCandidates: SopCandidate[] = [];
	let toolReminderShown = false;
	const pendingFileChanges = new Map<string, ChangedFile>();

	/**
	 * Run Agent Hooks for `event` and return the prompts to inject.
	 * Fail open: any runtime error yields no prompts (Pi keeps running).
	 */
	function triggerPrompts(
		event: string,
		workspace: string,
		context: TriggerContext = {},
		options: { hookInputs?: Record<string, object>; onlyHooks?: string[]; onError?: (error: unknown) => void } = {},
	): TriggerPrompt[] {
		try {
			const payload = buildPayload(event, workspace, context);
			const result = agentHooks.runEvent(payload, { host: "pi", workspace, hookInputs: options.hookInputs, onlyHooks: options.onlyHooks });
			return result.prompts;
		} catch (error) {
			options.onError?.(error);
			return [];
		}
	}

	function submittedPromptContext(prompt: string, ctx: ExtensionContext, nativeEvent: string): string {
		toolReminderShown = false;
		const sessionContext = buildTitleContext(ctx.sessionManager.buildContextEntries(), prompt);
		const prompts = triggerPrompts("prompt-submit", ctx.cwd, {
			prompt,
			sessionId: ctx.sessionManager.getSessionId(),
			nativeEvent,
		}, {
			hookInputs: {
				[TITLE_HOOK_ID]: { sessionContext },
				[SOP_CANDIDATES_HOOK_ID]: { structuredCandidates: true, seen: sopDiscovery.startSubmission(prompt, ctx) },
			},
		});
		const candidates = prompts.find(({ id }) => id === SOP_CANDIDATES_HOOK_ID);
		activeCandidates = [];
		if (candidates) {
			try {
				const parsed: unknown = JSON.parse(candidates.content);
				if (Array.isArray(parsed)) activeCandidates = sopDiscovery.acceptNew(parsed);
			} catch {
				// An incomplete script response provides no candidates.
			}
		}
		return formatTriggerContext(prompts.filter(({ id }) => id !== SOP_CANDIDATES_HOOK_ID), activeCandidates);
	}

	/**
	 * Run Agent Hooks run-script rules for `event`. Best-effort: scripts execute
	 * via spawnSync with the Agent Hooks environment, but their
	 * stdout is not surfaced to the model on Pi (no inject channel for these
	 * events). Use this for side-effect scripts (notifications, indexing).
	 */
	function triggerScripts(event: string, workspace: string, context: TriggerContext = {}): void {
		try {
			const payload = buildPayload(event, workspace, context);
			// runEvent already executes scripts; we call it purely for its
			// side effects here. Diagnostics are ignored on Pi.
			agentHooks.runEvent(payload, { host: "pi", workspace });
		} catch {
			// fail open
		}
	}

	pi.on("session_start", async (event, ctx) => {
		pendingFileChanges.clear();
		sopDiscovery.reset();
		sessionPrompts = triggerPrompts("session-start", ctx.cwd, {
			sessionId: ctx.sessionManager.getSessionId(),
			nativeEvent: "session_start",
			nativePayload: { source: event.reason },
		}, { hookInputs: { [CONTRACT_HOOK_ID]: { deferTaskMode: true } } });
	});

	pi.on("session_tree", () => {
		sopDiscovery.reset();
		activeCandidates = [];
	});

	pi.on("session_compact", async (_event, ctx) => {
		// after-compact: side-effect scripts only
		triggerScripts("after-compact", ctx.cwd);
	});

	pi.on("before_agent_start", async (event, ctx) => {
		const prompt = event.messageType === "user" ? event.prompt
			: guardDelivery(event.message) && typeof event.message.content === "string" ? event.message.content : undefined;
		activeCandidates = [];
		toolReminderShown = false;
		queuedPromptContexts = undefined;
		queuedBatchApplied = false;
		initialSubmissionDispatched = prompt !== undefined;
		const promptContext = prompt === undefined ? "" : submittedPromptContext(prompt, ctx, "before_agent_start");
		const sessionContext = [formatTriggerContext(sessionPrompts, []), cliHint].filter(Boolean).join("\n\n");
		const mode = sessionPrompts.some(({ id }) => id === CONTRACT_HOOK_ID)
			? taskModePrompt({ workspace: ctx.cwd, host: "pi", sessionId: ctx.sessionManager.getSessionId() })
			: "";

		// Pi persists a system patch only when a named section changes.
		const { sections, forceSystemPrompt } = event.systemPromptOptions;
		if (sessionContext) sections.csl_session_context = sessionContext;
		delete sections.csl_sops;
		if (mode) sections.csl_task_mode = mode;
		if (promptContext) sections[PROMPT_CONTEXT_SECTION] = promptContext;
		if (forceSystemPrompt !== undefined) {
			const additions = [sessionContext, mode, promptContext].filter(Boolean);
			if (additions.length > 0) return { systemPrompt: [event.systemPrompt, ...additions].join("\n\n") };
		}
	});

	pi.on("message_start", (event, ctx) => {
		const { message } = event;
		const prompt = message.role === "user" ? messageText(message.content)
			: message.role === "custom" && guardDelivery(message) && typeof message.content === "string" ? message.content : undefined;
		if (prompt === undefined) return;
		// The run's first submission was dispatched before the message entered the loop.
		if (initialSubmissionDispatched) {
			initialSubmissionDispatched = false;
			return;
		}
		if (!queuedPromptContexts || queuedBatchApplied) queuedPromptContexts = [];
		queuedBatchApplied = false;
		const context = submittedPromptContext(prompt, ctx, "message_start");
		if (context) queuedPromptContexts.push(context);
	});

	pi.on("context_with_system", (event) => {
		// Strip old catalog text from request history as well as the active prompt state.
		const hasLegacyCatalog = event.messages.some((message) => message.role === "system" && message.sections && "csl_sops" in message.sections);
		if (!hasLegacyCatalog && !queuedPromptContexts) return;
		const messages = hasLegacyCatalog ? event.messages.map((message) => {
			if (message.role !== "system" || !message.sections || !("csl_sops" in message.sections)) return message;
			const sections = { ...message.sections };
			delete sections.csl_sops;
			return { ...message, sections };
		}) : event.messages;
		if (!queuedPromptContexts) return { messages };
		queuedBatchApplied = true;
		return {
			messages: [...messages, {
				role: "system",
				content: "",
				sections: { [PROMPT_CONTEXT_SECTION]: queuedPromptContexts.join("\n\n") || null },
				timestamp: Date.now(),
			}],
		};
	});

	pi.on("session_before_compact", async (_event, ctx) => {
		// before-compact: side-effect scripts only (no inject channel)
		triggerScripts("before-compact", ctx.cwd);
		return undefined;
	});

	pi.on("tool_call", async (event, ctx) => {
		const input = (event as { input?: { command?: string } }).input ?? {};
		try {
			const payload = buildPayload("before-tool", ctx.cwd, {
				toolName: event.toolName,
				toolCommand: input.command,
				nativeEvent: "tool_call",
			});
			const result = agentHooks.runEvent(payload, { host: "pi", workspace: ctx.cwd });
			if (result.blocked) return { block: true, reason: result.reason || "Blocked by Agent Hooks" };
		} catch (error) {
			return { block: true, reason: `Agent Hooks 检查失败：${error instanceof Error ? error.message : String(error)}` };
		}

		if (toolReminderShown || activeCandidates.length === 0 || !MUTATING_TOOLS.has(event.toolName)) {
			return undefined;
		}
		toolReminderShown = true;
		ctx.ui.notify(
			`SOP reminder: ${activeCandidates.map((candidate) => candidate.name).join(", ")}`,
			"info",
		);
		return undefined;
	});

	pi.on("tool_execution_start", async (event, ctx) => {
		const change = pendingFileChange(event.toolName, event.args, ctx.cwd);
		if (change) pendingFileChanges.set(event.toolCallId, change);
		else pendingFileChanges.delete(event.toolCallId);
	});

	pi.on("tool_result", async (event, ctx) => {
		const input = (event as { input?: { command?: string; path?: string } }).input ?? {};
		const pendingChange = pendingFileChanges.get(event.toolCallId) ?? pendingFileChange(event.toolName, input, ctx.cwd);
		pendingFileChanges.delete(event.toolCallId);
		let changedFiles: ChangedFile[] | null = null;
		if (PI_FILE_TOOLS.has(event.toolName)) {
			changedFiles = !event.isError && pendingChange ? [pendingChange] : [];
		}

		// after-tool inject: rewrite tool_result content with Agent Hooks prompts.
		const prompts = triggerPrompts("after-tool", ctx.cwd, {
			toolName: event.toolName,
			toolCommand: input.command,
			toolSuccess: !event.isError,
			changedFiles,
			nativeEvent: "tool_result",
		});
		const triggerBlock = prompts.length > 0 ? `\n\n${formatPrompts(prompts)}` : "";

		const isDesignFetch = !event.isError && isDesignFetchTool(event.toolName);
		const hasReminder = event.content.some(
			(item) => item.type === "text" && item.text.includes("CSL Agent Kit reminder"),
		);
		const designBlock = isDesignFetch && !hasReminder ? DESIGN_REMINDER : "";

		const fileCandidates = event.toolName === "read" && !event.isError && typeof input.path === "string"
			? sopDiscovery.fileCandidates(input.path, messageText(event.content), ctx) : [];
		if (fileCandidates.length > 0) {
			activeCandidates = fileCandidates;
			toolReminderShown = false;
		}
		const sopBlock = formatTriggerContext([], fileCandidates);
		const addendum = [designBlock, triggerBlock.trim(), sopBlock].filter(Boolean).join("\n\n");
		if (!addendum) return undefined;
		return {
			content: [...event.content, { type: "text" as const, text: addendum }],
		};
	});

	pi.on("agent_end", async (_event, ctx) => {
		// stop: side-effect scripts only
		triggerScripts("stop", ctx.cwd);
		return undefined;
	});

	pi.registerCommand("title", {
		description: "Force-refresh the terminal tab title for the current thread",
		handler: async (args, ctx) => {
			const entries = ctx.sessionManager.buildContextEntries();
			const requestedTitle = args.trim();
			const prompt = requestedTitle || latestUserPrompt(entries) || "(manual refresh)";
			const sessionContext = buildTitleContext(entries, prompt);
			const requestId = randomUUID();
			let dispatchFailed = false;
			triggerPrompts(
				"prompt-submit",
				ctx.cwd,
				{ prompt, sessionId: ctx.sessionManager.getSessionId() },
				{
					onlyHooks: [TITLE_HOOK_ID],
					hookInputs: { [TITLE_HOOK_ID]: { sessionContext, requestId } },
					onError(error) {
						dispatchFailed = true;
						ctx.ui.notify(
							`Tab title refresh failed: ${error instanceof Error ? error.message : String(error)}`,
							"error",
						);
					},
				},
			);
			if (!dispatchFailed) watchTitleResult(requestId, ctx);
		},
	});
}

export function formatTriggerContext(triggerPrompts: TriggerPrompt[], candidates: SopCandidate[]): string {
	if (triggerPrompts.length === 0 && candidates.length === 0) return "";

	const sections = ["## CSL Agent Kit User Context"];
	if (triggerPrompts.length > 0) {
		sections.push(
			"### Agent Hooks session prompts",
			...triggerPrompts.map((prompt) => `[Agent Hooks ${prompt.id}]\n${prompt.content}`),
		);
	}

	if (candidates.length > 0) {
		sections.push("### Likely SOP Candidates For This Prompt", ...candidates.map(formatSopLine),
			"Read the full applicable SOP before acting and check its completion criteria.");
	}

	return sections.join("\n");
}

export function isDesignFetchTool(toolName: string): boolean {
	return DESIGN_FETCH_TOOL.test(toolName);
}
