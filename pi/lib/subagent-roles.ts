import { taskReport } from "./subagent-review-report.ts";
import { readFileSync } from "node:fs";
import { store, verifyReview } from "./task-store.ts";
import { evidence as workspace, type workspaceTools } from "./subagent-workspace.ts";

export type Role = "explorer" | "reviewer";
export type Review = { taskId: string; snapshot: string; model: string };
export function rolePrompt(role: Role) {
	if (role !== "explorer" && role !== "reviewer") throw new Error("Unknown CSL role");
	const source = readFileSync(new URL(`../agents/${role}.md`, import.meta.url), "utf8").replaceAll("\r\n", "\n");
	const communication = role === "explorer" ? ", notify_parent, ask_parent, request_access" : "";
	const header = `---\nname: ${role}\ntools: read, search, ls, find, git_status, git_diff${communication}\n---\n`;
	if (!source.startsWith(header) || !source.slice(header.length).trim()) throw new Error("Invalid or unauthorized agent profile");
	const prompt = source.slice(header.length);
	if (role === "explorer") return prompt;
	const workflow = readFileSync(new URL("../../skills/meta/task-review/references/review_workflow.md", import.meta.url), "utf8");
	const fixed = workflow.match(/## Fixed Reviewer Prompt[\s\S]*?```text\r?\n([\s\S]*?)\r?\n```/)?.[1];
	if (!fixed) throw new Error("Missing fixed reviewer prompt");
	return `${fixed}\n\n${prompt}`;
}

export function reviewScope(cwd: string, review: Review, access: Awaited<ReturnType<typeof workspaceTools>>) {
	const { taskId, snapshot } = review;
	let registration: { version: number; sequence: number; feedback: string } | undefined;
	function current(task = store(cwd, "context", "task", taskId)) {
		const assessment = task.review;
		if (task.status !== "in_review" || assessment?.status !== "required" || assessment.snapshot !== snapshot ||
			task.topicCurrent === false || task.stale.length || task.hold || JSON.stringify(assessment.feedback) !== registration?.feedback) {
			throw new Error("Reviewer requires a current independent assessment");
		}
		verifyReview(cwd, task);
		return task;
	}
	const initial = current();
	const required = new Map<string, string>(initial.review.files.map((item: {file: string; sha256: string}) => [item.file, item.sha256]));
	for (const file of required.keys()) access.resolve(file);
	const ledger: { entries: { id: string; finding: string }[]; pass: number; nextFinding: number } =
		initial.reviewLedger ?? { entries: [], pass: 0, nextFinding: 1 };
	return {
		...review, fingerprint: initial.review.fingerprint, ledger, files: [...required.keys()],
		register(report: object) {
			const saved = store(cwd, "feedback", "task", taskId, { expected: initial.version, report });
			// Timeline sequence also counts proposal assignments and removals.
			registration = { version: saved.version, sequence: saved.version + (saved.ownership?.revision ?? 0), feedback: JSON.stringify(report) };
		},
		check() {
			const task = store(cwd, "context", "task", taskId);
			if (registration && task.version > registration.version) {
				// report archives the exact feedback and consumes the pending assessment.
				// A reset also archives feedback, but must never count as an owner report.
				const record = store(cwd, "record", "task", taskId);
				const last = record.reports?.at(-1);
				const sequence = registration.sequence;
				const events = record.timeline.filter((event: { version: number }) => event.version > sequence);
				const passed = last?.outcome === "no blocking findings" && record.review?.status === "passed" &&
					record.review.snapshot === snapshot && ["in_review", "completed"].includes(record.status);
				const findings = last?.outcome === "findings" && !record.review && record.status === "in_progress";
				if (record.version !== task.version || record.planRevision !== initial.planRevision || task.hold || task.stale.length ||
					task.topicCurrent === false || JSON.stringify(last) !== registration.feedback || (!passed && !findings) ||
					events[0]?.type !== "task.report" || events.slice(1).some((event: { type: string }) =>
						!passed || !["task.verify", "task.complete"].includes(event.type))) throw new Error("Review scope changed");
				verifyReview(cwd, passed ? record : initial);
			} else if (current(task).version !== (registration?.version ?? initial.version)) throw new Error("Review scope changed");
			for (const [file, hash] of required) {
				if (access.observed.get(file)?.sha256 !== hash) throw new Error("Snapshot file missing or changed");
			}
			const extra = [...access.observed.values()].filter(item => !required.has(item.file));
			workspace.verifyAccess(cwd, extra);
			return extra;
		},
	};
}

export function reviewReport(scope: ReturnType<typeof reviewScope>, inspected: Set<string>, runId: string, output: string) {
	const workspaceEvidence = scope.check();
	const { check: _check, register, ledger, ...identity } = scope;
	const report = taskReport(output);
	const text = (value: unknown) => typeof value === "string" && value.trim().length > 0;
	if (!report || !["findings", "no blocking findings", "incomplete"].includes(report.outcome) ||
		![report.checks, report.authorEvidence, report.limits].every(text) ||
		![report.findings, report.risks, report.previous].every(v => Array.isArray(v) && v.every(text)) ||
		(report.outcome === "no blocking findings" && report.findings.length) ||
		(report.outcome === "findings" && !report.findings.length) ||
		ledger?.entries?.some((item: { id: string }) => !report.previous.some((s: string) => s.match(/\bTR-\d+\b/g)?.includes(item.id))) ||
		identity.files.some(path => !inspected.has(path))) throw new Error("Incomplete review");
	const { outcome, findings, risks, previous, checks, authorEvidence, limits } = report;
	const feedback = { ...identity, ...(report.structured ? { structured: report.structured } : {}), runId, mode: "independent subagent", workspaceEvidence, outcome, findings, risks, previous, checks, authorEvidence, limits };
	if (outcome !== "incomplete") register(feedback);
	return JSON.stringify(feedback);
}
