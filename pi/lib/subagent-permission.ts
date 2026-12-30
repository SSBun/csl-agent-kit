import type { AgentTool } from "@earendil-works/pi-agent-core";
const workspace = ["read", "search", "find", "ls", "git_status", "git_diff"];
const communication = ["notify_parent", "ask_parent", "request_access"];
export const reviewTools = [...workspace, "resource_read", "memory_list", "memory_read"];
export const capabilityTools = {
	attachments: ["notify_parent", "ask_parent"],
	workspace: [...reviewTools,'bash','write','edit','grep'],
	explore: [...workspace, ...communication],
	draft: ["read", "find", "ls", "search", "edit", "write", "diff", "request_write_access", ...communication],
	delegated: [...workspace, ...communication, "host_call", "memory_list", "memory_read"],
	candidate: reviewTools,
} satisfies Record<string, string[]>;
export type Capability = keyof typeof capabilityTools;
export function enforceTools(capability: Capability | readonly string[], tools: AgentTool[]) {
	const allowed = new Set<string>(typeof capability === 'string' ? capabilityTools[capability] : capability);
	for (const tool of tools) if (!allowed.delete(tool.name)) throw new Error(`Unexpected or duplicate tool: ${tool.name}`);
}
