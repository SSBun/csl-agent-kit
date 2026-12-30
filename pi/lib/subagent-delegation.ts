import type { AgentTool } from "@earendil-works/pi-agent-core";
import type { ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { Type, type Static } from "typebox";
import { builtinRole } from "./subagent-definitions.ts";
import { projectMemory } from "./subagent-memory.ts";
import { exposure, hostAllowed, hostName, skillAllowed } from "./subagent-exposure.ts";

// This snapshot belongs to one parent session. Never copy messages, extension
// instances, task ownership, environment variables or startup side effects.
export type AgentResources = {
	reviewSandbox?: boolean;
	rules: string;
	readable?: () => string[];
	callable?: (name: string) => boolean;
	skills: { name: string; filePath: string }[];
};
const names = Type.Array(Type.String({ minLength: 1, maxLength: 128 }), { uniqueItems: true, maxItems: 24 });
export const delegation = Type.Object({
	tools: Type.Array(Type.String({ pattern: "^[a-zA-Z][a-zA-Z0-9_.:-]{0,127}$" }), { uniqueItems: true, maxItems: 24 }),
	rules: Type.Optional(Type.Boolean({ description: "Set false to omit delegated rules." })),
	skills: Type.Optional(names),
	memory: Type.Optional(Type.Boolean({ description: "Set false to exclude native project memory for this run." })),
}, { additionalProperties: false });
export type Delegation = Static<typeof delegation>;

export async function delegate(ctx: ExtensionToolContext, request: Delegation, resources: AgentResources | undefined, signal: AbortSignal) {
	const owner = ctx.sessionManager.getSessionId();
	const cwd = ctx.cwd;
	function check(name: string) {
		signal.throwIfAborted();
		if (ctx.sessionManager.getSessionId() !== owner || ctx.cwd !== cwd || !ctx.tools.some(tool => tool.name === name))
			throw new Error("Delegated host capability unavailable");
	}
	function checkGrant(name: string) {
		const host = hostName(name);
		if (!hostAllowed(name, exposure("agent")) || resources?.callable?.(host) === false) throw new Error("Host tool outside exposure policy");
		check(host);
	}
	const instructions = [builtinRole("agent").instructions];
	const tools = request.memory === false ? [] : projectMemory(ctx, signal);
	for (const name of request.tools) checkGrant(name);
	for (const name of request.skills ?? []) {
		const matches = resources?.skills.filter(skill => skill.name === name);
		if (!skillAllowed(name, exposure("agent")) || matches?.length !== 1) throw new Error("Requested Skill unavailable or ambiguous");
		check("read");
		const page = await ctx.executeTool("read", { path: matches[0].filePath }, { signal });
		check("read");
		if (!skillAllowed(name, exposure("agent"))) throw new Error("Skill disabled");
		const block = page.result.content[0];
		if (page.isError || page.result.content.length !== 1 || block?.type !== "text" || page.result.details?.truncation || block.text.length > 48000)
			throw new Error("Cannot read complete delegated Skill");
		instructions.push(`Skill ${name} (${matches[0].filePath})\n${block.text}`);
	}
	// A host read can yield while the user changes the exposure settings.
	const current = exposure("agent");
	if (request.skills?.some(name => !skillAllowed(name, current))) throw new Error("Skill disabled");
	if (request.rules !== false && current.rules !== false && resources?.rules) instructions.splice(1, 0, resources.rules);
	for (const name of request.tools) checkGrant(name);
	if (instructions.join("\n").length > 96000) throw new Error("Delegated instructions exceed context limit");
	if (!request.tools.length) return { tools, prompt: instructions.join("\n") };
	const parameters = Type.Object({ name: Type.String(), args: Type.Record(Type.String(), Type.Unknown()) }, { additionalProperties: false });
	const specs = request.tools.map(name => {
		const tool = ctx.tools.find(t => t.name === hostName(name))!;
		return { name, description: name.startsWith("mcp:") ? undefined : tool.description, parameters: name.startsWith("mcp:") ? "Only the selected MCP method arguments" : tool.parameters };
	});
	const description = `Call one delegated parent tool with its exact arguments. Never retry a side effect automatically. ${JSON.stringify(specs)}`;
	if (description.length > 48000) throw new Error("Delegated tool schemas too large");
	const bridge: AgentTool<typeof parameters> = {
		name: "host_call", label: "Delegated host call", executionMode: "sequential", parameters, description,
		async execute(_id, { name, args }, abort) {
			if (!request.tools.includes(name)) throw new Error("Tool not delegated");
			const host = hostName(name);
			const stop = abort ? AbortSignal.any([abort, signal]) : signal;
			const payload = structuredClone(host === "mcp" ? { tool: name.slice(4), args } : args);
			// Recheck the run grant on every call. The host enforces its own policy.
			checkGrant(name);
			stop.throwIfAborted();
			const outcome = await ctx.executeTool(host, payload, { signal: stop });
			stop.throwIfAborted();
			checkGrant(name);
			if (outcome.isError) throw new Error("Host call failed or denied. Check status before retrying.");
			return { content: outcome.result.content, details: {} };
		},
	};
	tools.push(bridge);
	return { tools, prompt: instructions.join("\n") };
}
