import { panelText } from "./panel-text.ts";
import { localStamp } from "./task-workflow.ts";
import { progressQuantity } from "./task-progress.ts";
import type { Task } from "./current-plan.ts";
import type { Section } from "./task-detail.ts";

const join = (...parts: (string | number | undefined)[]) =>
	parts.filter((p) => p !== undefined && p !== "").join(" · ");
const paragraphs = (parts: (string | undefined)[]) => parts.filter(Boolean).join("\n\n");
const bullets = (items: string[]) => items.map((s) => `- ${s}`).join("\n");
const group = (title: string, items: string[]) => (items.length ? `## ${title}\n\n${bullets(items)}` : undefined);
const ids = (line: string) => line.match(/\bTR-[1-9]\d*\b/g) ?? [];

function page(t: Task, name: string, body: (string | undefined)[], details: (string | undefined)[]): Section {
	const text = paragraphs([`# ${t.title}`, ...body]);
	const extra = paragraphs(details);
	return {
		name,
		body: text,
		expanded: extra ? paragraphs([text, extra]) : undefined,
		live: name === "Review" && t.status === "in_review",
	};
}

function results(t: Task): Section | undefined {
	const files = t.deliverables ?? [],
		checks = t.verification,
		data = t.results ?? {};
	const answered = t.targets.filter((target) => Object.hasOwn(data, target.id)).length;
	const self = t.review?.status === "not_required";
	const tr = panelText();
	const findings = [...new Set([...(t.reviewLedger?.entries.map(e => e.finding) ?? []), ...(t.review?.feedback?.findings ?? [])])];
	if (!files.length && !answered && !checks && !t.integration && !self && !findings.length && !t.reports?.length && !t.review) return;
	const limits = [...(checks?.limitations ?? [])];
	const acceptance: string[] = [];
	for (const target of t.targets) {
		const value = Object.hasOwn(data, target.id) ? data[target.id] : undefined;
		acceptance.push(
			`**${tr(value ? "Evidence recorded" : "Pending")}** · ${target.description}`,
			bullets(target.acceptanceCriteria ?? []),
		);
		if (!value) continue;
		acceptance.push(typeof value === "string" ? value : value.summary);
		if (typeof value === "string") continue;
		limits.push(...(value.limitations ?? []).map((s) => `${target.description} — ${s}`));
		for (const e of value.evidence) {
			const file = files.find((d) => d.id === e.deliverableId);
			acceptance.push(
				join(
					e.kind,
					e.command,
					e.exitCode === undefined ? undefined : `exit ${e.exitCode}`,
					e.deliverableId,
					file?.path ?? file?.url,
					e.observed,
					e.criteria?.join(", "),
				),
			);
			if (e.exitCode !== undefined && e.exitCode !== 0)
				limits.push(join(`Exit ${e.exitCode}`, e.command, e.observed));
		}
	}
	const review = t.review;
	const rounds = (t.reports?.length ?? 0) + Number(!!review?.feedback);
	const assessment = self ? tr("Not required") : review?.unavailable ? tr("No report") : review?.feedback ? tr("Awaiting confirmation")
		: review?.status === "reviewed" ? tr("Reviewed") : t.required ? tr("Pending") : undefined;
	return page(
		t,
		"Results",
		[
			t.completionIssue || t.hold || (t.stale?.length ? `Stale inputs · ${t.stale.join(", ")}` : t.reason),
			group(tr("Issues"), findings),
			`## ${tr("Verification")} · ${tr(checks?.status === "passed" ? "Passed" : "Pending")}`,
			assessment && join(tr("Independent review"), assessment, rounds ? `${tr("Reports")} ${rounds}` : undefined),
			review?.unavailable,
			group(tr("Limitations"), [...new Set(limits)]),
			`## ${tr("Execution targets")} · ${answered}/${t.targets.length} ${tr("with evidence")}`,
			...acceptance,
			t.integration && "## Integration",
			t.integration,
			checks?.evidence,
			bullets((checks?.checks ?? []).map((c) => join(c.status, c.name, c.observed))),
		],
		[
			self ? join(t.review?.reason, t.review?.snapshot) : undefined,
			group(
				"Artifact references",
				files.map((d) =>
					join(
						d.id,
						d.kind,
						d.label, d.change, d.path ?? d.url ?? d.proposalId,
						d.targetIds.join(", "),
					),
				),
			),
		],
	);
}

function review(t: Task): Section | undefined {
	const gate = t.review,
		pending = gate?.feedback,
		ledger = t.reviewLedger?.entries ?? [];
	const rounds = [...(t.reports ?? []), ...(pending ? [pending] : [])];
	if (!rounds.length && !ledger.length && !t.required) return;
	const latest = gate?.unavailable ? undefined : rounds.at(-1);
	const state = pending ? "Awaiting owner confirmation"
		: ledger.length ? "Open findings"
		: gate?.unavailable ? "No report"
		: gate?.status === "reviewed" ? "Reviewed"
		: t.required ? "Pending" : "Past reviews";
	const entries = new Map<
		string,
		{ text: string; first: number; history: string[]; open: boolean; pending: boolean; disposition?: string }
	>();
	const details: string[] = [];
	for (const [i, r] of rounds.entries()) {
		const round = i + 1;
		for (const line of r.previous) {
			for (const key of ids(line)) {
				const entry = entries.get(key);
				if (!entry) continue;
				entry.history.push(`Round ${round} · ${line}`);
			}
		}
		for (const [j, text] of r.findings.entries()) {
			const key = ids(text)[0] ?? `Round ${round} #${j + 1}`;
			const old = entries.get(key);
			entries.set(key, {
				first: old?.first ?? round,
				text,
				open: false,
				pending: r === pending,
				history: [...(old?.history ?? []), `Round ${round} · ${text}`],
			});
		}
		details.push(
			`**Round ${round}** · ${r.outcome}`,
			join(r.model, r.runId, r.snapshot),
			bullets([...r.previous, ...r.findings, ...r.risks]),
			paragraphs([r.checks, r.authorEvidence, r.limits]),
		);
	}
	for (const note of t.notes ?? []) {
		const key = note.kind === "review" && /^(TR-\d+) (?:fixed|refuted):/.exec(note.text)?.[1];
		const entry = key && entries.get(key);
		if (entry) entry.disposition = note.text;
	}
	for (const item of ledger) {
		const key = item.id ?? ids(item.finding)[0] ?? item.finding;
		const old = entries.get(key);
		entries.set(key, {
			first: old?.first ?? item.firstPass ?? 0,
			text: item.finding,
			open: true,
			pending: old?.pending ?? false,
			history: old?.history ?? [],
		});
	}
	const issues = [...entries.entries()].sort(([, a], [, b]) => Number(b.open) - Number(a.open));
	const closed = issues.filter(([, e]) => !e.open && !e.pending && e.disposition && t.reviewLedger).length;
	const items = issues.map(([key, e]) => {
		const status = e.open
			? "Open"
			: e.pending
				? "Awaiting confirmation"
				: e.disposition && t.reviewLedger
					? "Closed"
					: "Recorded";
		const category = e.text.match(
			/\[(Defect|Requirement Gap|Risk|Verification Gap|Evidence Gap|Suggestion)\]/i,
		)?.[1];
		return paragraphs([
			join(`**${key} · ${status}**`, category, e.first ? `First reported in round ${e.first}` : undefined),
			e.text,
			e.disposition,
		]);
	});
	return page(
		t,
		"Review",
		[
			`## Independent review · ${state}`,
			join(
				latest?.model,
				`${rounds.length} reports`,
				`${ledger.length} open`,
				`${closed} closed`,
				pending && `${pending.findings.length} pending findings`,
			),
			t.reason,
			gate?.reason,
			gate?.unavailable,
			items.length ? "## Findings" : undefined,
			...items,
			group("Latest report · risks", latest?.risks ?? []),
			latest?.checks && "## Coverage · latest report",
			latest?.checks,
			latest?.limits && "## Review limitations",
			latest?.limits,
		],
		[
			gate ? "## Assessment" : undefined,
			join(gate?.status, gate?.snapshot),
			...issues
				.filter(([, e]) => e.history.length > 1)
				.map(([key, e]) => `**${key} · Changes**\n\n${bullets(e.history)}`),
			group(
				"Owner assessments",
				(t.notes ?? []).filter((n) => n.kind === "review").map((n) => join(n.at, n.text)),
			),
			details.length ? "## Review history" : undefined,
			...details,
		],
	);
}

function historicalGoal(record: NonNullable<Task["revisions"]>[number] | Task) {
	if (record.alignmentTarget) return record.alignmentTarget;
	const scope = record.scope;
	return {
		outcome: record.targets?.map(goal => `${goal.id} · ${goal.description}`),
		doneWhen: record.targets?.flatMap(goal => (goal.acceptanceCriteria ?? []).map(c => `${goal.id} · ${c}`)),
		boundaries: typeof scope === "string" ? [scope] : Object.entries(scope ?? {}).flatMap(([key, items]) => items.map(item => `${panelText()(key)} · ${item}`)),
	};
}

function history(t: Task): Section | undefined {
	const notes = t.notes ?? [],
		decisions = notes.filter((n) => n.kind === "decision");
	const events = (t.timeline ?? []).map(({ seq, at, type, change }) => ({
		at, type,
		text: type === "task.progress" && change
			? join(at, "Progress", change.nodeId, `#${seq}`,  progressQuantity(change), `Plan ${change.planRevision} · Generation ${change.generation}`)
			: change?.ownershipRevision
				? join(at, change.proposalId ? "Proposal assigned" : "Proposal unassigned", change.proposalId ?? change.previousProposalId ?? undefined)
				: join(at, type, change?.nodeId, change?.nodeStatus, change?.targetId, change?.status),
	}));
	const others = notes
		.filter((n) => n.kind !== "decision")
		.map((n) => ({ at: n.at, type: "note", text: join(n.at, n.kind, n.text, n.reason, n.source) }));
	if (!notes.length && !events.length && !t.revisions?.length) return;
	const lines = [...events, ...others, ...decisions.map(n => ({at: n.at, text: join(n.at, n.kind, n.id, n.text, n.reason, n.source, n.supersedes)}))].sort((a, b) => a.at.localeCompare(b.at));
	const tr = panelText();
	const labels: Record<string,string> = {
		"task.created": "Task created", "task.start": "Started", "task.pause": "Paused", "task.block": "blocked",
		"task.reset": "Reset", "task.reopen": "Reopened", "task.cancel": "cancelled", "task.complete": "Completed",
		"task.feedback": "Review received", "task.report": "Review processed", "task.integrate": "Integration",
		"task.assign": "Proposal assigned", "task.unassign": "Proposal unassigned", "task.require-review": "Review required",
	};
	const entries: { at: string; text: string }[] = [];
	let started = false;
	for (const {at, type, change} of t.timeline ?? []) {
		let title = labels[type];
		if (type === "task.start") { if (started) title = "Resumed"; started = true; }
		if (type === "task.assess" && (change?.status === "in_review" || (t.required && !change?.status))) title = "Review requested";
		if (type === "task.node" && change?.nodeStatus === "completed") title = "Step completed";
		if (type === "plan.revised" && !t.revisions?.length) title = "Plan revised";
		if (!title) continue;
		const node = change?.nodeId && t.nodes.find(n => n.id === change.nodeId);
		entries.push({at, text: join(tr(title), node ? node.title : change?.nodeId, change?.proposalId ?? change?.previousProposalId ?? undefined)});
	}
	for (const n of decisions) entries.push({at: n.at, text: join(tr("Decision"), n.text, n.reason, n.source, n.supersedes && `${tr("Supersedes")} ${n.supersedes}`)});
	const revisions = t.revisions ?? [];
	for (const [i, r] of revisions.entries()) {
		if (!r.revisedAt) continue;
		const previous = historicalGoal(r);
		const next = historicalGoal(revisions[i+1] ?? t);
		const changes: string[] = [];
		for (const [field, label] of [["outcome", "Outcome"], ["doneWhen", "Done when"], ["boundaries", "Boundaries"]] as const) {
			const before = [previous[field] ?? []].flat();
			const after = [next?.[field] ?? []].flat();
			for (const item of before) if (!after.includes(item)) changes.push(`− ${tr(label)} · ${item}`);
			for (const item of after) if (!before.includes(item)) changes.push(`+ ${tr(label)} · ${item}`);
		}
		entries.push({at: r.revisedAt, text: paragraphs([join(tr("Plan revised"), `v${r.revision} → v${r.revision+1}`, r.reason), bullets(changes)])});
	}
	const timeline: string[] = [];
	let day = "";
	for (const e of entries.reverse().sort((a,b) => Date.parse(b.at) - Date.parse(a.at))) {
		const stamp = localStamp(e.at);
		if (stamp.slice(0,10) !== day) { day = stamp.slice(0,10); timeline.push(`## ${day}`); }
		timeline.push(`**${stamp.slice(11)}**  ${e.text}`);
	}
	const all = group(tr("All events"), [...lines].reverse().map(l => l.text));
	return page(t, "History", timeline.length ? timeline : [all], timeline.length ? [all] : []);
}
export function outcomeSections(t: Task): Section[] {
	return [results(t), review(t), history(t)].filter((s): s is Section => !!s);
}
