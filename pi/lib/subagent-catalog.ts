import type { AgentTool } from "@earendil-works/pi-agent-core";
import type { ExtensionAPI, ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { Type, type TSchema } from "typebox";
import { Value } from "typebox/value";
import { validateResolvedReview, type Profile } from "./csl-settings.ts";
import { type builtinRole, parseRole } from "./subagent-definitions.ts";
import { presets, type Preset } from "./subagent-presets.ts";
import type { Candidate, Ref } from "./subagent-changes.ts";
import type { Worker, Grants } from "./subagent-worker.ts";
import type { ParentChannel } from "./subagent-parent.ts";
import type { Delegation, AgentResources } from "./subagent-delegation.ts";
import { restrictTools, toolName } from "./subagent-exposure.ts";
import { intersect, type Permissions } from './subagent-policy.ts';
import { environment, type Ports } from './subagent-environment.ts';
export type Grant = { permissions: Permissions; ports?: Ports };

type Thinking = ReturnType<ExtensionAPI["getThinkingLevel"]>;
type Context = ExtensionToolContext;
export interface Request {
	task: string;
	role?: string;
	input?: unknown;
	excludeTools?: string[];
	panelTitle?: string;
	files?: string[];
	directories?: string[];
	maxTokens?: number;
	maxTurns?: number;
	timeoutMs?: number;
}
export interface Validation {
	check(): unknown;
	finalize(text: string): { output?: string; error?: string };
}
export type Preparation = {
	resources?: AgentResources;
	model: string;
	ctx: Context;
	signal: AbortSignal;
	runId: string;
	reads?: string[];
	restored: boolean;
	channel(): ParentChannel;
	setWorker(worker: Worker): void;
	candidate(ref: Ref): Candidate;
};
type Prepared = { native?: readonly string[]; close?():void; prompt: string; input: object; tools: AgentTool[]; validation?: Validation };
export type Plan = {
	grants?: Grants;
	title?: string;
	taskId?: string;
	prepare(env: Preparation): Promise<Prepared>;
};
export type Input = { task: string; files: string[]; directories: string[]; input: unknown };
import { enforceTools, capabilityTools, reviewTools, type Capability } from "./subagent-permission.ts";
export { enforceTools } from "./subagent-permission.ts";
export interface AgentRole {
	toolRules?: import('./subagent-policy.ts').Policy['tools'];
	definition?: ReturnType<typeof builtinRole>;
	id: string;
	description: string;
	profile: Profile;
	resumable: boolean;
	projectRead?: boolean;
	defaults?: unknown;
	bindInput?(input:unknown,preset?:Preset):unknown;
	policy?: { resources?:boolean; compact?:boolean; trackReview?:boolean; maxTurns?:number };
	requiresRead?: boolean;
	capability: Capability | ((input: unknown) => Capability);
	inputSchema?: TSchema;
	resolveConfig?(ctx: Context, thinking: Thinking, input: unknown): { model: Context["model"]; thinking: Thinking };
	plan(input: Input): Plan;
}

export class AgentRegistry {
	readonly defaultRole: string;
	constructor(defaultRole=''){this.defaultRole=defaultRole;}
	private roles = new Map<string, AgentRole>();
	private definitions = new Map<string, Preset>();
	// Trusted host registrations use the same declarative contract as user files.
	registerDefinition(id: string, markdown: string) {
		if (this.roles.has(id) || this.definitions.has(id)) throw new Error("Duplicate agent role");
		const preset: Preset = { ...parseRole(id, "user", markdown), source: "api", digest: id };
		this.validatePreset(preset);
		this.definitions.set(id, preset);
		return this;
	}
	private reserved() {
		return new Set([...this.roles.keys(), ...this.definitions.keys()]);
	}
	register(role: AgentRole) {
		if (!/^[a-z][a-z0-9-]*$/.test(role.id) || this.reserved().has(role.id)) throw new Error("Invalid or duplicate agent role");
		this.roles.set(role.id, Object.freeze({ ...role }));
		return this;
	}
	get(id: string) {
		const role = this.roles.get(id);
		if (!role) throw new Error("Unknown agent role");
		return role;
	}
	resumable(id: string | undefined) {
		return this.roles.get(id ?? this.defaultRole)?.resumable === true;
	}
	list() {
		return [...this.roles.values()];
	}
	private preset(cwd: string, id: string) {
		const registered = this.definitions.get(id);
		if (registered) return structuredClone(registered);
		const { roles, issues } = presets(cwd, this.reserved(), id);
		const preset = roles.get(id);
		if (!preset) throw new Error(issues[0]?.error ?? "Unknown agent role");
		this.validatePreset(preset);
		return preset;
	}
	private validatePreset(preset: Preset) {
		if(preset.permissions)return;
		const base = this.get(preset.extends);
		const allowed =
			base.definition?.tools ?? (typeof base.capability === "function" ? reviewTools : capabilityTools[base.capability]);
		if (preset.tools?.some((tool) => !allowed.includes(tool)))
			throw new Error("Tool outside base capability");
		if (base.projectRead && preset.tools && !preset.tools.includes('read'))
			throw new Error("Review requires read");
	}
	catalog(cwd: string) {
		const { roles, issues } = presets(cwd, this.reserved());
		for (const [id, role] of this.definitions) roles.set(id, structuredClone(role));
		const available = this.list().map(({ id, description, resumable }) => ({
			name: id,
			description,
			source: "builtin",
			resumable,
		}));
		for (const preset of roles.values()) {
			try {
				this.validatePreset(preset);
				const { instructions: _, ...info } = preset;
				available.push({ ...info, resumable: false });
			} catch (e) {
				issues.push({ name: preset.name, source: preset.source, error: (e as Error).message });
			}
		}
		return { available, issues };
	}
	fields() {
		const roles = this.list();
		const schemas = roles.flatMap((r) => (r.inputSchema ? [r.inputSchema] : []));
		return {
			role: Type.Optional(
				Type.String({
					pattern: "^[a-z][a-z0-9-]*$",
					description: roles.map((r) => `${r.id}: ${r.description}`).join(". ") + ". Use csl_subagent_roles for presets.",
				}),
			),
			excludeTools: Type.Optional(
				Type.Array(Type.String({ pattern: toolName.source }), {
					maxItems: 64,
					description: "Remove native role tools for this assignment. Cannot grant tools.",
				}),
			),
			input: Type.Optional(schemas.length ? Type.Union(schemas) : Type.Never()),
		};
	}
	// Trusted callers intersect the selected file with their own ceiling before dispatch.
	independentDefinition(cwd:string,id:string){return !this.roles.has(id)&&!!this.preset(cwd,id).permissions;}
	bind(cwd:string,id:string,parent:Permissions):Permissions {
		const def=this.preset(cwd,id);
		if(!def.permissions)throw Error('Expected independent role definition');
		return intersect(parent,def.permissions);
	}
	resolve(request: Request, ctx: Context, thinking: Thinking, grant?: Grant) {
		const {
			task,
			files = [],
			directories = [],
			role: id = this.defaultRole,
			input: requestedInput,
			excludeTools,
			panelTitle,
			maxTurns,
			maxTokens,
			timeoutMs,
			...unknown
		} = request;
		if (
			excludeTools !== undefined &&
			(!Array.isArray(excludeTools) ||
				excludeTools.length > 64 ||
				excludeTools.some((n) => typeof n !== "string" || !toolName.test(n)))
		)
			throw new Error("Invalid tool exclusions");
		if (Object.keys(unknown).length) throw new Error("Unexpected spawn fields");
		if (typeof id !== "string") throw new Error("Invalid role ID");
		const preset = this.roles.has(id) ? undefined : this.preset(ctx.cwd, id);
		if (preset?.permissions && !grant) throw Error('Independent role requires a trusted permission snapshot');
		if(grant&&JSON.stringify(grant.permissions.layers.at(-1))!==JSON.stringify(preset?.permissions))throw Error('Role permissions changed before dispatch');
		if (grant && !preset?.permissions) throw Error('Unexpected environment grant');
		const base: AgentRole = preset?.permissions ? {
			id, description:preset.description, profile:'agent', resumable:false, capability:'delegated',
			plan:()=>({async prepare(){return {prompt:'',input:{task},tools:[]};}}),
		} : this.get(preset?.extends ?? id);
		const role = preset ? { ...base, id, description: preset.description, resumable: false } : base;
		let input = requestedInput === undefined && preset ? base.defaults : requestedInput;
		if (role.inputSchema ? !Value.Check(role.inputSchema, input) : input !== undefined)
			throw new Error(`Invalid ${role.id} input`);
		if (base.bindInput) input = base.bindInput(input,preset);
		const capability = typeof role.capability === "function" ? role.capability(input) : role.capability;
		if ((capability === "draft" || capability === "candidate" || role.projectRead) && role.resumable)
			throw new Error("Role requires a fresh run");
		if (role.projectRead && capability !== "candidate" && capability !== "workspace")
			throw new Error("Review requires read-only access");
		const scope = base.projectRead ? [...new Set([".", ...directories])] : directories;
		const allowed = grant ? Object.freeze(Object.keys(grant.permissions.layers[0].tools)) : capability;
		const names = typeof allowed === 'string' ? capabilityTools[allowed] : allowed;
		const declared = preset?.tools ?? names;
		const permissions = grant?.permissions ?? intersect({tools:Object.fromEntries(names
			.filter(name=>declared.includes(name) && (!base.definition || base.definition.tools.includes(name)) && !excludeTools?.includes(name))
			.map(name=>[name,base.toolRules?.[name]??'allow']))});
		const plan = role.plan({ task, files, directories: scope, input });
		if (!!plan.grants !== (capability === "draft")) throw new Error("Unexpected draft grants");
		const prepare = plan.prepare.bind(plan);
		const profile = capability === 'draft' ? 'worker' as const : role.profile;
		const checkPreset = () => {
			if (!preset) return;
			const current = this.preset(ctx.cwd, id);
			if (current.source !== preset.source || current.digest !== preset.digest)
				throw new Error('Role changed during preparation');
		};
		plan.prepare = async (env) => {
			checkPreset();
			const prepared = await prepare(env);
			let close = prepared.close;
			try {
				checkPreset();
				enforceTools(allowed, prepared.tools);
				const bound = await environment(env.ctx, permissions, env.signal, grant?.ports,
					grant ? undefined : { tools: prepared.tools, native: prepared.native ?? [] });
				close = () => { try { bound.close(); } finally { prepared.close?.(); } };
				checkPreset();
				enforceTools(allowed, bound.tools);
				const tools = restrictTools(profile, bound.tools, excludeTools);
				const prefix = preset ? `Specialization for ${id} (subject to the host rules below):\n${preset.instructions}\n\nHost rules:\n` : '';
				return { ...prepared, close, tools, prompt: prefix + (bound.context ? bound.context + '\n' : '') + prepared.prompt };
			} catch (error) { close?.(); throw error; }
		};
		const resolve = () => {
			const inherited = role.resolveConfig?.(ctx, thinking, input) ?? { model: ctx.model, thinking };
			const model = preset?.model ?? base.definition?.model;
			const level = preset?.thinking ?? base.definition?.thinking;
			if (!model && !level) return inherited;
			const config = validateResolvedReview(
				{
					model: model ?? (inherited.model && `${inherited.model.provider}/${inherited.model.id}`),
					thinking: level ?? inherited.thinking,
				},
				ctx,
				thinking,
			);
			return {
				model: ctx.modelRegistry.getAvailable().find((m) => `${m.provider}/${m.id}` === config.model),
				thinking: config.thinking,
			};
		};
		const config = resolve();
		return {
			role,
			preset,
			plan,
			permissions,
			capability: allowed,
			policy: {
				budgetProfile: profile,
				maxTurns: role.policy?.maxTurns ?? 300,
				resources: !!role.policy?.resources,
				compact: !!role.policy?.compact,
				trackReview: !!role.policy?.trackReview && !!plan.taskId,
				allowRequests: !grant && capability !== "workspace" && capability !== "candidate",
			},
			...config,
			revalidate() {
				const now = resolve();
				if (
					now.model?.id !== config.model?.id ||
					now.model?.provider !== config.model?.provider ||
					now.thinking !== config.thinking
				)
					throw new Error("Role configuration changed while queued");
			},
		};
	}
}

export function boundDelegation(request: Delegation, base: ReturnType<typeof builtinRole>, preset?: Preset): Delegation {
	const result = { ...request };
	for (const definition of [base, preset]) {
		if (!definition) continue;
		const { tools, capabilities: caps } = definition;
		const permits = (policy: boolean | string[] | undefined, name: string) =>
			Array.isArray(policy) ? policy.includes(name) : policy !== false;
		if (request.tools.some((name) => !permits(caps?.hostTools, name) || (tools && !tools.includes("host_call"))))
			throw new Error("Host tool outside role capability");
		if (request.skills?.some((name) => !permits(caps?.skills, name))) throw new Error("Skill outside role capability");
		if (caps?.memory === false || (tools && !tools.includes("memory_list"))) result.memory = false;
		if (caps?.rules === false) result.rules = false;
	}
	return result;
}
