import { clean, list, load, status, summary, type Item } from "./current-plan.ts";
import { branchIndex, projectProposals } from "./task-references.ts";
import type { TaskRuntime } from "./agent-activity.ts";
import type { AgentPanel } from "./workspace-preview.ts";

export const active = (row: Item) => ["in_progress", "in_review"].includes(row.status);
export const glyph: Record<string, string> = { completed: "✅", pending: "⏳", in_progress: "▶", in_review: "🔍", blocked: "!", paused: "Ⅱ", cancelled: "×" };
export const projectGroups = (cwd: string) => grouped(list(cwd, "task"));

export function grouped(rows: Item[]) {
	const groups = new Map<string, string[]>();
	for (const row of rows.slice(0, 20)) {
		const key = status(row);
		if (!groups.has(key)) groups.set(key, []);
		groups.get(key)!.push(`${glyph[row.status]} ${clean(row.title)}`);
	}
	return [...groups].flatMap(([key, names]) => [`── ${key} ──`, ...names]);
}

export function taskPrefix(numbers: ReadonlyMap<string, number>, id: string, proposal?: { label: string }, theme?: { fg(color: "accent" | "warning", text: string): string }) {
	const number = numbers.get(id);
	if (!number) return "";
	const task = `T${number}`;
	const prefix = theme ? theme.fg("accent", task) : task;
	if (!proposal) return `${prefix} `;
	return `${prefix}:${theme ? theme.fg("warning", proposal.label) : proposal.label} `;
}

export function workerActivity(agents: AgentPanel["agents"]) {
	const next = new Map<string, "running" | "needs reply">();
	for (const agent of agents) {
		const id = agent.taskId ?? `run:${agent.id}`;
		if (agent.finished != null || agent.queued) continue;
		if (["running", "slow", "stalled"].includes(agent.status ?? "running")) next.set(id, "running");
		else if (agent.status === "needs reply" && !next.has(id)) next.set(id, "needs reply");
	}
	return next;
}

export function projectTasks(cwd: string, branch: ReturnType<typeof branchIndex>, viewed: readonly string[], mainRunning: boolean, workers: ReturnType<typeof workerActivity>) {
	const { focus, numbers, recent } = branch;
	function workerState(task: ReturnType<typeof load>) {
		let state = workers.get(task.id);
		for (const link of task.executions ?? []) {
			if (link.planRevision !== task.planRevision) continue;
			const linked = workers.get(`run:${link.executionId}`);
			if (linked === "running") return linked;
			state ??= linked;
		}
		return state;
	}
	const tasks = list(cwd, "task");
	const index = new Map(tasks.map(t => [t.id, t]));
	const current = focus && index.get(focus);
	const task = current && (active(current) || current.status === "blocked") ? load(cwd, current.id, true) : undefined;
	const linked = new Map<string, ReturnType<typeof workerState>>();
	const runtime: TaskRuntime = id => {
		if (mainRunning && id === focus) return "running";
		return linked.get(id) ?? workers.get(id) ?? "idle";
	};
	const related = recent.flatMap(id => {
		const row = index.get(id);
		return row ? [row.proposalId, ...row.proposalIds ?? []] : [];
	});
	const keys = new Set([task?.proposalId, ...viewed, ...related].filter((id): id is string => !!id));
	const records = new Map(projectProposals(cwd).map(p => [p.id, { ...p, title: `${p.label} ${p.title}` }]));
	for (const id of records.keys()) keys.add(id);
	const proposals = [...keys].flatMap(id => records.get(id) ?? []);
	const owner = task?.proposalId ? records.get(task.proposalId) : undefined;
	const topic = owner ? { ...owner, title: `Proposal · ${owner.title}` } : undefined;
	const sessionRows = recent.flatMap(id => index.get(id) ?? []);
	const source = sessionRows.length ? sessionRows : tasks;
	const rows = source.slice(0, 6);
	if ([...workers.keys()].some(key => key.startsWith("run:"))) {
		const ids = new Set(rows.filter(active).map(row => row.id));
		if (task) {
			ids.add(task.id);
			for (const node of task.nodes) if (node.taskId && active(node)) ids.add(node.taskId);
		}
		for (const id of ids) {
			try { linked.set(id, workerState(task?.id === id ? task : load(cwd, id))); }
			catch { /* Keep explicit task IDs usable when a related record is unavailable. */ }
		}
	}
	if (!task && !rows.length && !proposals.length) return;
	return {
		rows, proposals, runtime, records, numbers, count: source.length, sessionOnly: !!sessionRows.length,
		animating: rows.some(row => active(row) && runtime(row.id) === "running") ||
			!!task?.nodes.some(node => node.taskId && active(node) && runtime(node.taskId) === "running"),
		summary: task ? { ...summary(task, topic, id => load(cwd, id)), title: taskPrefix(numbers, task.id, owner) + clean(task.title) } : undefined,
	} as const;
}
