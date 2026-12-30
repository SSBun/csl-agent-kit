import { Agent, type AgentTool } from "@earendil-works/pi-agent-core";
import type { ExtensionAPI, ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { createRestrictedSession } from "./subagent-session.ts";
import { contextTransform } from "./subagent-compaction.ts";
import { checkpoint, type Conversation } from "./subagent-conversation.ts";
import type { Run } from "./subagent-executor.ts";

// The SDK adapter owns agent construction. Run owns termination and resource accounting.
export async function startPiRun(options: {
	ctx: ExtensionToolContext;
	run: Run;
	conversation?: Conversation;
	ownerId?: string;
	selected: NonNullable<ExtensionToolContext["model"]>;
	thinkingLevel: ReturnType<ExtensionAPI["getThinkingLevel"]>;
	allowedTools: Parameters<typeof createRestrictedSession>[4];
	compact: boolean;
	prepared: { close?():void; prompt: string; tools: AgentTool[]; input: object };
	maxTurns: number;
	maxTokens: number;
	settings?: ReturnType<ExtensionAPI["getSettings"]>["compaction"];
	save(): void;
	notify(): void;
}) {
	const { ctx, run, conversation, ownerId, selected, thinkingLevel, allowedTools, prepared, maxTurns, maxTokens } = options;
	const { modelRegistry } = ctx;
	const { input } = prepared;
	const projection = conversation ?? (options.compact ? {} : undefined);
	const agent = new Agent({
		sessionId: run.runId,
		steeringMode: "all",
		initialState: {
			systemPrompt: "",
			model: selected,
			thinkingLevel,
			messages: conversation?.history.slice() ?? [],
			tools: prepared.tools,
		},
		streamFn: (m, context, options) => {
			run.controller.signal.throwIfAborted();
			return modelRegistry.streamSimple(m, context, options);
		},
		transformContext: projection
			? contextTransform({
					conversation: projection,
					model: selected,
					settings: options.settings,
					signal: run.controller.signal,
					sessionId: run.runId,
					stream: (m, context, options) => modelRegistry.streamSimple(m, context, options),
					charge: (usage) => {
						const tokens = run.charge(usage, conversation);
						run.compactionTokens += tokens;
						return tokens;
					},
					exhausted: () => run.usage.total >= maxTokens,
					commit: () => {
						if (conversation) options.save();
					},
					failed: () => {
						run.compactionFailed = true;
					},
				})
			: undefined,
		finishTurn: ({ message }) => {
			run.turns++;
			const exhausted = run.turns >= maxTurns || run.usage.total >= maxTokens;
			run.accepting = !exhausted && (message.stopReason === "toolUse" || agent.hasQueuedMessages());
			if (conversation && message.stopReason === "toolUse" && !run.controller.signal.aborted)
				conversation.history = checkpoint(agent);
			if (conversation) options.save();
			options.notify();
			return exhausted ? { action: "end" } : undefined;
		},
	});
	const session = await createRestrictedSession(ctx, agent, prepared.prompt, run.controller.signal, allowedTools);
	if (run.controller.signal.aborted || ctx.sessionManager?.getSessionId() !== ownerId) {
		session.dispose();
		throw new Error("Subagent session preparation interrupted");
	}

	void run
		.execute(
			agent,
			JSON.stringify({ ...input, ...(run.additional.length ? { additional: run.additional } : {}) }),
			maxTurns,
			maxTokens,
			conversation,
			session,
		)
		.finally(()=>prepared.close?.())
		.catch(() => run.finish("failed", "Subagent execution failed"));
}
