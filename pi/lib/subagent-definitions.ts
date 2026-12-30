import { readFileSync } from "node:fs";
import { intersect, type Policy } from './subagent-policy.ts';
import { parse } from "yaml";

export const THINKING_LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"] as const;
export const agentTypes = ["analysis", "explorer", "worker", "reviewer", "evaluator", "agent"] as const;
export type AgentType = typeof agentTypes[number];
export type RoleCapabilities = { memory?: boolean; rules?: boolean; skills?: boolean | string[]; hostTools?: boolean | string[] };
export type RoleDefinition = {
	name: string; description: string; extends: AgentType; instructions: string;
	permissions?: Policy;
	tools?: string[]; capabilities?: RoleCapabilities; resumable?: boolean;
	model?: string; thinking?: typeof THINKING_LEVELS[number];
	maxTokens?: number; maxTurns?: number; timeoutMs?: number;
};
type Builtin = RoleDefinition & Required<Pick<RoleDefinition, "tools" | "maxTurns" | "timeoutMs" | "resumable">>;
const keys = new Set(["permissions", "name", "description", "extends", "tools", "model", "thinking", "maxTokens", "maxTurns", "timeoutMs", "capabilities", "engine", "resumable"]);
const names = (value: unknown) => Array.isArray(value) && value.every(n => typeof n === "string" && n.trim() && n.length <= 128) && new Set(value).size === value.length;

export function parseRole(name: string, source: "builtin" | "user" | "project", text: string): RoleDefinition {
	const parts = /^---\n([\s\S]+?)\n---\n([\s\S]+)$/.exec(text.replaceAll("\r\n", "\n"));
	if (!parts || !parts[2].trim() || Buffer.byteLength(text) > 32768) throw new Error("Expected YAML front matter and instructions within 32 KiB");
	let data;
	try { data = parse(parts[1], { maxAliasCount: 0, schema: "core", logLevel: "error" }); }
	catch { throw new Error("Invalid role YAML"); }
	const builtin = source === "builtin";
	const standalone = !builtin && data?.extends === undefined && data?.permissions !== undefined;
	if (standalone) {
		intersect(data.permissions);
		if (data.capabilities !== undefined || data.tools !== undefined) throw Error('Declare tools in permissions only');
	} else if (data?.permissions !== undefined) throw Error('Standalone permissions require an independent definition');
	if (!data || typeof data !== "object" || Object.keys(data).some(k => !keys.has(k)) || data.name !== name ||
		!/^[a-z][a-z0-9-]{0,63}$/.test(name) || (builtin && data.extends !== undefined) || (!standalone && !agentTypes.includes(builtin ? name as AgentType : data.extends)) ||
		typeof data.description !== "string" || !data.description.trim() || data.description.length > 300)
		throw new Error("Invalid role name, description, base type or field");
	if (builtin) data.extends = name;
	if (data.tools !== undefined && !names(data.tools)) throw new Error("Invalid tool list");
	if (data.resumable !== undefined && (typeof data.resumable !== "boolean" || (data.resumable && (!builtin || !["analysis", "explorer"].includes(name)))))
		throw new Error("Only built-in analysis and explorer can resume");
	for (const [key, max] of Object.entries({ maxTurns: data.extends === "analysis" ? 30 : 300, timeoutMs: 600000, maxTokens: Number.MAX_SAFE_INTEGER })) {
		if (data[key] !== undefined && (!Number.isSafeInteger(data[key]) || data[key] < 1 || data[key] > max)) throw new Error(`Invalid ${key}`);
	}
	// Accept old role files without exposing an execution switch.
	if (data.engine !== undefined && !["inherit", "session", "core"].includes(data.engine)) throw new Error("Invalid role engine");
	delete data.engine;
	for (const key of ["model", "thinking"]) if (data[key] === "inherit") delete data[key];
	if (source === "project" && (data.model !== undefined || data.thinking !== undefined))
		throw new Error("Project roles must inherit model and thinking");
	if (data.model !== undefined && (typeof data.model !== "string" || !/^[^\s/]+\/\S+$/.test(data.model))) throw new Error("Invalid provider/model");
	if (data.thinking !== undefined && !THINKING_LEVELS.includes(data.thinking)) throw new Error("Invalid thinking level");
	const capabilities = data.capabilities;
	if (capabilities !== undefined) {
		if (data.extends !== "agent" || !capabilities || typeof capabilities !== "object" || Array.isArray(capabilities)) throw new Error("Capabilities require the agent base");
		for (const [key, value] of Object.entries(capabilities)) {
			const selection = key === "skills" || key === "hostTools";
			if (selection ? typeof value !== "boolean" && !names(value) : !["rules", "memory"].includes(key) || typeof value !== "boolean")
				throw new Error(`Invalid role capability: ${key}`);
		}
	}
	return { ...data, instructions: parts[2].trim() };
}

// Bundled definitions are fixed for the lifetime of the loaded extension.
// User and project definitions are re-read and re-authorized by presets().
const definitions = new Map<AgentType, Builtin>();
export function builtinRole(name: AgentType): Builtin {
	if (!agentTypes.includes(name)) throw new Error("Unknown CSL role");
	const cached = definitions.get(name);
	if (cached) return cached;
	const parsed = parseRole(name, "builtin", readFileSync(new URL(`../agents/${name}.md`, import.meta.url), "utf8"));
	if (!parsed.tools || !parsed.maxTurns || !parsed.timeoutMs || parsed.resumable === undefined)
		throw new Error(`Incomplete built-in role: ${name}`);
	Object.freeze(parsed.tools);
	Object.freeze(parsed.capabilities);
	const definition = Object.freeze(parsed) as Builtin;
	definitions.set(name, definition);
	return definition;
}
