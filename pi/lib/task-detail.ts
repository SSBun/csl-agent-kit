import { overviewText, workflowData, type Workflow } from "./task-workflow.ts";
import { outcomeSections } from "./task-outcomes.ts";
import { executionData } from "./task-execution.ts";
import type { Task } from "./current-plan.ts";

import type { ResourceAction } from "./proposal-resource.ts";

export type ProgressPage = { body: string; nextBefore: number | null };
export type Section = { progressPage?: (before?: number) => ProgressPage; expanded?: string; artifacts?: (ResourceAction & { reference: string })[]; workflow?: Workflow; resources?: ResourceAction[]; taskGroups?: { name: string; rows: string[] }[]; links?: { tab: number; key: string }[]; initial?: boolean; execution?: ReturnType<typeof executionData>; live?: boolean; name: string; body: string; appendix?: string };
type Report = { checks?: string; authorEvidence?: string; limits?: string; snapshot?: string; runId: string; outcome: string; model?: string; findings: string[]; risks: string[]; previous: string[] };
type Reference = { proposalId?: string; kind: string; label?: string; path?: string; url?: string; id?: string };
type Observation = { kind: string; command?: string; exitCode?: number; deliverableId?: string; observed: string; criteria?: string[] };
export type RecordFields = {
	alignmentTarget?: { outcome: string; doneWhen: string[]; boundaries?: string[] };
	required?: boolean;
	version: number; parentId?: string; createdAt?: string; startedAt?: string; completedAt?: string; updatedAt: string;
	intent?: string; summary?: string; background?: Record<string, string>; scope?: string | Record<string, string[]>;
	references?: Reference[]; deliverables?: (Reference & { targetIds: string[]; change?: string })[];
	results?: Record<string, string | { summary: string; evidence: Observation[]; limitations?: string[] }>;
	notes?: { at: string; kind: string; text: string; reason?: string; source?: string; id?: string; supersedes?: string }[];
	verification?: { status?: string; evidence: string; checks?: { name: string; status: string; observed: string }[]; limitations?: string[] };
	review?: { status?: string; unavailable?: string; reason: string; feedback?: Report; snapshot: string };
	reports?: Report[]; reviewLedger?: { entries: { id?: string; firstPass?: number; finding: string }[] };
	revisions?: { targets?: Task["targets"]; scope?: RecordFields["scope"]; alignmentTarget?: RecordFields["alignmentTarget"]; revision: number; revisedAt?: string; reason?: string; steps?: { description: string; id: string }[];
		graph?: { nodes: { id: string; taskId?: string; description?: string }[]; edges: Task["edges"] } }[];
	timeline?: { seq?: number; at: string; type: string; change?: { status?: string; nodeId?: string; nodeStatus?: string; targetId?: string;
		generation?: number; planRevision?: number; completed?: number; total?: number;
		ownershipRevision?: number; proposalId?: string | null; previousProposalId?: string | null } }[];
};
const join = (...items: (string | number | undefined)[]) => items.filter(v => v !== undefined && v !== "").join(" · ");

export function recordSections(t: Task, plan: Task["nodes"], notice?: string, children = new Map<string, Task>()): Section[] {
	const overview = workflowData(t, notice);
	const sections: Section[] = [{ name: "Overview", body: overviewText(overview), workflow: overview, links: overview.links, initial: true }];
	if (!plan.length && !t.executions?.length) return [...sections, ...outcomeSections(t)];
	const active = ["in_progress", "in_review", "running"].includes(t.status);
	const revisions: string[] = [];
	for (const r of t.revisions ?? []) {
		revisions.push(`## Previous plan ${r.revision}`, join(r.revisedAt, r.reason));
		for (const n of r.graph?.nodes ?? r.steps ?? []) revisions.push(`- ${n.id} · ${n.description ?? ("taskId" in n ? n.taskId : "")}`);
		for (const edge of r.graph?.edges ?? []) revisions.push(`- ${edge.from} ${edge.kind} → ${edge.to}`);
	}
	const execution = executionData({ ...t, nodes: plan }, children, notice);
	const body = [`# ${t.title}`, `Plan v${t.planRevision} · ${execution.state} · ${t.atomicReason ? `Atomic · ${t.atomicReason}` : execution.summary}`, notice].filter(Boolean).join("\n\n");
	sections.push({ name: "Plan", body, execution, live: active,
		appendix: revisions.filter(Boolean).join("\n\n") });
	sections.push(...outcomeSections(t));
	return sections;
}
