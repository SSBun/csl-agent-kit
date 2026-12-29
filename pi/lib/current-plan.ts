import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { progressDetails, progressQuantity, type StepProgress } from "./task-progress.ts";
import { sectionText } from "./task-copy.ts";
import { recordSections, type RecordFields, type Section } from "./task-detail.ts";
import { resourceAction, type ResourceAction } from "./proposal-resource.ts";
import { taskArtifacts } from "./task-artifacts.ts";
import { panelText } from "./panel-text.ts";
import { store } from "./task-store.ts";
import type { BrowseRow } from "./task-browser.ts";
import type { PlanStep, TaskSummary } from "./workspace-preview.ts";

export type Item = { startedAt?: string; proposalIds?: string[]; proposalId?: string; tags?: string[]; id: string; title: string; status: string; };
type Node = Item & { tracking?: { mode: "none" | "count" | "milestone" | "open"; total?: number; unit?: string; milestones?: unknown[] }; progress?: StepProgress; version?: number; finishedAt?: string; taskId?: string; reason?: string; result?: string; waitingFor?: string[] };
export type Task = Item & RecordFields & {
	original?: string; origin?: { status: string; targetStates: Record<string, string>; reports: { integrity: string }[] };
	nodes: Node[]; edges: { from: string; to: string; kind: string }[]; graphHash?: string;
	targets: { id: string; description: string; acceptanceCriteria?: string[] }[];
	progress: { completed: number; total: number }; reason?: string;
	atomicReason?: string; stale: string[]; hold?: string; integration?: string; completionIssue?: string;
	planRevision: number;
	executions: { provider: string; scope?: string; executionId: string; nodeId?: string; planRevision: number }[];
};
export const list = (cwd: string, kind: "task" | "proposal", tags?: string): Item[] => store(cwd, "list", kind, tags);
export const load = (cwd: string, key: string, previewCompletion = false): Task => store(cwd, "context", "task", key, { previewCompletion });
export const clean = (s: string) => s.replace(/[\x00-\x1f\x7f-\x9f]/g, " ");
export const status = (row: Item) => row.status.replaceAll("_", " ");
const warning = (task: Task) => task.completionIssue || task.hold || (task.stale.length ? `Stale inputs: ${task.stale.join(", ")}` : task.reason);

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
function stepQuantity(node: Node, readChild?: ReadTask) {
	if (node.taskId && readChild) {
		try {
			const child = readChild(node.taskId);
			if (child.version !== node.version || child.status !== node.status) return;
			return child.atomicReason ? "Atomic" : progressQuantity(child.progress, "steps");
		} catch { return; } // Keep the parent visible during child updates.
	}
	if (node.progress) return progressQuantity(node.progress, node.progress.unit);
	const tracking = node.tracking;
	const total = tracking?.total ?? tracking?.milestones?.length;
	if (total && node.status !== "completed") return `—/${total} ${tracking?.unit ?? "milestones"}`;
}

// Derive the panel's closing steps from persisted task gates. Never mutate the execution graph.
function closingSteps(task: Task): PlanStep[] {
	const steps: PlanStep[] = [];
	let ready = task.progress.completed === task.progress.total && ["in_progress", "in_review"].includes(task.status);
	function add(title: string, done: boolean, quantity?: string) {
		steps.push({ title, quantity, state: done ? "done" : ready ? "active" : "pending" });
		ready = ready && done;
	}
	const t = panelText();
	if (task.nodes.some(node => node.taskId)) add(t("Integrate child tasks"), !!task.integration);
	const results = task.targets.filter(target => Object.hasOwn(task.results ?? {}, target.id)).length;
	add(t("Target evidence"), results === task.targets.length, `${results}/${task.targets.length}`);
	const review = task.review;
	if (task.required) {
		add(t("Independent review"), !!review?.unavailable || (review?.status === "reviewed" && !task.reviewLedger?.entries.length), review?.unavailable ? t("No report") : undefined);
		const step = steps[steps.length - 1];
		if (step.state === "active") step.review = review?.feedback ? "feedback" : task.reviewLedger?.entries.length ? "changes"
			: task.status === "in_review" ? "assessed" : "waiting";
	}
	return steps;
}

export function summary(task: Task, topic?: Item, readChild?: ReadTask): TaskSummary {
	const plan: PlanStep[] = layers(task).map(({ node }) => ({ nodeId: node.id, title: clean(node.title), childId: node.taskId,
		state: node.status === "completed" ? "done" : ["in_progress", "in_review"].includes(node.status) ? "active"
			: ["pending", "ready"].includes(node.status) ? "pending" : "blocked",
		quantity: stepQuantity(node, readChild),
		interim: node.progress?.summary ? { summary: clean(node.progress.summary), at: node.progress.at } : undefined }));
	const closing = closingSteps(task);
	plan.push(...closing);
	const { total, completed } = task.progress;
	const issue = warning(task);
	if (issue) plan.push({ title: clean(issue), state: "blocked" });
	const count = task.atomicReason ? "Atomic" : `${completed}/${total} steps`;
	return { id: task.id, status: task.status, title: clean(task.title), progress: `${issue ? "!" : status(task)} · ${count}`, complete: task.status === "completed",
		topicKey: topic?.id, topic: topic && clean(topic.title), plan };
}
type ReadTask = (key: string, full?: boolean) => Task;
type Activity = () => import("./workspace-preview.ts").AgentActivity[];
function taskDetail(read: ReadTask, key: string, cwd?: string, activity?: Activity) {
	const sections = () => {
		const task = read(key, true);
		const views = taskSections(task, read);
		let results = views.find(s => s.name === "Results");
		if (cwd && results && task.deliverables?.length) {
			results.artifacts = task.deliverables.map(d => ({
				...resourceAction(cwd, { ...d, id: d.id ?? d.kind }),
				reference: d.path ?? d.url ?? d.proposalId ?? d.id,
			}));
		}
		const documents = cwd ? taskArtifacts(cwd, task.id, task.deliverables) : [];
		if (documents.length) {
			if (!results) {
				results = { name: "Results", body: `# ${task.title}` };
				const at = views.findIndex(s => s.name === "Review" || s.name === "History");
				views.splice(at < 0 ? views.length : at, 0, results);
			}
			const refs = new Set(documents.map(d => d.reference));
			results.artifacts = [...documents, ...(results.artifacts ?? []).filter(d => !refs.has(d.reference))];
			const resources = `\n\n## ${panelText()("Resources")}\n\n${documents.map(d => `- ${d.label}`).join("\n")}`;
			results.body += resources;
			if (results.expanded) results.expanded += resources;
		}
		const history = views.find(s => s.name === "History");
		if (cwd && history && task.timeline?.some(e => e.type === "task.progress")) {
			history.progressPage = before => {
				const { progress, nextBefore }: { progress: (StepProgress & { nodeId: string; planRevision: number; generation: number })[]; nextBefore: number | null }
					= store(cwd, "progress-history", "task", key, { before, limit: 10 });
				const body = progress.map(item => {
					const header = `## ${item.nodeId} · ${item.seq} · Plan ${item.planRevision} · Generation ${item.generation}`;
					const lines = progressDetails(item).map(line => clean(line).replace(/\s+/g, " ").replace(/[\\`*_\[\]<>~]/g, "\\$&"));
					return [header, ...lines.map(line => `- ${line}`)].join("\n");
				});
				return { body: ["# Progress", ...body].join("\n\n"), nextBefore };
			};
		}
		return views;
	};
	return { sections, detail: () => sections().map(s => s.name === "Plan" ? sectionText(s, 96) : s.body).join("\n\n") };
}
function taskSections(t: Task, read: ReadTask): Section[] {
	const refs = (t.references ?? []).flatMap(r => r.kind === "proposal" && r.id ? [r.id] : []);
	const links = [...new Set([...(t.proposalId ? [t.proposalId] : []), ...refs])].map(key => ({ tab: 1, key }));
	if (t.original && t.origin) {
		const gaps = t.origin.reports.filter(report => report.integrity !== "matched").length;
		const body = [`# ${t.title}`, `Read-only history · ${t.origin.status.replaceAll("_", " ")} · ${t.id}`,
			gaps ? `${gaps} review record(s) missing or unverified` : "", "## Original record", t.original].join("\n\n");
		const context = [t.proposalId && `Proposal · ${t.proposalId}`, ...refs.map(id => `Reference · ${id}`)];
		return [{ name: "Original", body: [...context, body].filter(Boolean).join("\n\n"), links }];
	}
	const plan = layers(t).map(row => row.node);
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
	const sections = recordSections(t, plan, warning(t), children);
	for (const section of sections) {
		if (section.name !== "Overview" && t.proposalId) section.links = [{ tab: 1, key: t.proposalId }];
	}
	return sections;
}
function taskStartTime(date: Date) {
	if (!Number.isFinite(date.getTime())) return "----- --:--";
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function taskPages(items: Item[], read: ReadTask, cwd?: string, activity?: Activity): BrowseRow[] {
	const today = new Date();
	today.setHours(0, 0, 0, 0);
	const tomorrow = new Date(today);
	tomorrow.setDate(today.getDate() + 1);
	const monday = new Date(today);
	monday.setDate(today.getDate() - (today.getDay() + 6) % 7);
	const month = new Date(today.getFullYear(), today.getMonth(), 1);
	const groups = ["Today", "This week", "This month", "Other"].map(label => ({ label, rows: [] as BrowseRow[] }));
	for (const t of items) {
		const date = new Date(t.startedAt ?? "");
		const group = groups[date >= tomorrow ? 3 : date >= today ? 0 : date >= monday ? 1 : date >= month ? 2 : 3];
		group.rows.push({ key: t.id, startTime: taskStartTime(date), groupHeading: group.rows.length ? undefined : group.label,
			proposalId: t.proposalId, title: clean(t.title), status: status(t), ...taskDetail(read, t.id, cwd, activity) });
	}
	return groups.flatMap(group => group.rows);
}

// Read only generated document links. Never resolve a path supplied by the index.
function legacyDocuments(cwd: string, proposal: string): ResourceAction[] {
	const folder = '.csl-agent-kit/legacy-tasks';
	const file = join(cwd, folder, 'PROPOSALS.md');
	const info = lstatSync(file, { throwIfNoEntry: false });
	if (!info) return [];
	if (!info.isFile() || info.size > 8 * 1024 * 1024 || !lstatSync(join(cwd, folder)).isDirectory()) throw Error('Invalid document index');
	const lines = readFileSync(file, 'utf8').split(/\r?\n/);
	if (lines[0] !== '<!-- pi-legacy-proposals -->') return [];
	const docs = new Map<string, ResourceAction>();
	let selected = false;
	for (const line of lines) {
		if (line.startsWith('## ')) selected = line === `## ${proposal}`;
		if (!selected) continue;
		const match = /^- \[([a-z0-9]+(?:-[a-z0-9]+)*)\]\(\.\/\1\.md\) · (.*)$/.exec(line);
		if (!match) continue;
		const [, id, title] = match;
		const action = resourceAction(cwd, `${folder}/${id}.md`);
		docs.set(id, { ...action, label: clean(`${title} · ${id}`) });
	}
	return Array.from(docs.values());
}

export function pages(cwd: string, tags?: string, activity?: Activity): BrowseRow[][] {
	let items: Item[] = [];
	let taskError: string | undefined;
	try { items = store(cwd, "list", "task", undefined, { membership: true }); }
	catch (error) { taskError = String(error); }
	const workspace = taskPages(items, (key, full) => full ? store(cwd, "record", "task", key) : load(cwd, key), cwd, activity);
	if (taskError) workspace.push({ key: "!tasks", title: "Tasks unavailable", status: "", detail: () => taskError! });
	let records: Item[];
	try { records = list(cwd, "proposal", tags); }
	catch (error) {
		return [workspace, [{ key: "!proposals", title: "Proposals unavailable", status: "", detail: () => String(error) }]];
	}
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
			const metadata = [value.id, `v${value.version}`, status(value), value.taskError ? `Tasks unavailable · ${value.taskError}` : activity || "No tasks"].join(" · ");
			const legacy: { name: string; resources?: ResourceAction[]; body: string }[] = [];
			try {
				const docs = legacyDocuments(cwd, p.id);
				if (docs.length) legacy.push({ name: `Legacy Tasks (${docs.length})`, resources: docs, body: docs.map(d => `- ${d.label}`).join('\n') });
			} catch { legacy.push({ name: 'Legacy Tasks', body: 'Document index unavailable' }); }
			const design = [`# ${value.title}`, [metadata, labels].filter(Boolean).join("  \n"), value.summary, value.body];
			return [
				{ name: "Overview", body: design.filter(Boolean).join("\n\n") },
				{ name: "Tasks", taskGroups, body: taskGroups.map(group => `## ${group.name}\n${group.rows.map(row => `- ${row}`).join("\n") || "None"}`).join("\n\n"),
					links: [...value.tasks, ...value.related].map(t => ({ tab: 0, key: t.id })) },
				...legacy,
				{ name: "Resources", resources, body: resources.map(r => `- ${r.label}`).join("\n") || "No resources" },
				{ name: "History", body: value.history.map((e: {version: number; at: string; type: string}) => `- v${e.version} · ${e.at} · ${e.type}`).join("\n") }
			];
		};
		return { key: p.id, title: [clean(p.title), labels, ...(taskError ? ["Tasks unavailable"] : [`${members.length} tasks`, running ? `${running} running` : ""])].filter(Boolean).join(" · "), status: status(p), sections,
			detail: () => sections().map(s => s.body).join("\n\n") };
	});
	return [workspace, proposals];
}
