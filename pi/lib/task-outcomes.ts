import { checkpointQuantity } from "./task-checkpoint.ts";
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
		live: ["in_progress", "in_review", "running"].includes(t.status),
	};
}

function results(t: Task): Section | undefined {
	const files = t.deliverables ?? [],
		checks = t.verification,
		data = t.results ?? {};
	const answered = t.targets.filter((target) => Object.hasOwn(data, target.id)).length;
	const self = t.review?.status === "not_required" || (t.review?.status === "passed" && !t.required && t.review.grade !== "R2");
	if (!files.length && !answered && !checks && !t.integration && !self) return;
	const limits = [...(checks?.limitations ?? [])];
	const evidence: string[] = [],
		acceptance: string[] = [],
		outputs: string[] = [];
	for (const target of t.targets) {
		const value = Object.hasOwn(data, target.id) ? data[target.id] : undefined;
		const linked = files.filter((d) => d.targetIds.includes(target.id));
		if (linked.length)
			outputs.push(
				`**${target.description.trim()}**\n\n` +
					bullets(linked.map((d) => join(d.label, d.path ?? d.url ?? d.proposalId ?? d.id, d.change))),
			);
		acceptance.push(
			`**${value ? "Evidence recorded" : "Pending"}** · ${target.description}`,
			bullets(target.acceptanceCriteria ?? []),
		);
		if (!value) continue;
		acceptance.push(typeof value === "string" ? value : value.summary);
		if (typeof value === "string") continue;
		limits.push(...(value.limitations ?? []).map((s) => `${target.description} — ${s}`));
		evidence.push(`**${target.id}** · ${target.description}`);
		for (const e of value.evidence) {
			const file = files.find((d) => d.id === e.deliverableId);
			evidence.push(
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
	const summary = t.summary;
	const status = t.status === "completed" ? "Completed" : `Status · ${t.status.replaceAll("_", " ")}`;
	const assessment = self
		? join(checks ? "Self-verified" : "Self-check recorded", "Independent review not required")
		: undefined;
	return page(
		t,
		"Results",
		[
			`## Outcome · ${status}`,
			summary,
			t.hold || (t.stale?.length ? `Stale inputs · ${t.stale.join(", ")}` : t.reason),
			group("Limitations & exceptions", [...new Set(limits)]),
			files.length ? `## Deliverables · ${files.length}` : undefined,
			...outputs,
			`## Acceptance · ${answered}/${t.targets.length} targets with evidence`,
			...acceptance,
			t.integration && "## Integration",
			t.integration,
			"## Verification",
			assessment,
			checks?.evidence ?? "Final verification not recorded",
			bullets((checks?.checks ?? []).map((c) => join(c.status, c.name, c.observed))),
		],
		[
			self ? join(t.review?.grade, t.review?.reason, t.review?.snapshot) : undefined,
			group(
				"Artifact references",
				files.map((d) =>
					join(
						d.id,
						d.kind,
						d.path ?? d.url ?? d.proposalId,
						d.version && `v${d.version}`,
						d.targetIds.join(", "),
					),
				),
			),
			evidence.length ? "## Evidence" : undefined,
			...evidence,
		],
	);
}

function review(t: Task): Section | undefined {
	const gate = t.review,
		pending = gate?.feedback,
		ledger = t.reviewLedger?.entries ?? [];
	const rounds = [...(t.reports ?? []), ...(pending ? [pending] : [])];
	if (
		!rounds.length &&
		!ledger.length &&
		!t.required &&
		gate?.grade !== "R2" &&
		gate?.status !== "required" &&
		gate?.status !== "incomplete" &&
		gate?.status !== "failed" &&
		gate?.status !== "skipped"
	)
		return;
	const latest = rounds.at(-1);
	const state =
		pending?.outcome === "incomplete"
			? "Incomplete"
			: pending
				? "Awaiting owner confirmation"
				: ledger.length
					? "Open findings"
					: (t.required || gate?.grade === "R2") && gate?.status === "passed"
						? "Passed"
						: gate?.status === "skipped"
							? "Skipped"
							: gate?.status === "failed" || gate?.status === "incomplete" || latest?.outcome === "incomplete"
								? "Incomplete"
								: t.required || gate?.status === "required"
									? "Required"
									: "Past reviews";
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
				if (r !== pending) entry.disposition = line;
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
			join(gate?.grade, gate?.status, gate?.snapshot),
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

function history(t: Task): Section | undefined {
	const notes = t.notes ?? [],
		decisions = notes.filter((n) => n.kind === "decision");
	const events = (t.timeline ?? []).map(({ at, type, change }) => ({
		at, type,
		text: type === "task.checkpoint" && change
			? join(at, "Checkpoint", change.nodeId, change.checkpointId, checkpointQuantity(change), `Plan ${change.planRevision} · Generation ${change.generation}`)
			: change?.ownershipRevision
				? join(at, change.proposalId ? "Proposal assigned" : "Proposal unassigned", change.proposalId ?? change.previousProposalId ?? undefined)
				: join(at, type, change?.nodeId, change?.nodeStatus, change?.targetId, change?.status),
	}));
	const others = notes
		.filter((n) => n.kind !== "decision")
		.map((n) => ({ at: n.at, type: "note", text: join(n.at, n.kind, n.text, n.reason, n.source) }));
	if (!notes.length && !events.length) return;
	const lines = [...events, ...others].sort((a, b) => a.at.localeCompare(b.at));
	const checkpoints = lines.filter(l => l.type === "task.checkpoint");
	const ordinary = lines.filter(l => l.type !== "task.checkpoint");
	const keyEvents = ordinary.filter((l) => l.type !== "task.node" && l.type !== "task.note");
	const important = keyEvents.length || decisions.length ? keyEvents : ordinary;
	return page(
		t,
		"History",
		[
			decisions.length ? "## Decisions" : undefined,
			...decisions.map((n) =>
				paragraphs([
					`**${n.text.trim()}**`,
					join(
						n.at,
						n.id,
						n.supersedes && `Supersedes ${n.supersedes}`,
						n.id && decisions.some((d) => d.supersedes === n.id) ? "Superseded" : undefined,
					),
					n.reason && `**Reason** — ${n.reason}`,
					n.source && `**Source** — ${n.source}`,
				]),
			),
			group("Recent checkpoints", checkpoints.slice(-10).map(row => row.text)),
			group(
				"Timeline",
				important.map((l) => l.text),
			),
		],
		[
			important.length + Math.min(10, checkpoints.length) !== lines.length
				? group(
						"All events",
						lines.map((l) => l.text),
					)
				: undefined,
		],
	);
}
export function outcomeSections(t: Task): Section[] {
	return [results(t), review(t), history(t)].filter((s): s is Section => !!s);
}
