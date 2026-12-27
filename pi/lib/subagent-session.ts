import { enforceTools } from "./subagent-registry.ts";
import type { Agent } from "@earendil-works/pi-agent-core";
import type { ExtensionToolContext, ModelRuntime, ResourceLoader } from "@earendil-works/pi-coding-agent";

// The host exposes ModelRegistry, not its private ModelRuntime. The existing
// Agent streams through that registry. This view only supports session preflight
// and model lookup; it cannot discover credentials or register providers.
async function modelView(ctx: ExtensionToolContext, agent: Agent, signal: AbortSignal) {
	const model = agent.state.model;
	const registry = ctx.modelRegistry;
	// The synchronous registry snapshot can lag newly registered providers.
	const available = registry.hasConfiguredAuth(model) ||
		(await registry.getAvailableOfType("chat", model.provider, { signal }))
			.some(item => item.provider === model.provider && item.id === model.id);
	if (!available) throw new Error("Subagent model unavailable in parent registry");
	const lookup = (provider: string, id: string) =>
		provider === model.provider && id === model.id ? model : undefined;
	const view: Pick<ModelRuntime, "getModel" | "getPhysicalModel" | "hasConfiguredAuth" | "checkAuth" | "isUsingOAuth"> = {
		getModel: lookup,
		getPhysicalModel: lookup,
		hasConfiguredAuth: (provider: string) => provider === model.provider && available,
		checkAuth: async () => undefined,
		isUsingOAuth: (provider: string) => provider === model.provider && registry.isUsingOAuth(model),
	};
	return view as ModelRuntime;
}

const capabilities = { analysis: "attachments", explorer: "explore", worker: "draft", reviewer: "workspace", evaluator: "workspace", agent: "delegated" } as const;

type SessionRole = keyof typeof capabilities;

export async function createRestrictedSession(ctx: ExtensionToolContext, agent: Agent, prompt: string, signal: AbortSignal, role: SessionRole) {
	const tools = agent.state.tools;
	enforceTools(capabilities[role], tools);
	// Preserve the scoped implementations even for names shared with Pi built-ins.
	const baseToolsOverride = Object.fromEntries(tools.map(tool => [tool.name, tool]));
	const names = Object.keys(baseToolsOverride);
	const matches = (actual: string[]) => actual.length === names.length && new Set(actual).size === names.length &&
		actual.every(name => Object.hasOwn(baseToolsOverride, name));
	const { AgentSession, SessionManager, SettingsManager, createExtensionRuntime } = await import("@earendil-works/pi-coding-agent");
	signal.throwIfAborted();
	const runtime = createExtensionRuntime();
	// Never discover workspace resources, even transiently during construction.
	const resourceLoader: ResourceLoader = {
		getExtensions: () => ({ extensions: [], errors: [], runtime }),
		getSkills: () => ({ skills: [], diagnostics: [] }),
		getPrompts: () => ({ prompts: [], diagnostics: [] }),
		getThemes: () => ({ themes: [], diagnostics: [] }),
		getAgentsFiles: () => ({ agentsFiles: [] }),
		getSystemPrompt: () => prompt,
		getSystemPromptSource: () => undefined,
		getAppendSystemPrompt: () => [],
		getAppendSystemPromptSources: () => [],
		extendResources: () => { throw new Error("Restricted session resources are fixed"); },
		reload: async () => {},
	};
	const sessionManager = SessionManager.inMemory(ctx.cwd);
	for (const message of agent.state.messages) {
		if (message.role === "user" || message.role === "assistant" || message.role === "system" || message.role === "toolResult")
			sessionManager.appendMessage(message);
		else throw new Error("Unsupported subagent history");
	}
	const modelRuntime = await modelView(ctx, agent, signal);
	signal.throwIfAborted();
	const session = new AgentSession({
		cwd: ctx.cwd, agent, sessionManager, resourceLoader, modelRuntime,
		baseToolsOverride, initialActiveToolNames: [...names], allowedToolNames: [...names],
		// CSL owns compaction and accounting until native compaction is validated.
		settingsManager: SettingsManager.inMemory({ compaction: { enabled: false }, retry: { enabled: false } }),
	});
	try {
		if (!matches(session.getAllTools().map(tool => tool.name)) || !matches(session.getActiveToolNames()) ||
			!matches(agent.state.tools.map(tool => tool.name))) throw new Error("Unexpected session tools");
		return session;
	} catch (error) {
		session.dispose();
		throw error;
	}
}
