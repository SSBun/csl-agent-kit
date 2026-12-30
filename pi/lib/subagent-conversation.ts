import type { Agent } from "@earendil-works/pi-agent-core";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import type { Request } from "./subagent-registry.ts";
import type { Summary } from "./subagent-compaction.ts";
type Thinking = ReturnType<ExtensionAPI["getThinkingLevel"]>;
export interface Conversation {
	compaction?: Summary;
	createdAt?: number;
	readonly taskId?: string;
	readonly references?: import('./subagent-references.ts').BusinessRef[];
	lastRunId?: string;
	lastActivity?: number;
	archivedAt?: number;
	tokens?: number;
	partialStats?: boolean;
	id: string;
	owner: string | undefined;
	cwd: string;
	model: string;
	parentModel?: string;
	thinking: Thinking;
	options: Omit<Request, "task">;
	history: Agent["state"]["messages"];
	reads: string[];
}

// Keep complete exchanges, never an interrupted tool batch or partial assistant output.
export function checkpoint(agent: Agent) {
	return agent.state.messages.map((message) =>
		message.role === "assistant"
			? { ...message, content: message.content.filter((block) => block.type !== "thinking") }
			: message,
	);
}

export class Conversations extends Map<string, Conversation> {
	pending<T extends { agentId?: string; active: boolean }>(id: string, runs: Iterable<T>) {
		return Array.from(runs).filter((run) => run.agentId === id && run.active);
	}
	bind(session: Conversation, run: { agentId?: string; resumedFrom?: string; runId: string }) {
		run.resumedFrom = session.lastRunId;
		session.lastRunId = run.runId;
		session.lastActivity = Date.now();
		run.agentId = session.id;
		this.set(session.id, session);
	}
	check(owner: string | undefined, binding: { taskId?: string; independent?: boolean }) {
		if (owner !== binding.taskId || (owner && binding.independent))
			throw Error("Subagent task mismatch. Select the owning task or spawn a new session.");
	}
}
