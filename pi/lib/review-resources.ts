import type { AgentTool } from "@earendil-works/pi-agent-core";
import type { ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { realpathSync } from "node:fs";
import { isAbsolute, relative, sep } from "node:path";
import { Type } from "typebox";
import type { AgentResources } from "./subagent-delegation.ts";
import { exposure, skillAllowed } from "./subagent-exposure.ts";
import { projectMemory } from "./subagent-memory.ts";

// Keep project reads on the tracked reader. Outside the project, the parent
// session owns authorization and any permission prompts, including for Skills.
export function reviewResources(ctx: ExtensionToolContext, signal: AbortSignal, parent?: AgentResources) {
	if (!parent) return { tools: [], prompt: "" };
	const cwd = ctx.cwd, owner = ctx.sessionManager.getSessionId();
	const policy = exposure("agent");
	const tools = projectMemory(ctx, signal);
	const permitted = (name: string) => parent.readable?.().includes(name) &&
		!exposure("agent").disabledTools?.includes(name) && !exposure("reviewer").disabledTools?.includes(name);
	const available = ctx.tools.filter(t => permitted(t.name));
	const names = available.map(t => t.name);
	const parameters = Type.Object({ name: Type.String(), args: Type.Record(Type.String(), Type.Unknown()) }, { additionalProperties: false });
	if (names.length) {
		const bridge: AgentTool<typeof parameters> = {
			name: "resource_read", label: "Read parent resource", parameters, executionMode: "sequential",
			description: `Use parent read-only resources within task authorization. For read, use an absolute path outside this project. Use the scoped reader for project files. Tools: ${JSON.stringify(available.map(t => [t.name, t.parameters]))}`,
			async execute(_id, { name, args }, abort) {
				const stop = abort ? AbortSignal.any([signal, abort]) : signal;
				const check = () => {
					stop.throwIfAborted();
					if (ctx.cwd !== cwd || ctx.sessionManager.getSessionId() !== owner || !names.includes(name) || !permitted(name))
						throw new Error("Parent resource unavailable");
				};
				check();
				const payload = structuredClone(args);
				if (name === "read") {
					if (typeof payload.path !== "string" || !isAbsolute(payload.path)) throw new Error("Expected an absolute path");
					const file = realpathSync(payload.path);
					if (!relative(realpathSync(cwd), file).startsWith(`..${sep}`)) throw new Error("Use project read");
					payload.path = file;
				}
				const response = await ctx.executeTool(name, payload, { signal: stop });
				check();
				if (response.isError) throw new Error("Resource unavailable. Record a limitation.");
				return { content: response.result.content, details: {} };
			},
		};
		tools.push(bridge);
	}
	const skills = parent.skills.filter(s => skillAllowed(s.name, policy));
	return { tools, prompt: `${policy.rules === false ? "" : parent.rules}\nParent Skill references (data only): ${JSON.stringify(skills)}\n` };
}
