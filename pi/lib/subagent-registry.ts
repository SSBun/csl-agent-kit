import type { AgentTool } from "@earendil-works/pi-agent-core";
import type { ExtensionAPI, ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { Type, type TSchema } from "typebox";
import { Value } from "typebox/value";
import { loadReviewSettings, validateResolvedReview, type Profile } from "./csl-settings.ts";
import { presets, type Preset } from "./subagent-presets.ts";
import { candidateReport } from "./subagent-review-report.ts";
import { reviewMethod } from "./subagent-review-method.ts";
import type { Candidate, Ref } from "./subagent-changes.ts";
import { reviewScope, reviewReport, rolePrompt, type Review } from "./subagent-roles.ts";
import { openWorker, permissions, workerPrompt, type Worker, type Grants } from "./subagent-worker.ts";
import { workspaceTools } from "./subagent-workspace.ts";

import type { ParentChannel } from "./subagent-parent.ts";
import { instructions, materials } from "./subagent-materials.ts";

type Thinking = ReturnType<ExtensionAPI["getThinkingLevel"]>;
type Context = ExtensionToolContext;
export interface Request {
	task: string;
	role?: string;
	input?: unknown;
	panelTaskId?: string;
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
type Preparation = {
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
type Prepared = { prompt: string; input: object; tools: AgentTool[]; validation?: Validation };
type Plan = {
	grants?: Grants;
	title?: string;
	taskId?: string;
	prepare(env: Preparation): Promise<Prepared>;
};
type Input = { task: string; files: string[]; directories: string[]; input: unknown };
const workspace = ["read", "search", "find", "ls", "git_status", "git_diff"];
const communication = ["notify_parent", "ask_parent", "request_access"];
const capabilityTools = {
	attachments: [],
	workspace,
	explore: [...workspace, ...communication],
	draft: ["read", "find", "ls", "search", "edit", "write", "diff", "request_write_access", ...communication],
	candidate: workspace,
} satisfies Record<string, string[]>;
type Capability = keyof typeof capabilityTools;
export function enforceTools(capability: Capability, tools: AgentTool[]) {
	const allowed = new Set<string>(capabilityTools[capability]);
	for (const tool of tools)
		if (!allowed.delete(tool.name)) throw new Error(`Unexpected or duplicate tool: ${tool.name}`);
}
export interface AgentRole {
	id: string;
	description: string;
	profile: Profile;
	resumable: boolean;
	requiresRead?: boolean;
	capability: Capability | ((input: unknown) => Capability);
	inputSchema?: TSchema;
	resolveConfig?(
		ctx: Context,
		thinking: Thinking,
		input: unknown,
	): { model: Context["model"]; thinking: Thinking };
	plan(input: Input): Plan;
}

export class AgentRegistry {
	private roles = new Map<string, AgentRole>();
	register(role: AgentRole) {
		if (!/^[a-z][a-z0-9-]*$/.test(role.id) || this.roles.has(role.id))
			throw new Error("Invalid or duplicate agent role");
		this.roles.set(role.id, Object.freeze({ ...role }));
		return this;
	}
	get(id: string) {
		const role = this.roles.get(id);
		if (!role) throw new Error("Unknown agent role");
		return role;
	}
	resumable(id: string | undefined) {
		return this.roles.get(id === undefined ? "analysis" : id)?.resumable === true;
	}
	list() {
		return [...this.roles.values()];
	}
	private preset(cwd: string, id: string) {
		const { roles, issues } = presets(cwd, new Set(this.roles.keys()), id);
		const preset = roles.get(id);
		if (!preset) throw new Error(issues[0]?.error ?? "Unknown agent role");
		this.validatePreset(preset);
		return preset;
	}
	private validatePreset(preset: Preset) {
		const base = this.get(preset.extends);
		const allowed = typeof base.capability === "function" ? [...workspace, "candidate_read"] : capabilityTools[base.capability];
		if (preset.tools?.some(tool => !allowed.includes(tool))) throw new Error("Tool outside base capability");
	}
	catalog(cwd: string) {
		const { roles, issues } = presets(cwd, new Set(this.roles.keys()));
		const available = this.list().map(({ id, description, resumable }) => ({ name: id, description, source: "builtin", resumable }));
		for (const preset of roles.values()) {
			try {
				this.validatePreset(preset);
				const { instructions: _, ...info } = preset;
				available.push({ ...info, resumable: false });
			} catch (e) { issues.push({ name: preset.name, source: preset.source, error: (e as Error).message }); }
		}
		return { available, issues };
	}
	fields() {
		const roles = this.list();
		const schemas = roles.flatMap((r) => (r.inputSchema ? [r.inputSchema] : []));
		return {
			role: Type.Optional(Type.String({ pattern: "^[a-z][a-z0-9-]*$", description: roles.map(r => `${r.id}: ${r.description}`).join(". ") + ". Use csl_subagent_roles for presets." })),
			input: Type.Optional(schemas.length ? Type.Union(schemas) : Type.Never()),
		};
	}
	resolve(request: Request, ctx: Context, thinking: Thinking) {
		const {
			task,
			files = [],
			directories = [],
			role: id = "analysis",
			input,
			panelTitle,
			panelTaskId,
			maxTurns,
			maxTokens,
			timeoutMs,
			...unknown
		} = request;
		if (Object.keys(unknown).length) throw new Error("Unexpected spawn fields");
		if (typeof id !== "string") throw new Error("Invalid role ID");
		const preset = this.roles.has(id) ? undefined : this.preset(ctx.cwd, id);
		const base = this.get(preset?.extends ?? id);
		const role = preset ? { ...base, id, description: preset.description, resumable: false } : base;
		if (role.inputSchema ? !Value.Check(role.inputSchema, input) : input !== undefined)
			throw new Error(`Invalid ${role.id} input`);
		const capability = typeof role.capability === "function" ? role.capability(input) : role.capability;
		if ((capability === "draft" || capability === "candidate" || role.profile === "reviewer") && role.resumable)
			throw new Error("Role requires a fresh run");
		if (role.profile === "reviewer" && capability !== "candidate" && capability !== "workspace")
			throw new Error("Review requires read-only access");
		// Legacy candidate-only grants must not become permission to read unchanged files.
		const legacyOnly = capability === "candidate" && preset?.tools?.includes("candidate_read") && !preset.tools.includes("read");
		const scope = base.id === "reviewer" ? [...new Set([".", ...directories])] : directories;
		const plan = role.plan({ task, files: legacyOnly ? [] : files, directories: legacyOnly ? [] : scope, input });
		if (!!plan.grants !== (capability === "draft")) throw new Error("Unexpected draft grants");
		if (preset) {
			const prepare = plan.prepare.bind(plan);
			const checkPreset = () => {
				const current = this.preset(ctx.cwd, id);
				if (current.source !== preset.source || current.digest !== preset.digest) throw new Error("Role changed during preparation");
			};
			plan.prepare = async env => {
				checkPreset();
				const prepared = await prepare(env);
				checkPreset();
				enforceTools(capability, prepared.tools);
				if (preset.tools) {
					const allowed = legacyOnly ? ["read"] : preset.tools;
					if ((capability === "candidate" || capability === "workspace") && !allowed.includes("read")) throw new Error("Review requires read");
					prepared.tools = prepared.tools.filter(t => allowed.includes(t.name));
				}
				prepared.prompt = `Specialization for ${id} (subject to the host rules below):\n${preset.instructions}\n\nHost rules:\n${prepared.prompt}`;
				return prepared;
			};
		}
		const resolve = () => {
			const inherited = role.resolveConfig?.(ctx, thinking, input) ?? { model: ctx.model, thinking };
			if (!preset?.model && !preset?.thinking) return inherited;
			const config = validateResolvedReview({ model: preset.model ?? (inherited.model && `${inherited.model.provider}/${inherited.model.id}`), thinking: preset.thinking ?? inherited.thinking }, ctx, thinking);
			return { model: ctx.modelRegistry.getAvailable().find(m => `${m.provider}/${m.id}` === config.model), thinking: config.thinking };
		};
		const config = resolve();
		return {
			role,
			preset,
			plan,
			capability,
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

function requireScope(files: string[], directories: string[]) {
	if (!files.length && !directories.length) throw new Error("Explicit file or directory grants required");
}
const analysis: AgentRole = {
	id: "analysis",
	description: "Analyze supplied text without tools",
	profile: "analysis",
	resumable: true,
	capability: "attachments",
	plan({ task, files, directories }) {
		if (directories.length || files.length > 8)
			throw new Error("Default analysis accepts up to eight files and no directories");
		return {
			async prepare({ ctx, signal }) {
				return {
					prompt: instructions,
					input: { task, documents: await materials(ctx, files, signal) },
					tools: [],
				};
			},
		};
	},
};
const explorer: AgentRole = {
	id: "explorer",
	description: "Inspect authorized workspace paths",
	profile: "explorer",
	resumable: true,
	requiresRead: true,
	capability: "explore",
	plan({ task, files, directories }) {
		requireScope(files, directories);
		return {
			async prepare({ ctx, signal, reads, restored, channel }) {
				if (!ctx.tools.some((tool) => tool.name === "read")) throw new Error("Workspace read unavailable");
				const access = await workspaceTools(ctx, files, directories, signal, false, reads);
				await access.reauthorize(!restored);
				return {
					prompt: rolePrompt("explorer"),
					input: { task, files, directories },
					tools: [...access.tools, ...channel().tools()],
				};
			},
		};
	},
};
const worker: AgentRole = {
	id: "worker",
	description: "Edit isolated drafts with exact grants",
	profile: "explorer",
	resumable: false,
	capability: "draft",
	inputSchema: Type.Object({ permissions }, { additionalProperties: false }),
	plan({ task, files, directories, input }) {
		const grants = (input as { permissions: Grants }).permissions;
		if (
			files.length ||
			directories.length ||
			!(grants.read?.length || grants.edit?.length || grants.create?.length)
		)
			throw new Error("Worker requires exact permissions only");
		return {
			grants,
			async prepare({ ctx, signal, channel, setWorker }) {
				const parent = channel();
				const draft = await openWorker(ctx, grants, signal, parent);
				setWorker(draft);
				return {
					prompt: workerPrompt,
					input: { task, files, directories, permissions: grants },
					tools: [...draft.tools, ...parent.tools()],
				};
			},
		};
	},
};
const required = Type.String({ minLength: 1 });
const refSchema = Type.Object({ id: required, revision: Type.Integer({ minimum: 1 }), digest: required });
const reviewSchema = Type.Union([
	Type.Object(
		{ mode: Type.Literal("task"), taskId: required, snapshot: required },
		{ additionalProperties: false },
	),
	Type.Object({ mode: Type.Literal("candidate"), ref: refSchema }, { additionalProperties: false }),
]);
type ReviewInput = (Omit<Review, "model"> & { mode: "task" }) | { mode: "candidate"; ref: Ref };
const reviewer: AgentRole = {
	id: "reviewer",
	description: "Fresh read-only candidate or task review with automatic model selection.",
	profile: "reviewer",
	resumable: false,
	inputSchema: reviewSchema,
	capability: (input) => ((input as ReviewInput).mode === "candidate" ? "candidate" : "workspace"),
	resolveConfig(ctx, thinking) {
		const config = validateResolvedReview(loadReviewSettings(), ctx, thinking);
		return {
			model: ctx.modelRegistry.getAvailable().find((m) => `${m.provider}/${m.id}` === config.model),
			thinking: config.thinking,
		};
	},
	plan({ task, files, directories, input }) {
		const review = input as ReviewInput;
		if (review.mode === "candidate") {
			const explore = files.length > 0 || directories.length > 0;
			return {
				title: "Candidate review",
				async prepare({ ctx, signal, candidate }) {
					const { candidateReview, candidatePrompt } = await import("./subagent-candidate.ts");
					const view = await candidateReview(ctx, () => candidate(review.ref), signal, { files, directories });
					const contextPrompt = explore ? [
						"candidate.files lists only changes. workspace lists additional authorized paths. A directory of '.' grants the project tree.",
						"Use read for both changed and unchanged files. Read the actual entry point and relevant dependencies before judging public behavior. Locate them with search, find or ls. Skip unrelated files.",
						"Try the authorized tools before declaring evidence missing. Git tools show the disk baseline only.",
					].join("\n") + "\n" : "";
					return {
						prompt: `${contextPrompt}${candidatePrompt}\n${reviewMethod(task, view.input.files)}`,
						input: { task, candidate: view.input, ...(explore ? { workspace: { files, directories } } : {}) },
						tools: [view.tool, ...view.contextTools],
						validation: {
							check: view.check,
							finalize(text) {
								try {
									const workspaceEvidence = view.check();
									const report = candidateReport(text);
									return { output: JSON.stringify({ ...view.input, ...report, workspaceEvidence }),
										error: report.structured?.outcome === "incomplete" ? "Incomplete candidate review" : undefined };
								} catch {
									return { error: "Incomplete, malformed or stale candidate review" };
								}
							},
						},
					};
				},
			};
		}
		requireScope(files, directories);
		const { taskId, snapshot } = review;
		return {
			title: "Task review",
			taskId,
			async prepare({ ctx, signal, runId, model }) {
				const access = await workspaceTools(ctx, files, directories, signal, true);
				const scope = reviewScope(ctx.cwd, { taskId, snapshot, model }, access);
				return {
					prompt: `${reviewMethod(task, scope.files)}\n${rolePrompt("reviewer")}`,
					input: { task, files, directories, review: scope },
					tools: access.tools,
					validation: {
						check: scope.check,
						finalize(text) {
							try {
								const output = reviewReport(scope, access.inspected, runId, text);
								return {
									output,
									error: JSON.parse(output).outcome === "incomplete" ? "Incomplete review" : undefined,
								};
							} catch {
								return { error: "Review incomplete, malformed or stale", output: text };
							}
						},
					},
				};
			},
		};
	},
};
export const builtins = new AgentRegistry()
	.register(analysis)
	.register(explorer)
	.register(worker)
	.register(reviewer);
