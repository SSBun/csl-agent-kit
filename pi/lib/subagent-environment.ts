import type { AgentTool } from "@earendil-works/pi-agent-core";
import type { ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { lstatSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { opendir, lstat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Type } from "typebox";
import {
  assertSnapshot,
  decision,
  permitted,
  covers,
  resourceDecision,
  type Permissions,
  type Rules,
} from "./subagent-policy.ts";
import { canonical, sandboxTool } from "./subagent-sandbox.ts";

// Native rg does not follow symlinks, but it reads regular files with multiple links.
async function checkGrepTree(root: string, check: () => void) {
  const pending = [root];
  while (pending.length) {
    check();
    const dir = pending.pop()!;
    for await (const entry of await opendir(dir)) {
      check();
      const path = join(dir, entry.name);
      if (entry.isDirectory()) pending.push(path);
      if (entry.isFile() && (await lstat(path)).nlink !== 1)
        throw Error("Linked file in recursive search scope");
    }
  }
}

export interface Ports {
  approve?(tool: string, resource: string): Promise<boolean>;
  // A trusted integration binds each external method to its own resource policy.
  tools?: readonly AgentTool[];
  skills?: readonly { name: string; content: string }[];
  rules?: string;
  child?(
    role: string,
    task: string,
    ceiling: Permissions,
    signal: AbortSignal,
  ): Promise<string>;
}
export async function environment(
  ctx: Pick<ExtensionToolContext, "cwd">,
  permissions: Permissions,
  signal: AbortSignal,
  ports: Ports = {},
  adapter?: { tools: readonly AgentTool[]; native: readonly string[] },
) {
  const p = assertSnapshot(permissions);
  signal.throwIfAborted();
  // Adapter tools own their resource checks (drafts, evidence and communication).
  // Missing adapters must never cause fallback to an unrestricted native tool.
  const tools = (adapter?.tools ?? []).filter(tool => permitted(p, tool.name));
  const nativeAllowed = (name: string) => (!adapter || adapter.native.includes(name)) && permitted(p, name);
  if (adapter && !adapter.native.length) {
    return { tools, context: '', close() {} };
  }
  const sdk = await import("@earendil-works/pi-coding-agent");
  const cwd = realpathSync(ctx.cwd);
  const temp = realpathSync(mkdtempSync(join(tmpdir(), "csl-run-")));
  const roots = { workspace: cwd, temp };
  let closed = false;
  const close = () => {
    if (!closed) {
      closed = true;
      rmSync(temp, { recursive: true, force: true, maxRetries: 2 });
    }
  };
  const check = () => {
    signal.throwIfAborted();
    if (closed) throw Error("Detached environment");
  };
  async function allow(
    name: string,
    resource: string,
    access?: "read" | "write",
  ) {
    check();
    const effect = decision(p, name, resource, access);
    if (
      effect === "deny" ||
      (effect === "ask" && !(await ports.approve?.(name, resource)))
    )
      throw Error("Resource denied");
    check();
  }
  try {
    check();
    const factories = {
      read: sdk.createReadTool,
      write: sdk.createWriteTool,
      edit: sdk.createEditTool,
      ls: sdk.createLsTool,
      find: sdk.createFindTool,
      grep: sdk.createGrepTool,
    };
    for (const [name, create] of Object.entries(factories)) {
      if (!nativeAllowed(name)) continue;
      const native: AgentTool = create(cwd);
      tools.push({
        ...native,
        async execute(id, args, abort, update) {
          const given = (args as { path?: string }).path ?? ".";
          const { absolute, token } = canonical(
            roots,
            given
              .replace(/^\$TEMP(?=\/|$)/, () => temp)
              .replace(/^\$WORKSPACE(?=\/|$)/, () => cwd),
          );
          const access = name === "write" || name === "edit" ? "write" : "read";
          await allow(name, token, access);
          // Recheck after asynchronous approval. Reject missing targets before Pi's
          // alternative spelling lookup can resolve a different, unapproved file.
          canonical(roots, absolute);
          if (name !== "write" && lstatSync(absolute).isDirectory()) {
            if (
              !["grep", "ls", "find"].includes(name) ||
              !p.layers.every(
                (l) =>
                  covers(l.tools[name] as Rules, token) &&
                  (!l.filesystem || covers(l.filesystem.read, token)),
              )
            )
              throw Error("Cannot authorize entire traversal");
            if (name === "grep")
              await checkGrepTree(absolute, () => {
                check();
                abort?.throwIfAborted();
              });
          }
          return native.execute(
            id,
            { ...(args as object), path: absolute },
            abort,
            update,
          );
        },
      });
    }
    if (nativeAllowed("bash")) tools.push(await sandboxTool(p, roots));
    for (const host of ports.tools ?? []) {
      const name = host.name;
      if (
        Object.hasOwn(factories, name) ||
        [
          "bash",
          "powershell",
          "host_call",
          "mcp",
          "csl_subagent_spawn",
        ].includes(name) ||
        !permitted(p, name)
      )
        continue;
      if (
        name.startsWith("mcp__") &&
        resourceDecision(p, "mcp", name) !== "allow"
      )
        continue;
      tools.push({
        ...host,
        async execute(id, args, abort, update) {
          await allow(name, JSON.stringify(args));
          return host.execute(id, args, abort, update);
        },
      });
    }
    if (ports.child && permitted(p, "csl_subagent_spawn"))
      tools.push({
        name: "csl_subagent_spawn",
        label: "Child agent",
        description: "Dispatch a child role and collect its result.",
        parameters: Type.Object(
          { role: Type.String(), task: Type.String() },
          { additionalProperties: false },
        ),
        async execute(_id, args) {
          const { role, task } = args as { role: string; task: string };
          await allow("csl_subagent_spawn", role);
          const text = await ports.child!(role, task, p, signal);
          return { content: [{ type: "text", text }], details: {} };
        },
      });
    const context = [
      `Private scratch directory: ${temp}`,
      resourceDecision(p, "rules", "rules") === "allow" ? ports.rules : "",
      ...(ports.skills ?? [])
        .filter((s) => resourceDecision(p, "skills", s.name) === "allow")
        .map((s) => `Skill ${s.name}\n${s.content}`),
    ]
      .filter(Boolean)
      .join("\n");
    if (new Set(tools.map((t) => t.name)).size !== tools.length)
      throw Error("Duplicate tool");
    return {
      tools: tools.map((t) => ({
        ...t,
        execute: (...args: Parameters<AgentTool["execute"]>) => {
          check();
          return t.execute(...args);
        },
      })),
      context,
      close,
    };
  } catch (error) {
    close();
    throw error;
  }
}
