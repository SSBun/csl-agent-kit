// Trusted Pi composition. The model selects a role, never its permission ceiling.
import type { AgentTool } from "@earendil-works/pi-agent-core";
import type { ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { overrides } from "./csl-settings.ts";
import type { AgentResources } from "./subagent-delegation.ts";
import { projectMemory } from "./subagent-memory.ts";
import {
  intersect,
  permitted,
  resourceDecision,
  type Policy,
} from "./subagent-policy.ts";
import type { AgentRegistry, Grant } from "./subagent-catalog.ts";
import { exposure, skillAllowed } from "./subagent-exposure.ts";

export function mainPermissions(cwd: string, registry: AgentRegistry, id: string) {
  const profiles = overrides("agent").environments as Record<string, Policy> | undefined;
  if (!profiles || !Object.hasOwn(profiles, id))
    throw Error("No trusted permission ceiling for this role");
  return registry.bind(cwd, id, intersect(profiles[id]));
}

export async function mainGrant(
  ctx: ExtensionToolContext,
  registry: AgentRegistry,
  id: string,
  resources: AgentResources,
  signal?: AbortSignal,
): Promise<Grant> {
  const permissions = mainPermissions(ctx.cwd, registry, id);
  const session = ctx.sessionManager.getSessionId();
  function current() {
    signal?.throwIfAborted();
    if (ctx.sessionManager.getSessionId() !== session)
      throw Error("Detached parent");
  }
  const tools: AgentTool[] = [];
  for (const entry of ctx.tools) {
    const { name } = entry;
    if (
      !permitted(permissions, name) ||
      !resources.callable?.(name) ||
      !entry.parameters
    )
      continue;
    tools.push({
      name,
      label: name,
      description: entry.description ?? name,
      parameters: entry.parameters,
      async execute(_id, args, abort) {
        current();
        if (!resources.callable?.(name)) throw Error("Inactive host tool");
        const response = await ctx.executeTool(
          name,
          args as Record<string, unknown>,
          { signal: abort },
        );
        current();
        if (response.isError)
          throw Error("Host operation failed; verify before retry");
        return { content: response.result.content, details: {} };
      },
    });
  }
  if (
    permitted(permissions, "memory_list") ||
    permitted(permissions, "memory_read")
  )
    tools.push(
      ...projectMemory(ctx, signal ?? new AbortController().signal).filter(
        (t) => !tools.some((h) => h.name === t.name),
      ),
    );
  const skills = [];
  for (const skill of resources.skills) {
    if (
      resourceDecision(permissions, "skills", skill.name) !== "allow" ||
      !skillAllowed(skill.name, exposure("agent"))
    )
      continue;
    current();
    const response = await ctx.executeTool(
      "read",
      { path: skill.filePath },
      { signal },
    );
    current();
    const block = response.result.content[0];
    if (
      response.isError ||
      block?.type !== "text" ||
      response.result.details?.truncation ||
      skills.some((s) => s.name === skill.name)
    )
      throw Error("Unavailable or ambiguous Skill");
    skills.push({ name: skill.name, content: block.text });
  }
  return {
    permissions,
    ports: {
      tools,
      skills,
      rules: exposure("agent").rules === false ? "" : resources.rules,
      async approve(tool, resource) {
        current();
        return (
          !!ctx.hasUI &&
          ctx.ui.confirm(
            "Allow this operation?",
            JSON.stringify({ tool, resource }),
          )
        );
      },
    },
  };
}
