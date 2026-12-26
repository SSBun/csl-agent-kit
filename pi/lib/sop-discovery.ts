import { createRequire } from "node:module";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { restoreFocusedTask } from "./task-focus.ts";

export const SOP_CANDIDATES_HOOK_ID = "inner:sop-candidates";

export interface SopCandidate {
	name: string;
	when_to_use: string;
	do_not_use_when?: string | string[];
	globs: string[];
	category?: string;
	source: string;
	file: string;
	reason: string;
}

interface SopQuery {
	workspace: string;
	query?: string;
	explicitQuery?: boolean;
	operation?: string;
	filePath?: string;
	fileEvidence?: string;
	requirePath?: boolean;
}

const require = createRequire(import.meta.url);
const { searchSops, workspaceFile } = require("../../skills/meta/agent-sops/scripts/sop-candidates.js") as {
	searchSops(options: SopQuery): SopCandidate[];
	workspaceFile(workspace: string, file: string): string;
};
const { resolveEntry } = require("../../skills/meta/agent-hooks/scripts/lib/store.js");
const { ruleStatus } = require("../../skills/meta/agent-hooks/scripts/lib/runtime.js");
import { store } from "./task-store.ts";

function focusedTaskQuery(workspace: string, taskId: string | undefined): string {
	if (!taskId) return "";
	try {
		const task = store(workspace, "show", "task", taskId);
		if (task.status !== "in_progress") return "";
		const scope = typeof task.scope === "string" ? task.scope : Object.values(task.scope ?? {}).flat().join("\n");
		return [task.title, ...task.targets.flatMap(({ description, acceptanceCriteria }: { description: string; acceptanceCriteria?: string[] }) => [description, ...acceptanceCriteria ?? []]), scope].join("\n").slice(0, 8_192);
	} catch {
		return "";
	}
}

export function formatSopLine(sop: SopCandidate): string {
	const globs = sop.globs.length ? ` [globs: ${sop.globs.join(", ")}]` : "";
	const category = typeof sop.category === "string" && sop.category.trim() ? ` [category: ${sop.category.trim()}]` : "";
	const exclusions = [sop.do_not_use_when ?? []].flat().join(" / ");
	return [
		`- ${sop.name}: ${sop.when_to_use}${category}${globs} (${sop.source}: ${sop.file})`,
		`  Match: ${sop.reason}.`,
		exclusions && `  Do not use when: ${exclusions}`,
	].filter(Boolean).join("\n");
}

export function registerSopDiscovery(pi: ExtensionAPI) {
	let currentScope: string | undefined;
	let latestPrompt = "";
	const seen = new Set<string>();
	const searchedFiles = new Set<string>();

	function reset(): void {
		currentScope = undefined;
		latestPrompt = "";
		seen.clear();
		searchedFiles.clear();
	}

	function enterScope(ctx: ExtensionContext): string | undefined {
		const taskId = restoreFocusedTask(ctx.sessionManager.getBranch());
		const scope = JSON.stringify([ctx.cwd, taskId]);
		if (scope !== currentScope) {
			latestPrompt = "";
			seen.clear();
			searchedFiles.clear();
			currentScope = scope;
		}
		return taskId;
	}

	function acceptNew(candidates: SopCandidate[]): SopCandidate[] {
		const fresh = candidates.filter(({ file }) => !seen.has(file)).slice(0, 3);
		for (const sop of fresh) seen.add(sop.file);
		return fresh;
	}

	pi.registerTool({
		name: "sop_search",
		label: "Search SOPs",
		description: "Search the local SOP catalog. Returns applicability, exclusions, match reasons, and paths to read.",
		promptSnippet: "Search SOPs by name, task, path, or operation.",
		promptGuidelines: [
			"After any required Task Target confirmation and before implementation, use sop_search with useTask and onlyNew. Supply verified project, path, or operation clues when available.",
			"For direct edits without a prior read, signing, packaging, or publishing, search the relevant path or operation before acting if the available SOP suggestions do not cover it. Read the applicable SOP in full and check its completion criteria.",
		],
		parameters: {
			type: "object",
			properties: {
				query: { type: "string", description: "SOP name, name keywords, description phrase, or alias" },
				operation: { type: "string", description: "Known project type or planned operation" },
				filePath: { type: "string", description: "File path within this workspace" },
				useTask: { type: "boolean", description: "Include the current Task title, target, and scope" },
				onlyNew: { type: "boolean", description: "Return only SOPs not yet suggested for this task" },
				offset: { type: "integer", minimum: 0, description: "Start at this result index when browsing or searching" },
			},
			additionalProperties: false,
		},
		async execute(_callId, params, _signal, _onUpdate, ctx) {
			const taskId = enterScope(ctx);
			const query = typeof params.query === "string" ? params.query.trim() : "";
			const filePath = typeof params.filePath === "string" ? params.filePath.trim() : "";
			const requestedOperation = typeof params.operation === "string" ? params.operation.trim() : "";
			if (filePath && !workspaceFile(ctx.cwd, filePath)) {
				return { content: [{ type: "text", text: "Provide a file path within this workspace." }], details: {} };
			}
			const browsing = !query && !requestedOperation && !filePath && !params.useTask;
			const task = params.useTask ? focusedTaskQuery(ctx.cwd, taskId) || latestPrompt : "";
			const operation = [requestedOperation, task].filter(Boolean).join("\n");
			if (!browsing && !query && !operation && !filePath) {
				return { content: [{ type: "text", text: "No current Task to search. Supply a name, file path, or operation." }], details: {} };
			}
			const matches = searchSops({ workspace: ctx.cwd, query, operation, filePath, explicitQuery: true });
			const available = params.onlyNew ? matches.filter(({ file }) => !seen.has(file)) : matches;
			const offset = typeof params.offset === "number" && Number.isSafeInteger(params.offset) ? params.offset : 0;
			const start = params.onlyNew ? 0 : Math.max(0, offset);
			const page = available.slice(start, start + (params.onlyNew ? 3 : 12));
			const nextOffset = start + page.length;
			if (!browsing) for (const sop of page) seen.add(sop.file);
			const text = page.length > 0 ? [
				...page.map(formatSopLine),
				"Read the full applicable SOP before acting.",
				!params.onlyNew && nextOffset < available.length ? `More results are available. Use offset ${nextOffset}.` : "",
			].filter(Boolean).join("\n") : params.onlyNew ? "No new matching SOPs." : "No matching SOPs on this page.";
			return { content: [{ type: "text", text }], details: { matches: page.length } };
		},
	});

	return {
		reset,
		acceptNew,
		startSubmission(prompt: string, ctx: ExtensionContext): string[] {
			const taskId = enterScope(ctx);
			if (!focusedTaskQuery(ctx.cwd, taskId)) {
				seen.clear();
				searchedFiles.clear();
			}
			latestPrompt = prompt;
			return [...seen];
		},
		fileCandidates(filePath: string, fileEvidence: string, ctx: ExtensionContext): SopCandidate[] {
			const taskId = enterScope(ctx);
			const file = workspaceFile(ctx.cwd, filePath);
			if (!file) return [];
			try {
				const status = ruleStatus(resolveEntry(SOP_CANDIDATES_HOOK_ID, ctx.cwd), "pi");
				if (status.effective !== "active") return [];
				const operation = focusedTaskQuery(ctx.cwd, taskId) || latestPrompt;
				const key = JSON.stringify([file, operation]);
				if (searchedFiles.has(key)) return [];
				const candidates = searchSops({ workspace: ctx.cwd, operation, filePath: file, fileEvidence, requirePath: true });
				searchedFiles.add(key);
				return acceptNew(candidates);
			} catch {
				return [];
			}
		},
	};
}
