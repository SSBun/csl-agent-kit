import { createHash } from "node:crypto";
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parse } from "yaml";
import { settingsPath, THINKING_LEVELS, type ThinkingLevel } from "./csl-settings.ts";

export const agentTypes = ["analysis", "explorer", "worker", "reviewer"] as const;
export type AgentType = typeof agentTypes[number];
export type Preset = {
	name: string; description: string; extends: AgentType; instructions: string;
	source: "user" | "project"; digest: string; tools?: string[];
	model?: string; thinking?: ThinkingLevel; maxTokens?: number; maxTurns?: number; timeoutMs?: number;
};
const id = /^[a-z][a-z0-9-]{0,63}$/;
const keys = new Set(["name", "description", "extends", "tools", "model", "thinking", "maxTokens", "maxTurns", "timeoutMs"]);

function readRegular(path: string) {
	if (realpathSync(path) !== path || !lstatSync(path).isFile()) throw new Error("Expected a regular role file without links");
	const fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
	try {
		const stat = fstatSync(fd);
		if (!stat.isFile() || stat.nlink !== 1 || stat.size > 32768) throw new Error("Role file must be private to one path and at most 32 KiB");
		return readFileSync(fd, "utf8");
	} finally { closeSync(fd); }
}

function parsePreset(name: string, source: Preset["source"], digest: string, text: string): Preset {
	const parts = /^---\n([\s\S]+?)\n---\n([\s\S]+)$/.exec(text.replaceAll("\r\n", "\n"));
	if (!parts || !parts[2].trim()) throw new Error("Expected YAML front matter and instructions");
	let data;
	try { data = parse(parts[1], { maxAliasCount: 0, schema: "core", logLevel: "error" }); }
	catch { throw new Error("Invalid role YAML"); }
	if (!data || typeof data !== "object" || Object.keys(data).some(k => !keys.has(k)) || data.name !== name ||
		!agentTypes.includes(data.extends) || typeof data.description !== "string" || !data.description.trim() || data.description.length > 300)
		throw new Error("Invalid role name, description, base type or field");
	if (data.tools !== undefined && (!Array.isArray(data.tools) || !data.tools.every((t: unknown) => typeof t === "string") || new Set(data.tools).size !== data.tools.length))
		throw new Error("Invalid tool list");
	for (const [key, max] of Object.entries({ maxTurns: data.extends === "analysis" ? 30 : 300, timeoutMs: 600000, maxTokens: Number.MAX_SAFE_INTEGER })) {
		if (data[key] !== undefined && (!Number.isSafeInteger(data[key]) || data[key] < 1 || data[key] > max)) throw new Error(`Invalid ${key}`);
	}
	if (data.model === "inherit") delete data.model;
	if (data.thinking === "inherit") delete data.thinking;
	if (source === "project" && (data.model !== undefined || data.thinking !== undefined)) throw new Error("Project roles must inherit model and thinking");
	if (data.model !== undefined && (typeof data.model !== "string" || !/^[^\s/]+\/\S+$/.test(data.model))) throw new Error("Invalid provider/model");
	if (data.thinking !== undefined && !THINKING_LEVELS.includes(data.thinking)) throw new Error("Invalid thinking level");
	return { ...data, instructions: parts[2].trim(), source, digest };
}

// Resolve on demand so a changed project definition never inherits earlier trust.
export function presets(cwd: string, reserved: Set<string>, only?: string) {
	const root = realpathSync(cwd);
	let home = resolve(dirname(settingsPath()));
	try { home = realpathSync(home); } catch { /* No user configuration yet. */ }
	const roles = new Map<string, Preset>();
	const issues: { name: string; source: string; error: string; digest?: string }[] = [];
	for (const source of ["user", "project"] as const) {
		const dir = source === "user" ? join(home, "agents") : join(root, ".csl-agent-kit", "agents");
		if (source === "project" && dir === join(home, "agents")) continue;
		let files: string[];
		try {
			if (realpathSync(dir) !== dir) throw new Error("Linked role directory");
			files = only ? [`${only}.md`] : readdirSync(dir).filter(f => f.endsWith(".md")).sort();
		} catch (e) {
			if ((e as NodeJS.ErrnoException).code !== "ENOENT") issues.push({ name: "*", source, error: "Unavailable role directory" });
			continue;
		}
		for (const file of files) {
			const name = file.slice(0, -3);
			if (!id.test(name)) continue;
			try {
				const text = readRegular(join(dir, file));
				if (reserved.has(name) || roles.has(name)) throw new Error("Role name already reserved");
				if (source === "user") reserved.add(name);
				const digest = createHash("sha256").update(JSON.stringify([root, name, text])).digest("hex");
				if (source === "project") {
					let trusted = false;
					try { trusted = readRegular(join(home, "trusted-agents", digest)).trim() === digest; } catch { /* Closed by default. */ }
					if (!trusted) { issues.push({ name, source, digest, error: "Project role not trusted" }); continue; }
				}
				roles.set(name, parsePreset(name, source, digest, text));
			} catch (e) {
				if ((e as NodeJS.ErrnoException).code === "ENOENT") continue;
				issues.push({ name, source, error: (e as NodeJS.ErrnoException).code ? "Cannot read role" : (e as Error).message });
			}
		}
	}
	return { roles, issues };
}
