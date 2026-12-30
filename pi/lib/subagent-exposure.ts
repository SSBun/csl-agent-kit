import type { AgentTool } from "@earendil-works/pi-agent-core";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { overrides, type Profile } from "./csl-settings.ts";

export type ExposureRole = Profile | "worker";
export type Exposure = {
	hostTools?: string[];
	disabledTools?: string[];
	skills?: boolean | string[];
	rules?: boolean;
};
export const toolName = /^[a-zA-Z][a-zA-Z0-9_.:-]{0,127}$/;
const bound = new Set(["bash", "powershell", "write", "edit", "grep", "apply_patch", "read", "find", "ls", "search", "git_status", "git_diff", "memory_list", "memory_read", "host_call", "notify_parent", "ask_parent", "request_access"]);
const reserved = new Set(["mcp", "codemode", "tool_search", "task_focus", "guard_manage", "task_action", "csl_workspace_access"]);
export const hostName = (name: string) => name.startsWith("mcp:") ? "mcp" : name;
export function delegable(name: string) {
	return toolName.test(name) && !bound.has(name) && !reserved.has(name) && !name.startsWith("csl_subagent_") && name !== "mcp:";
}
export function hostAllowed(name: string, policy: Exposure) {
	if (!delegable(name) || policy.disabledTools?.includes("host_call") || policy.disabledTools?.includes(name)) return false;
	if (policy.hostTools) return policy.hostTools.includes(name);
	// Preserve prior explicit requests on installations without a user list.
	return ["sop_search"].includes(name) || /^(mcp:|mcp__|memory_|csl_memory_)/.test(name);
}
export function exposure(role: ExposureRole): Exposure {
	const value = overrides(role).exposure;
	if (value === undefined) return {};
	const invalid = () => new Error(`Invalid subagent.${role}.exposure`);
	if (!value || typeof value !== "object" || Array.isArray(value)) throw invalid();
	for (const [key, item] of Object.entries(value)) {
		if (key === "disabledTools" || (role === "agent" && key === "hostTools")) {
			if (!Array.isArray(item) || !item.every(name => typeof name === "string" && toolName.test(name))) throw invalid();
		} else if (role === "agent" && key === "skills" && Array.isArray(item) && item.every(name => typeof name === "string" && name)) continue;
		else if (role !== "agent" || !["skills", "rules"].includes(key) || typeof item !== "boolean") throw invalid();
	}
	return value;
}
export function skillAllowed(name: string, policy: Exposure) {
	return Array.isArray(policy.skills) ? policy.skills.includes(name) : policy.skills !== false;
}
export function toolCatalog(pi: ExtensionAPI) {
	const active = new Set(pi.getActiveTools?.() ?? []);
	return (pi.getAllTools?.() ?? []).map(tool => {
		const status = bound.has(tool.name) ? "Scoped" : tool.exposure === "model-only" ? "Model only" :
			tool.exposure === "hidden" || (tool.exposure === "direct" && !active.has(tool.name)) ? "Inactive" :
			!delegable(tool.name) || tool.reachesTools ? "Parent only" : "Available";
		return { name: tool.name, status };
	});
}
export function restrictTools(role: ExposureRole, tools: AgentTool[], excluded: string[] = []) {
	const blocked = new Set([...(exposure(role).disabledTools ?? []), ...excluded]);
	if (blocked.has("memory_list")) blocked.add("memory_read");
	if ((role === "reviewer" || role === "evaluator") && blocked.has("read")) throw new Error("Independent role requires scoped read");
	return tools.filter(tool => !blocked.has(tool.name)).map(tool => ({ ...tool,
		execute: (...args: Parameters<AgentTool["execute"]>) => {
			const disabled = exposure(role).disabledTools;
			if (disabled?.includes(tool.name) || (tool.name === "memory_read" && disabled?.includes("memory_list"))) throw new Error("Subagent tool disabled");
			return tool.execute(...args);
		},
	}));
}
