import { builtinRole, type AgentType } from "./subagent-definitions.ts";
import { taskReport } from "./subagent-review-report.ts";
import { readFileSync } from "node:fs";
import { store, verifyReview } from "./task-store.ts";
import type { workspaceTools } from "./subagent-workspace.ts";

export type Role = AgentType;
export type Review = { taskId: string; snapshot: string; model: string };
export function rolePrompt(role: Role, mode: "task" | "candidate" = "task") {
	const { instructions } = builtinRole(role);
	if (role !== "reviewer") return instructions;
	const sections = /^## Task review\n([\s\S]+?)\n## Candidate review\n([\s\S]+)$/.exec(instructions);
	if (!sections?.[1].trim() || !sections[2].trim()) throw new Error("Invalid reviewer instructions");
	if (mode === "candidate") return sections[2].trim();
	const prompt = sections[1].trim();
	const fixed = readFileSync(new URL("./reviewer-prompt.txt", import.meta.url), "utf8").trim();
	if (!fixed) throw new Error("Missing fixed reviewer prompt");
	return `${fixed}\n\n${prompt}`;
}

export function reviewScope(cwd: string, review: Review, access: Awaited<ReturnType<typeof workspaceTools>>) {
	const { taskId, snapshot } = review;
	let registration: { version: number; feedback: string } | undefined;
	function current(task = store(cwd, "context", "task", taskId)) {
		const assessment = task.review;
		if (task.status !== "in_review" || assessment?.status !== "pending" || assessment.snapshot !== snapshot ||
			task.stale.length || task.hold || JSON.stringify(assessment.feedback) !== registration?.feedback) {
			throw new Error("Reviewer requires a current independent assessment");
		}
		verifyReview(cwd, task);
		return task;
	}
	const initial = current();
	const required: string[] = initial.review.files.map((item: { file: string }) => item.file);
	for (const file of required) access.resolve(file);
	const ledger: { entries: { id: string; finding: string }[]; pass: number; nextFinding: number } =
		initial.reviewLedger ?? { entries: [], pass: 0, nextFinding: 1 };
	return {
		facts: { title: initial.title, alignmentTarget: initial.alignmentTarget, scope: initial.scope, targets: initial.targets, decisions: initial.notes?.filter((n: {kind: string}) => n.kind === "decision"), results: initial.results, summary: initial.summary, deliverables: initial.deliverables },
		...review, fingerprint: initial.review.fingerprint, ledger, files: required,
		register(report: object) {
			const saved = store(cwd, "feedback", "task", taskId, { expected: initial.version, report });
			registration = { version: saved.version, feedback: JSON.stringify(report) };
		},
		check() {
			// Read context and history under one lock so a concurrent completion cannot split the snapshot.
			const task = store(cwd, registration ? "record" : "context", "task", taskId);
			if (registration && task.version > registration.version) {
				// report archives the exact feedback and consumes the pending assessment.
				// A reset also archives feedback, but must never count as an owner report.
				const record = task;
				const last = record.reports?.at(-1);
				// Ownership and progress entries advance the log without advancing the task version.
				const version = registration.version;
				const index = record.timeline.findLastIndex((event: { type: string; version: number }) =>
					event.type === "task.feedback" && event.version === version);
				if (index < 0) throw new Error("Review scope changed");
				// Validated proposal bindings change only ownership metadata, even after completion.
				const events = record.timeline.slice(index + 1).filter((event: { type: string; change: object }) =>
					!(["task.assign", "task.unassign"].includes(event.type) && Object.hasOwn(event.change, "ownershipRevision")));
				const reviewed = record.review?.status === "reviewed" &&
					record.review.snapshot === snapshot && ["in_review", "completed"].includes(record.status);
				const findings = last?.outcome === "findings" && !record.review && record.status === "in_progress";
				if (record.planRevision !== initial.planRevision || task.hold || task.stale.length ||
					JSON.stringify(last) !== registration.feedback || (!reviewed && !findings) ||
					events[0]?.type !== "task.report" || events.slice(1).some((event: { type: string }) =>
						!reviewed || !["task.verify", "task.complete"].includes(event.type))) throw new Error("Review scope changed");
				verifyReview(cwd, reviewed ? record : initial);
			} else if (current(task).version !== (registration?.version ?? initial.version)) throw new Error("Review scope changed");
		},
	};
}

export function reviewReport(scope: ReturnType<typeof reviewScope>, inspected: Set<string>, runId: string, output: string, reads = inspected) {
	scope.check();
	const { check: _check, facts: _facts, register, ledger, ...identity } = scope;
	const report = taskReport(output);
	if (!reads.size) throw new Error("No review material read");
	const listed = new Set(identity.files);
	const full = identity.files.filter(file => inspected.has(file));
	const partial = identity.files.filter(file => reads.has(file) && !inspected.has(file));
	const skipped = identity.files.filter(file => !reads.has(file) && !inspected.has(file));
	const extra = [...reads].filter(file => !listed.has(file));
	const missing = ledger?.entries?.filter((item: { id: string }) => !report.previous.some((s: string) => s.match(/\bTR-\d+\b/g)?.includes(item.id))) ?? [];
	// Record retrieval separately from the model's account of the claims it verified.
	report.limits += ` Host read coverage: ${JSON.stringify({ full, partial, skipped, extra })}.`;
	if (missing.length) report.limits += ` Unaddressed prior findings: ${missing.map(item => item.id).join(", ")}.`;
	report.structured.limits = report.limits;
	const { outcome, findings, risks, previous, checks, authorEvidence, limits } = report;
	const feedback = { ...identity, ...(report.structured ? { structured: report.structured } : {}), runId, mode: "independent subagent", outcome, findings, risks, previous, checks, authorEvidence, limits };
	register(feedback);
	return JSON.stringify(feedback);
}
