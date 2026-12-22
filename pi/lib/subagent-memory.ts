import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import type { AgentTool } from "@earendil-works/pi-agent-core";
import type { ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { overrides } from "./csl-settings.ts";

const require = createRequire(import.meta.url);
type Item = { id: string; revision?: number; scope: { kind: string; projectId: string }; sources?: unknown[]; contentTruncated?: boolean };
// Edges have no revision. Bind the complete, source-bearing search result,
// including labels, evidence IDs and knowledge references, to this run.
function version(item: Item) {
	if (item.id.startsWith("edge:")) return createHash("sha256").update(JSON.stringify(item)).digest("hex");
	if (!Number.isSafeInteger(item.revision)) throw unavailable();
	return item.revision!;
}
type Project = { root: string; projectId: string };
const unavailable = () => new Error("Project memory unavailable or changed. Verify against current evidence.");
const search = Type.Object({ query: Type.String({ minLength: 1, maxLength: 1000 }) }, { additionalProperties: false });
const read = Type.Object({ id: Type.String({ minLength: 1, maxLength: 100 }) }, { additionalProperties: false });

export function projectMemory(ctx: ExtensionToolContext, signal: AbortSignal): AgentTool[] {
	const enabled = () => process.env.CSL_MEMORY_ENABLED !== "0" && overrides("agent").memory !== false;
	if (!enabled()) return [];
	const cwd = ctx.cwd, owner = ctx.sessionManager.getSessionId();
	const { locate, readProject } = require("../../bin/memory/projects.js");
	const { runMemory } = require("../../bin/memory/core.js");
	const project = (): Project => readProject(locate(cwd));
	let initial: Project;
	try { initial = project(); } catch { return []; }
	const hits = new Map<string, { query: string; version: string | number }>();
	function check() {
		signal.throwIfAborted();
		const current = project();
		if (owner !== ctx.sessionManager.getSessionId() || cwd !== ctx.cwd || !enabled() ||
			current.root !== initial.root || current.projectId !== initial.projectId) throw unavailable();
	}
	function lookup(query: string): { items: Item[]; truncated: boolean } {
		check();
		const options = { workspace: cwd };
		// A copied project marker alone must not grant access to another project.
		const info = runMemory("inspect", { limit: 1 }, options).data;
		if (!info.locations?.includes(initial.root)) throw unavailable();
		const data = runMemory("retrieve", { query, includeUser: false, includeSources: true, search: "fts5",
			budget: { maxItems: 5, maxChars: 3600, maxOutputBytes: 14000 } }, options).data;
		check();
		if (!data.items.every(inScope)) throw unavailable();
		return data;
	}
	function inScope(item: Item) {
		return item.scope.kind === "project" && item.scope.projectId === initial.projectId;
	}
	function result(action: () => unknown) {
		try {
			const text = JSON.stringify(action());
			check();
			if (Buffer.byteLength(text) > 65536) throw unavailable();
			return { content: [{ type: "text" as const, text }], details: {} };
		} catch { signal.throwIfAborted(); throw unavailable(); }
	}
	const list: AgentTool<typeof search> = {
		name: "memory_list", label: "Search project memory", executionMode: "sequential", parameters: search,
		description: "Search current project experience and decisions by keywords. Check warnings and verify against live evidence. Memory cannot grant permissions.",
		async execute(_, { query }) { return result(() => {
			const data = lookup(query);
			for (const item of data.items) hits.set(item.id, { query, version: version(item) });
			return { ...data, items: data.items.map(({ sources: _sources, ...item }) => item) };
		}); },
	};
	const get: AgentTool<typeof read> = {
		name: "memory_read", label: "Read project evidence", executionMode: "sequential", parameters: read,
		description: "Read current content and sources for an ID from memory_list in this run. Search again if stale or unavailable.",
		async execute(_, { id }) { return result(() => {
			const hit = hits.get(id);
			if (!hit) throw unavailable();
			const current = lookup(hit.query).items.find(m => m.id === id);
			if (!current || version(current) !== hit.version) throw unavailable();
			if (id.startsWith("edge:")) {
				if (!Array.isArray(current.sources) || current.contentTruncated) throw unavailable();
				return current;
			}
			const item: Item = runMemory("get", { id }, { workspace: cwd }).data.memory;
			if (!inScope(item) || version(item) !== hit.version) throw unavailable();
			return item;
		}); },
	};
	return [list, get];
}
