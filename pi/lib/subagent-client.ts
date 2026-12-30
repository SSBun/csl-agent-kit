import type { ExtensionAPI, ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import type { ConsumerRuns, Request } from "./subagent-runtime.ts";
import type { ParentReply } from "./subagent-parent.ts";
import { references, matches, type BusinessRef } from "./subagent-references.ts";

// Only host code issues clients. Never deserialize a policy from a tool request.
import { exclude, type Permissions } from './subagent-policy.ts';
import type { Ports } from './subagent-environment.ts';
export interface ClientPolicy {
  readonly permissions?: Permissions;
  readonly ports?: Omit<Ports,'child'>;
  registry?: import("./subagent-catalog.ts").AgentRegistry;
  readonly authority: symbol;
  readonly observeBusiness?: boolean;
  consumer: string;
  roles: readonly string[];
  authorize(request: Request): boolean;
  grant?(file: string, edit: boolean): boolean;
}
type Thinking = ReturnType<ExtensionAPI["getThinkingLevel"]>;
type Scope = { references?: BusinessRef[]; conversationRefs?: BusinessRef[] };
export function scopedClient(
  scope: ConsumerRuns,
  ctx: ExtensionToolContext,
  thinking: Thinking,
  policy: ClientPolicy,
  listeners: Set<() => void>,
  alive: () => boolean,
) {
  const parent = ctx.sessionManager.getSessionId(),
    roles = new Set(policy.roles);
  function check() {
    if (!alive() || ctx.sessionManager.getSessionId() !== parent) throw Error("Detached subagent consumer");
  }
  function allowed(request: Request) {
    check();
    if (!roles.has(request.role ?? scope.registry.defaultRole) || !policy.authorize(structuredClone(request)))
      throw Error("Unauthorized subagent request");
  }
  function run(id: string) {
    check();
    const r = scope.inspect(id);
    if (!roles.has(r.role)) throw Error("Unauthorized run");
    return r;
  }
  const ceiling=policy.permissions;
  const ports=policy.ports;
  function grant(request:Request,parent=ceiling):import('./subagent-catalog.ts').Grant|undefined {
    if(!parent)return;
    const permissions=scope.registry.bind(ctx.cwd,request.role??scope.registry.defaultRole,exclude(parent,request.excludeTools));
    return {permissions,ports:{...ports,async child(role,task,limit,signal){
      const next={role,task};allowed(next);signal.throwIfAborted();
      const child=await scope.spawn(ctx,thinking,next,signal,{grant:grant(next,limit)});
      const stop=()=>scope.cancel(child.runId);
      signal.addEventListener('abort',stop,{once:true});
      try {
        signal.throwIfAborted();
        for(;;){const result=await scope.wait(child.runId,signal);
          if(result.status==='attention')continue;
          if(result.status!=='completed')throw Error('Child did not complete');
          return result.output??'';
        }
      } finally {signal.removeEventListener('abort',stop);if(signal.aborted)stop();}
    }}};
  }
  return Object.freeze({
    spawn(request: Request, refs: Scope = {}, signal?: AbortSignal) {
      const copy = structuredClone(request);
      allowed(copy);
      return scope.spawn(ctx, thinking, copy, signal, {
        grant:grant(copy),
        references: references(refs.references),
        conversationRefs: references(refs.conversationRefs),
      });
    },
    list(filter: BusinessRef[] = []) {
      check();
      return structuredClone(scope.list(undefined, references(filter)).filter((r) => roles.has(r.role)));
    },
    sessions(filter: BusinessRef[] = []) {
      check();
      return scope.sessions(references(filter)).filter((r) => roles.has(r.role));
    },
    recovery(filter: BusinessRef[] = []) {
      check();
      const refs = references(filter);
      return structuredClone(scope.recovery().filter((r) => roles.has(r.role) && matches(r.references, refs)));
    },
    inspect(id: string) {
      return structuredClone(run(id));
    },
    messages(id: string) {
      const { history, updates, request, progress } = run(id);
      return structuredClone({ history, updates, request, progress });
    },
    subscribe(changed: () => void) {
      check();
      const callback = () => {
        if (alive() && ctx.sessionManager.getSessionId() === parent) changed();
      };
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    async wait(id: string, signal?: AbortSignal) {
      run(id);
      return structuredClone(await scope.wait(id, signal));
    },
    async waitGroup(ids: string[], mode: "any" | "all" = "all", signal?: AbortSignal) {
      ids.forEach(run);
      return structuredClone(await scope.waitGroup([...ids], mode, signal));
    },
    cancel(id: string) {
      run(id);
      return scope.cancel(id);
    },
    acknowledge(id: string) {
      check();
      if (!scope.recovery().some((r) => r.runId === id && roles.has(r.role))) run(id);
      return scope.reconcile(id);
    },
    async reply(id: string, reply: ParentReply, signal?: AbortSignal) {
      const { request } = run(id);
      if (reply.decision === "approve" && (!request?.file || !policy.grant?.(request.file, request.kind === "edit")))
        throw Error("Resource outside consumer grant");
      return scope.reply(ctx, id, reply, signal);
    },
    steer(id: string, text: string, signal?: AbortSignal) {
      const r = run(id);
      return scope.steerRun(ctx, id, text, signal, { taskId: r.taskId });
    },
    followUp(agentId: string, text: string, refs: BusinessRef[] = [], signal?: AbortSignal) {
      check();
      const original = scope.continuation(agentId);
      allowed({ ...original.options, task: text });
      return scope.send(ctx, agentId, text, "follow_up", signal, {
        taskId: original.taskId,
        references: references(refs),
      });
    },
    close(agentId: string) {
      check();
      if (!roles.has(scope.continuation(agentId).options.role ?? scope.registry.defaultRole)) throw Error("Unauthorized session");
      return scope.close(agentId);
    },
  });
}
export type SubagentClient = ReturnType<typeof scopedClient>;
export type HostRequest = { ctx: ExtensionToolContext; policy: ClientPolicy; client?: SubagentClient };
export function connectSubagents(pi: ExtensionAPI, ctx: ExtensionToolContext, policy: ClientPolicy) {
  const request: HostRequest = { ctx, policy };
  pi.events.emit("csl:subagent-client", request);
  if (!request.client) throw Error("Session subagent service unavailable");
  return request.client;
}
