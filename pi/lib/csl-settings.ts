import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { builtinRole, THINKING_LEVELS, type AgentType } from "./subagent-definitions.ts";
import { createRequire } from "node:module";

export type TaskMode = "confirm" | "solo" | "inherit";
export type TaskModeScope = "session" | "project" | "global";
export interface TaskModeOptions { workspace: string; host: string; sessionId?: string }
export interface TaskModeState {
	mode: Exclude<TaskMode, "inherit">;
	source: TaskModeScope | "default";
	layers: Record<TaskModeScope, TaskMode>;
	paths: Record<TaskModeScope, string | null>;
}
const require = createRequire(import.meta.url);
const taskModesPath = require.resolve("../../skills/meta/task-core-lib/shared/lib/task-mode.js");
// Pi reloads this TS module, but native createRequire keeps its own CommonJS cache.
// Evict only this direct, stateless dependency so /reload also picks up mode changes.
delete require.cache[taskModesPath];
const taskModes = require(taskModesPath) as {
	resolveTaskMode(options: TaskModeOptions): TaskModeState;
	saveTaskMode(scope: TaskModeScope, mode: TaskMode, options: TaskModeOptions): string;
};
export const { resolveTaskMode, saveTaskMode } = taskModes;

export { THINKING_LEVELS };
export type ThinkingLevel = (typeof THINKING_LEVELS)[number];
export interface ReviewSettings {
	model?: string;
	thinking?: ThinkingLevel;
}
interface SettingsDocument extends Record<string, unknown> {
	review?: Record<string, unknown>;
}

export function settingsPath(): string {
	return join(process.env.CSL_AGENT_KIT_HOME || join(homedir(), ".csl-agent-kit"), "settings.json");
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readDocument(path: string): SettingsDocument {
	let raw: string;
	try {
		raw = readFileSync(path, "utf8");
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
		throw error;
	}
	const value: unknown = JSON.parse(raw);
	if (!isRecord(value) || (value.review !== undefined && !isRecord(value.review))) {
		throw new Error(`Invalid CSL settings document: ${path}`);
	}
	return value as SettingsDocument;
}

function parseReview(value: Record<string, unknown> = {}): ReviewSettings {
	const result: ReviewSettings = {};
	if (value.model !== undefined && value.model !== null && value.model !== "") {
		if (typeof value.model !== "string" || !/^[^\s/:]+\/[^\s]+$/.test(value.model)
			|| /:(off|minimal|low|medium|high|xhigh|max)$/.test(value.model)) {
			throw new Error("review.model must be a provider/model ID without a thinking suffix");
		}
		result.model = value.model;
	}
	if (value.thinking !== undefined && value.thinking !== null && value.thinking !== "") {
		if (!THINKING_LEVELS.includes(value.thinking as ThinkingLevel)) {
			throw new Error("Invalid review.thinking level");
		}
		result.thinking = value.thinking as ThinkingLevel;
	}
	return result;
}

export function loadReviewSettings(path = settingsPath()): ReviewSettings {
	return parseReview(readDocument(path).review);
}

export function saveReviewSettings(settings: ReviewSettings, path = settingsPath()): void {
	const review = parseReview({ ...settings });
	// Re-read at save time: preserve unrelated settings added while the panel was open.
	const document = readDocument(path);
	const next = { ...document.review };
	delete next.model;
	delete next.thinking;
	Object.assign(next, review);
	if (Object.keys(next).length) document.review = next;
	else delete document.review;
	writeDocument(path, document);
}

export type Profile = "analysis" | "explorer" | "reviewer" | "agent";
export type Limits = { maxTurns: number; timeoutMs: number; maxTokens: number };
export const guardDefaults = require("../../bin/guards/model-settings.js") as {
	loadDefaults(): import("./guard-model.ts").GuardModelSettings | null;
	saveDefaults(settings: import("./guard-model.ts").GuardModelSettings): void;
	clearDefaults(): void;
	policy(input?: unknown): { goalMode: string; schedule: { intervalSeconds?: number; cron?: string; timeZone?: string }; dispatchHooks?: string[] };
};

function section(document: Record<string, unknown>, key: string) {
	const value = document[key];
	if (value === undefined) return {};
	if (!isRecord(value)) throw new Error(`Invalid ${key} settings`);
	return value;
}

export function overrides(profile: Profile | "worker" | "guard", document = readDocument(settingsPath())) {
	return profile === "guard" ? section(document, "guard") : section(section(document, "subagent"), profile);
}

export const maxSubagentRecords = 128;
export function subagentCapacity(document = readDocument(settingsPath())) {
	const values = section(document, "subagent");
	// Respect smaller record budgets from configurations that predate the new default.
	const fallback = typeof values.maxRecords === "number" && values.maxRecords >= 4 ? Math.min(16, values.maxRecords) : 16;
	const concurrency = values.concurrency === undefined ? fallback : values.concurrency;
	if (typeof concurrency !== "number" || !Number.isSafeInteger(concurrency) || concurrency < 1 || concurrency > 64)
		throw new Error("subagent.concurrency must be 1–64");
	const records = values.maxRecords === undefined ? Math.max(32, concurrency) : values.maxRecords;
	if (typeof records !== "number" || !Number.isSafeInteger(records) || records < concurrency || records > maxSubagentRecords)
		throw new Error(`subagent.maxRecords must be ${concurrency}–${maxSubagentRecords}`);
	return { concurrency, maxRecords: records };
}

export function limits(profile: Profile, values = overrides(profile), base: AgentType = profile): Limits {
	const defaults = builtinRole(base);
	function get(key: keyof Limits, fallback: number, max: number) {
		const n = values[key] === undefined ? fallback : values[key];
		if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 1 || n > max) throw new Error(`${profile}.${key} must be 1–${max}`);
		return n;
	}
	return { maxTurns: get("maxTurns", defaults.maxTurns, profile === "analysis" ? 30 : 300),
		timeoutMs: get("timeoutMs", defaults.timeoutMs, 600000), maxTokens: get("maxTokens", defaults.maxTokens ?? Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER) };
}

export const PANEL_STATUS_EVENT = "csl:panel:status-text";
export function panelLanguage() {
	try { return section(readDocument(settingsPath()), "panel").language === "zh-CN" ? "zh-CN" : "en"; }
	catch { return "en"; }
}

export function savePanelLanguage(language: "en" | "zh-CN") {
	const path = settingsPath();
	const document = readDocument(path);
	document.panel = { ...section(document, "panel"), language };
	writeDocument(path, document);
}

export function showPanelStatus() {
	return section(readDocument(settingsPath()), "panel").showStatusText === true;
}
export function savePanelStatus(enabled: boolean) {
	const path = settingsPath();
	const document = readDocument(path);
	document.panel = { ...section(document, "panel"), showStatusText: enabled };
	writeDocument(path, document);
}

export function setOverride(profile: Profile | "worker" | "guard", key: string, value?: unknown) {
	const path = settingsPath();
	const document = readDocument(path);
	const next = { ...overrides(profile, document) };
	if (value === undefined) delete next[key];
	else next[key] = value;
	if (profile === "guard") {
		if (value !== undefined) guardDefaults.policy(next);
		document.guard = next;
	} else {
		if (value !== undefined && profile !== "worker") limits(profile, next);
		document.subagent = { ...section(document, "subagent"), [profile]: next };
	}
	writeDocument(path, document);
}

function writeDocument(path: string, document: SettingsDocument) {
	mkdirSync(dirname(path), { recursive: true });
	const temporary = `${path}.${randomUUID()}.tmp`;
	try {
		writeFileSync(temporary, `${JSON.stringify(document, null, 2)}\n`, { mode: 0o600, flag: "wx" });
		renameSync(temporary, path);
	} finally {
		try { unlinkSync(temporary); } catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
		}
	}
}

export function validateResolvedReview(settings: ReviewSettings, ctx: ExtensionContext, thinking: ThinkingLevel) {
	const resolved = resolveReviewSettings(settings, { model: ctx.model, thinking });
	const model = ctx.modelRegistry.getAvailable().find((item) => `${item.provider}/${item.id}` === resolved.model);
	if (!model) throw new Error(`Review model unavailable: ${resolved.model}. Check your login or /csl-settings.`);
	const level = resolved.thinking;
	const mapped = model.thinkingLevelMap?.[level];
	if ((!model.reasoning && level !== "off") || mapped === null
		|| ((level === "xhigh" || level === "max") && typeof mapped !== "string")) {
		throw new Error(`Review model ${resolved.model} does not support ${level}. Adjust /csl-settings; no automatic fallback is applied.`);
	}
	return resolved;
}

export function resolveReviewSettings(
	settings: ReviewSettings,
	parent: { model?: { provider: string; id: string }; thinking: ThinkingLevel },
) {
	const model = settings.model || (parent.model && `${parent.model.provider}/${parent.model.id}`);
	if (!model) throw new Error("No parent model available; choose a review model in /csl-settings");
	const thinking = settings.thinking ?? parent.thinking;
	return {
		model,
		thinking,
		sources: { model: settings.model ? "configured" : "parent", thinking: settings.thinking ? "configured" : "parent" },
	};
}
