import { checkpointDetails, checkpointQuantity, type StepCheckpoint } from "./task-checkpoint.ts";
import { route, flowLines, badgeWidth } from "./task-dag.ts";
import { recordSections, type RecordFields, type Section } from "./task-detail.ts";
import { resourceAction, type ResourceAction } from "./proposal-resource.ts";
import { store } from "./task-store.ts";
import type { BrowseRow } from "./task-browser.ts";
import type { PlanStep, TaskSummary } from "./workspace-preview.ts";

export type Item = { proposalIds?: string[]; proposalId?: string; tags?: string[]; migrated?: boolean; id: string; title: string; status: string; historicalStatus?: string; topic?: { id: string; specHash?: string } };
type Node = Item & { checkpoint?: StepCheckpoint; version?: number; startedAt?: string; finishedAt?: string; taskId?: string; reason?: string; result?: string; waitingFor?: string[] };
export type Task = Item & RecordFields & {
	original?: string; origin?: { status: string; targetStates: Record<string, string>; reports: { integrity: string }[] };
	nodes: Node[]; edges: { from: string; to: string; kind: string }[]; graphHash?: string;
	targets: { id: string; description: string; acceptanceCriteria?: string[] }[];
	progress: { completed: number; total: number }; reason?: string;
	topicCurrent?: boolean; stale: string[]; hold?: string; integration?: string;
	planRevision: number;
	executions: { provider: string; scope?: string; executionId: string; nodeId?: string; planRevision: number }[];
};
export const list = (cwd: string, kind: "task" | "proposal" | "topic", tags?: string): Item[] => store(cwd, "list", kind, tags);
export const load = (cwd: string, key: string): Task => store(cwd, "context", "task", key);
export const clean = (s: string) => s.replace(/[\x00-\x1f\x7f-\x9f]/g, " ");
export const status = (row: Item) => (row.historicalStatus ? `${row.historicalStatus} · legacy` : row.status).replaceAll("_", " ");
const warning = (task: Task) => task.hold || (task.topicCurrent === false ? "Topic changed" : task.stale.length ? `Stale inputs: ${task.stale.join(", ")}` : task.reason);

function layers(task: Task) {
	const nodes = new Map(task.nodes.map(n => [n.id, n]));
	const inbound = new Map(task.nodes.map(n => [n.id, [] as Task["edges"]]));
	const children = new Map(task.nodes.map(n => [n.id, [] as string[]]));
	for (const edge of task.edges) {
		inbound.get(edge.to)!.push(edge);
		children.get(edge.from)!.push(edge.to);
	}
	const count = new Map(task.nodes.map(n => [n.id, inbound.get(n.id)!.length]));
	const rows: { node: Node }[] = [];
	let layer = task.nodes.filter(n => !count.get(n.id));
	while (layer.length) {
		const next: Node[] = [];
		layer.forEach(node => {
			rows.push({ node });
			for (const key of children.get(node.id)!) {
				count.set(key, count.get(key)! - 1);
				if (!count.get(key)) next.push(nodes.get(key)!);
			}
		});
		layer = next;
	}
	return rows;
}
function diagram(t: Task) {
	const rows = layers(t);
	const routes = route(rows.map(r => r.node.id), t.edges, !t.graphHash);
	return rows.map(({ node }, i) => {
		const reason = node.waitingFor?.length && node.reason === `Waiting for ${node.waitingFor.join(", ")}` ? undefined : node.reason;
		return { node, flow: routes[i], label: clean(`${node.taskId ? "Task · " : ""}${node.title}${reason ? ` · ${reason}` : ""}`) };
	});
}
const legend = (t: Task) => `Execution plan   ${t.progress.completed}/${t.progress.total}${t.graphHash ? "   → after   ⇒ depends on   ╪ crossing" : ""}`;
export function summary(task: Task, topic?: Item): TaskSummary {
	const plan: PlanStep[] = layers(task).map(({ node }) => ({ title: clean(node.title), childId: node.taskId,
		state: node.status === "completed" ? "done" : ["in_progress", "in_review"].includes(node.status) ? "active"
			: ["pending", "ready"].includes(node.status) ? "pending" : "blocked",
		interim: node.checkpoint && { quantity: checkpointQuantity(node.checkpoint.progress, node.checkpoint.unit), summary: clean(node.checkpoint.summary), at: node.checkpoint.at } }));
	const { total, completed } = task.progress;
	const count = total ? `${completed}/${total} steps` : `${Object.keys(task.results ?? {}).length}/${task.targets.length} targets`;
	return { id: task.id, title: clean(task.title), progress: `${clean(warning(task) || status(task))} · ${count}`, complete: task.status === "completed",
		topicKey: topic?.id, topic: topic && clean(topic.title), plan };
}
type ReadTask = (key: string, full?: boolean) => Task;
type Activity = () => import("./workspace-preview.ts").AgentActivity[];
function taskDetail(read: ReadTask, key: string, cwd?: string, activity?: Activity) {
	const sections = () => {
		const task = read(key, true);
		const views = taskSections(task, read, activity);
		const results = views.find(s => s.name === "Results");
		if (cwd && results && task.deliverables?.length) {
			results.artifacts = task.deliverables.map(d => ({
				...resourceAction(cwd, { ...d, id: d.id ?? d.kind }),
				reference: d.path ?? d.url ?? `${d.proposalId}@${d.version}`,
			}));
		}
		const history = views.find(s => s.name === "History");
		if (cwd && history && task.timeline?.some(e => e.type === "task.checkpoint")) {
			history.checkpointPage = before => {
				const { checkpoints, nextBefore }: { checkpoints: (StepCheckpoint & { nodeId: string; planRevision: number; generation: number })[]; nextBefore: number | null }
					= store(cwd, "checkpoints", "task", key, { before, limit: 10 });
				const body = checkpoints.map(item => {
					const header = `## ${item.nodeId} · ${item.checkpointId} · Plan ${item.planRevision} · Generation ${item.generation}`;
					const lines = checkpointDetails(item).map(line => clean(line).replace(/\s+/g, " ").replace(/[\\`*_\[\]<>~]/g, "\\$&"));
					return [header, ...lines.map(line => `- ${line}`)].join("\n");
				});
				return { body: ["# Checkpoints", ...body].join("\n\n"), nextBefore };
			};
		}
		return views;
	};
	return { sections, detail: () => sections().map(s => s.diagram ? `${s.body}\n\n${s.diagram(96).map(line => line.text).join("\n")}\n\n${s.appendix ?? ""}` : s.body).join("\n\n") };
}
function taskSections(t: Task, read: ReadTask, activity?: Activity): Section[] {
	const refs = (t.references ?? []).flatMap(r => r.kind === "proposal" && r.id ? [r.id] : []);
	const links = [...new Set([...(t.proposalId ? [t.proposalId] : []), ...refs])].map(key => ({ tab: 1, key }));
	if (t.original && t.origin) {
		const gaps = t.origin.reports.filter(report => report.integrity !== "matched").length;
		const body = [`# ${t.title}`, `Read-only history · ${t.origin.status.replaceAll("_", " ")} · ${t.id}`,
			gaps ? `${gaps} review record(s) missing or unverified` : "", "## Original record", t.original].join("\n\n");
		const context = [t.proposalId && `Proposal · ${t.proposalId}`, ...refs.map(id => `Reference · ${id}`)];
		return [{ name: "Original", body: [...context, body].filter(Boolean).join("\n\n"), links }];
	}
	const rows = diagram(t);
	const plan = rows.length ? [legend(t)] : [];
	const children = new Map<string, Task>();
	const pending = [t];
	for (const parent of pending) for (const node of parent.nodes) {
		if (!node.taskId || node.taskId === t.id || children.has(node.taskId)) continue;
		try {
			const child = read(node.taskId);
			if (child.id === node.taskId && child.status === node.status && (node.version === undefined || node.version === child.version)) {
				children.set(child.id, child);
				pending.push(child);
			}
		} catch { /* Keep the parent snapshot readable if a child is temporarily unavailable. */ }
	}
	const sections = recordSections(t, plan, warning(t), children, activity?.());
	for (const section of sections) {
		if (section.name === "Overview") section.links = links;
		else if (t.proposalId) section.links = [{ tab: 1, key: t.proposalId }];
	}
	const section = sections.find(s => s.name === "Plan");
	if (section && rows.length) {
		const reserve = Math.max(...rows.map(({ node }) => badgeWidth(status(node)))) + 2;
		const draw = (width: number, badges = false) => rows.flatMap(({ flow, label, node }) => {
			const state = status(node);
			const separate = badges && width - reserve < 12;
			const lines = flowLines(flow, badges ? label : `${label} · ${state}`, badges && !separate ? width - reserve : width);
			if (separate) lines.body.push("");
			return [...lines.before.map(text => ({ text })), ...lines.body.map((text, i) => ({ text,
				state: i ? undefined : state, badge: badges && i === lines.body.length - 1 ? state : undefined })), ...lines.after.map(text => ({ text }))];
		});
		let cachedWidth = -1, lines: ReturnType<typeof draw> = [];
		section.diagram = (width, badges) => {
			if (!badges) return draw(width);
			if (width !== cachedWidth) { lines = draw(width, true); cachedWidth = width; }
			return lines;
		};
	}
	return sections;
}
export function taskPages(items: Item[], read: ReadTask, cwd?: string, activity?: Activity): BrowseRow[] {
	return items.map(t => ({ key: t.id, title: clean(t.title), status: status(t), historical: !!t.historicalStatus, ...taskDetail(read, t.id, cwd, activity) }));
}
export function pages(cwd: string, tags?: string, activity?: Activity): BrowseRow[][] {
	const items = list(cwd, "task");
	const workspace = taskPages(items, (key, full) => full ? store(cwd, "record", "task", key) : load(cwd, key), cwd, activity);
	const records = list(cwd, "proposal", tags);
	const migrated = new Set(records.filter(p => p.migrated).map(p => p.id));
	const proposals: BrowseRow[] = records.map(p => {
		const labels = (p.tags ?? []).map(tag => `#${tag}`).join(" ");
		const members = items.filter(t => t.proposalId === p.id);
		const running = members.filter(t => ["in_progress", "in_review"].includes(t.status)).length;
		const sections = () => {
			const value = store(cwd, "context", "proposal", p.id);
			const activity = Object.entries(value.activity).map(([state, count]) => `${count} ${state.replaceAll("_", " ")}`).join(" · ");
			const tasks = (rows: Item[]) => rows.map(t => `${clean(t.title)} · ${status(t)} · ${t.id}`);
			const taskGroups = [{ name: "Owned", rows: tasks(value.tasks) }, { name: "References", rows: tasks(value.related) }];
			const resources: ResourceAction[] = value.resources.map((r: Parameters<typeof resourceAction>[1]) => resourceAction(cwd, r));
			const metadata = [value.id, `v${value.version}`, status(value), activity || "No tasks"].join(" · ");
			const design = [`# ${value.title}`, [metadata, labels].filter(Boolean).join("  \n"), value.summary, value.body];
			return [
				{ name: "Overview", body: design.filter(Boolean).join("\n\n") },
				{ name: "Tasks", taskGroups, body: taskGroups.map(group => `## ${group.name}\n${group.rows.map(row => `- ${row}`).join("\n") || "None"}`).join("\n\n"),
					links: [...value.tasks, ...value.related].map(t => ({ tab: 0, key: t.id })) },
				{ name: "Resources", resources, body: resources.map(r => `- ${r.label}`).join("\n") || "No resources" },
				{ name: "History", body: value.history.map((e: {version: number; at: string; type: string}) => `- v${e.version} · ${e.at} · ${e.type}`).join("\n") }
			];
		};
		return { key: p.id, title: [clean(p.title), labels, `${members.length} tasks`, running ? `${running} running` : ""].filter(Boolean).join(" · "), status: status(p), sections,
			detail: () => sections().map(s => s.body).join("\n\n") };
	});
	const topics = tags ? [] : list(cwd, "topic").filter(t => !migrated.has(t.id)).map(t => ({ key: `legacy:${t.id}`, title: `Legacy · ${clean(t.title)}`, status: status(t),
		detail: () => {
			const topic = store(cwd, "context", "topic", t.id);
			const members = list(cwd, "task").filter(row => row.topic?.id === t.id);
			const resources = (topic.origin?.resources ?? []).map((r: { label: string; target: string }) => `- ${r.label} · ${r.target}`);
			return [`# ${t.title}`, topic.spec, ...(resources.length ? ["## Imported resources", ...resources] : []),
				`## Tasks (${members.length})`, ...members.map(m => `- ${m.title} · ${status(m)}`)].join("\n\n");
		} }));
	return [workspace, [...proposals, ...topics]];
}
