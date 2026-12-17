import { workflowData, type Workflow } from "./task-workflow.ts";
import { outcomeSections } from "./task-outcomes.ts";
import { executionData } from "./task-execution.ts";
import type { Task } from "./current-plan.ts";

import type { ResourceAction } from "./proposal-resource.ts";

export type CheckpointPage = { body: string; nextBefore: number | null };
export type Section = { checkpointPage?: (before?: number) => CheckpointPage; expanded?: string; artifacts?: (ResourceAction & { reference: string })[]; workflow?: Workflow; resources?: ResourceAction[]; taskGroups?: { name: string; rows: string[] }[]; links?: { tab: number; key: string }[]; initial?: boolean; execution?: ReturnType<typeof executionData>; live?: boolean; name: string; body: string; appendix?: string; diagram?: (width: number, badges?: boolean) => { text: string; state?: string; badge?: string }[] };
type Report = { checks?: string; authorEvidence?: string; limits?: string; snapshot?: string; runId: string; outcome: string; model?: string; findings: string[]; risks: string[]; previous: string[] };
type Reference = { proposalId?: string; version?: number; kind: string; label?: string; path?: string; url?: string; id?: string };
type Observation = { kind: string; command?: string; exitCode?: number; deliverableId?: string; observed: string; criteria?: string[] };
export type RecordFields = {
	required?: boolean;
	version: number; parentId?: string; createdAt?: string; startedAt?: string; completedAt?: string; updatedAt: string;
	intent?: string; summary?: string; background?: Record<string, string>; scope?: string | Record<string, string[]>;
	references?: Reference[]; deliverables?: (Reference & { targetIds: string[]; change?: string })[];
	results?: Record<string, string | { summary: string; evidence: Observation[]; limitations?: string[] }>;
	notes?: { at: string; kind: string; text: string; reason?: string; source?: string; id?: string; supersedes?: string }[];
	verification?: { evidence: string; checks?: { name: string; status: string; observed: string }[]; limitations?: string[] };
	review?: { grade: string; status: string; reason: string; feedback?: Report; snapshot: string };
	reports?: Report[]; reviewLedger?: { entries: { id?: string; firstPass?: number; finding: string }[] };
	revisions?: { revision: number; revisedAt?: string; reason?: string; steps?: { description: string; id: string }[];
		graph?: { nodes: { id: string; taskId?: string; description?: string }[]; edges: Task["edges"] } }[];
	timeline?: { at: string; type: string; change?: { status?: string; nodeId?: string; nodeStatus?: string; targetId?: string;
		checkpointId?: string; generation?: number; planRevision?: number; completed?: number; total?: number;
		ownershipRevision?: number; proposalId?: string | null; previousProposalId?: string | null } }[];
};
const join = (...items: (string | number | undefined)[]) => items.filter(v => v !== undefined && v !== "").join(" · ");
const link = (r: Reference) => join(r.kind, r.label, r.path ?? r.url ?? r.proposalId ?? r.id, r.version && `v${r.version}`);
function workflow(t: Task, answered: number, monitor: Workflow) {
	const { completed, total } = t.progress;
	const rows = [t.startedAt ? "✓ Started" : "○ Start"];
	rows.push(`Steps · ${completed}/${total} · Plan v${t.planRevision}`);
	for (const row of monitor.rows) if (row.child) {
		rows.push(`${"  ".repeat(row.depth ?? 1)}↳ ${row.title.replace(/[\\`*_\[\]<>~]/g, "\\$&")} · ${row.meta}`);
	}
	if (t.integration || t.nodes.some(n => n.taskId)) rows.push(`${t.integration ? "✓" : "○"} Integration`);
	rows.push(`${answered === t.targets.length ? "✓" : "○"} Self-check · ${answered}/${t.targets.length} targets with evidence`);
	const review = t.review;
	rows.push(review ? `✓ Review assessment · ${review.grade}` : "○ Review assessment");
	const open = t.reviewLedger?.entries.length ?? 0;
	if (review?.feedback) rows.push(`▶ Independent review · ${review.feedback.outcome} · awaiting confirmation`);
	else if (review?.status === "passed") rows.push(review.grade === "R2" ? "✓ Independent review · passed" : "– Independent review · not required");
	else if (t.required || review?.status === "required" || open) rows.push("○ Independent review · required");
	else rows.push("○ Independent review · to be determined");
	for (const [i, report] of (t.reports ?? []).entries()) rows.push(`  ↳ Report ${i + 1} · ${report.outcome}`);
	if (open) rows.push(`  ↳ ${open} open finding${open === 1 ? "" : "s"}`);
	if (t.status === "blocked" || t.status === "paused") {
		const index = t.timeline?.findLastIndex(e => e.type === (t.status === "blocked" ? "task.block" : "task.pause"));
		const previous = index !== undefined && index > 0 ? t.timeline?.[index - 1].change?.status : undefined;
		rows.unshift(join(t.status === "blocked" ? "! Blocked" : "Ⅱ Paused", previous && `previous status: ${previous.replaceAll("_", " ")}`));
	}
	rows.push(t.verification ? "✓ Final verification · passed" : "○ Final verification");
	rows.push(t.status === "completed" ? "✓ Completed" : t.status === "cancelled" ? "× Cancelled" : "○ Completion");
	return rows.map((row, i) => `${i === rows.length - 1 ? "└" : i ? "├" : "┌"}─ ${row}`).join("  \n");
}

export function recordSections(t: Task, plan: string[], notice?: string, children = new Map<string, Task>(), agents?: import("./workspace-preview.ts").AgentActivity[]): Section[] {
	const sections: Section[] = [];
	function add(name: string, parts: (string | undefined)[]) {
		const text = parts.filter(Boolean).join("\n\n");
		if (text) sections.push({ name, body: `# ${t.title}\n\n${text}` });
	}
	const answered = Object.keys(t.results ?? {}).length;
	const elapsed = t.startedAt ? Math.max(0, Math.floor((Date.parse(t.completedAt ?? (t.status === "cancelled" ? t.updatedAt : new Date().toISOString())) - Date.parse(t.startedAt)) / 1000)) : undefined;
	const header = [join(t.id, t.status, t.intent, `v${t.version}`, `Plan ${t.planRevision}`), notice, "## Agent workflow"];
	const overview = [
		join(t.createdAt && `Created ${t.createdAt}`, t.startedAt && `Started ${t.startedAt}`, `Updated ${t.updatedAt}`, t.completedAt && `Completed ${t.completedAt}`, elapsed !== undefined ? `Elapsed ${elapsed}s` : undefined),
		t.summary && `## Summary\n\n${t.summary}`, t.background && "## Background",
		...Object.entries(t.background ?? {}).map(([k, s]) => `**${k === "expectedValue" ? "Expected value" : k}** — ${s}`), "## Targets"];
	for (const target of t.targets) {
		overview.push(`- ${Object.hasOwn(t.results ?? {}, target.id) ? "✓" : "○"} **${target.id}** ${target.description}`,
			target.acceptanceCriteria?.map(c => `- ${c}`).join("\n"));
	}
	if (t.scope) overview.push("## Scope", typeof t.scope === "string" ? t.scope : Object.entries(t.scope).map(([k, a]) => `**${k}** — ${a.join(" · ")}`).join("\n\n"));
	if (t.parentId || t.proposalId || t.topic || t.references?.length) overview.push("## Context", t.parentId && `Parent · ${t.parentId}`, t.proposalId ? `Proposal · ${t.proposalId}` : t.topic && join("Legacy topic", t.topic.id, t.topic.specHash), ...(t.references ?? []).map(r => `Reference · ${link(r)}`));
	const monitor = workflowData(t, notice, children, agents);
	const overviewBody = [ `# ${t.title}`, ...header, workflow(t, answered, monitor), ...overview ]
		.filter(Boolean).join("\n\n");
	const active = ["in_progress", "in_review", "running"].includes(t.status);
	sections.push({ name: "Overview", body: overviewBody, workflow: monitor, initial: !active,
		live: !["completed", "cancelled", "historical"].includes(t.status) || monitor.rows.some(row => row.id.startsWith("run:") && ["running", "queued", "needs reply"].includes(row.state)) });
	const revisions: string[] = [];
	for (const r of t.revisions ?? []) {
		revisions.push(`## Previous plan ${r.revision}`, join(r.revisedAt, r.reason));
		for (const n of r.graph?.nodes ?? r.steps ?? []) revisions.push(`- ${n.id} · ${n.description ?? ("taskId" in n ? n.taskId : "")}`);
		for (const edge of r.graph?.edges ?? []) revisions.push(`- ${edge.from} ${edge.kind} → ${edge.to}`);
	}
	add("Plan", plan.length ? plan : [...(active ? ["No steps yet"] : []), ...revisions]);
	if (active) Object.assign(sections[sections.length - 1], { initial: true, live: true });
	if (plan.length && revisions.length) sections[sections.length - 1].appendix = revisions.filter(Boolean).join("\n\n");
	if (t.nodes.length || t.executions.length) {
		const execution = executionData(t, children);
		add("Execution", execution.markdown);
		Object.assign(sections[sections.length - 1], { execution, live: ["in_progress", "in_review"].includes(t.status) });
	}
	sections.push(...outcomeSections(t));
	return sections;
}
