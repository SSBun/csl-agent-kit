import { randomUUID } from "node:crypto";
import { Type, type Static, type TLiteral } from "typebox";
import { Value } from "typebox/value";
import type { Mission } from "./guard-controller.ts";

const strict = { additionalProperties: false };
const text = Type.String({ minLength: 1, maxLength: 800, pattern: "\\S" });
const identity = {
	schemaVersion: Type.Literal(1),
	progressSeq: Type.Integer({ minimum: 0 }),
	missionId: text,
	taskId: text,
	taskVersion: Type.Integer({ minimum: 1 }),
	evaluationId: text,
	phase: Type.Union([Type.Literal("milestone"), Type.Literal("final")]),
};
export const evaluationRequest = Type.Object(
	{
		...identity,
		goal: Type.String({ minLength: 1, maxLength: 4000 }),
		criteria: Type.Array(text, { minItems: 1, maxItems: 32, uniqueItems: true }),
		nextGap: Type.Integer({ minimum: 1 }),
		open: Type.Array(Type.Object({ id: text, criterionIds: Type.Array(text), expected: text, reason: text }, strict)),
	},
	strict,
);
export type AssessmentInput = Static<typeof evaluationRequest>;
const references = Type.Array(Type.Object({ source: text, observation: text }, strict), { minItems: 1 });
const choices = <T extends string>(...values: T[]) =>
	Type.Union(values.map((value) => Type.Literal(value)) as [TLiteral<T>, ...TLiteral<T>[]]);
export const reportSchema = Type.Object(
	{
		...identity,
		verdict: choices("achieved", "unmet", "unverified", "blocked"),
		summary: text,
		criteria: Type.Array(
			Type.Object(
				{
					criterionId: text,
					status: choices("passed", "partial", "unmet", "pending", "unverified", "blocked"),
					evidence: references,
					gapIds: Type.Array(text, { uniqueItems: true }),
				},
				strict,
			),
			{ maxItems: 32 },
		),
		resolved: Type.Array(Type.Object({ id: text, evidence: references }, strict)),
		gaps: Type.Array(
			Type.Object(
				{
					id: text,
					criterionIds: Type.Array(text, { minItems: 1, uniqueItems: true }),
					category: choices(
						"missing_requirement",
						"incomplete_implementation",
						"incorrect_behavior",
						"integration_failure",
						"regression",
						"missing_evidence",
						"external_dependency",
						"authorization_required",
					),
					expected: text,
					actual: text,
					reason: text,
					remediation: text,
					evidence: references,
				},
				strict,
			),
		),
	},
	strict,
);
export type Report = Static<typeof reportSchema>;
type ProgressTask = {
	version: number;
	status: string;
	nodes?: { progress?: { seq: number; advancedAt?: string; completed?: number } }[];
};
// Task progress events share the task version, but have monotonically increasing log sequences.
export function progressSeq(task: ProgressTask) {
	return task.nodes?.reduce((max, node) => Math.max(max, node.progress?.seq ?? 0), 0) ?? 0;
}
export function progressAdvanced(task: ProgressTask) {
	return JSON.stringify(
		task.nodes?.filter((n) => n.progress?.advancedAt).map((n) => [n.progress?.advancedAt, n.progress?.completed]) ?? [],
	);
}
export function assessmentInput(
	g: Mission,
	t: ProgressTask,
	previous?: { request: AssessmentInput; report: Report },
): AssessmentInput {
	if (g.config.mode !== "goal") throw Error("Goal required");
	const prior = new Set(previous?.request.open.map((item) => item.id));
	return {
		open:
			previous?.report.gaps.map(({ id, criterionIds, expected, reason }) => ({ id, criterionIds, expected, reason })) ??
			[],
		nextGap: previous
			? previous.request.nextGap + previous.report.gaps.filter((item) => !prior.has(item.id)).length
			: 1,
		schemaVersion: 1,
		missionId: g.missionId,
		taskId: g.config.taskId,
		progressSeq: progressSeq(t),
		taskVersion: t.version,
		evaluationId: randomUUID(),
		phase: t.status === "completed" ? "final" : "milestone",
		goal: g.config.goal,
		criteria: g.config.criteria,
	};
}
export type Assessor = (
	input: AssessmentInput,
	signal: AbortSignal,
) => Promise<{
	report: unknown;
	observations: import("./subagent-workspace.ts").Observation[];
	runId: string;
	model: string;
}>;

export function evaluate(input: AssessmentInput, output: unknown) {
	if (!Value.Check(reportSchema, output) || JSON.stringify(output).length > 65536)
		throw Error("Invalid goal evaluation schema");
	for (const key of Object.keys(identity) as (keyof typeof identity)[]) {
		if (output[key] !== input[key]) throw Error("Goal evaluation identity mismatch");
	}
	const { criteria, gaps } = output;
	if (criteria.length !== input.criteria.length) throw Error("Missing goal decisions");
	const ids = new Set(gaps.map((g) => g.id));
	if (ids.size !== gaps.length) throw Error("Duplicate gap");
	const prior = new Map(input.open.map((g) => [g.id, g]));
	const closed = new Set(output.resolved.map((g) => g.id));
	if (
		closed.size !== output.resolved.length ||
		output.resolved.some((g) => !prior.has(g.id) || ids.has(g.id)) ||
		input.open.some((g) => !ids.has(g.id) && !closed.has(g.id))
	)
		throw Error("Unaccounted prior gap");
	let next = input.nextGap;
	for (const gap of gaps) {
		const old = prior.get(gap.id);
		if (
			old
				? old.expected !== gap.expected || JSON.stringify(old.criterionIds) !== JSON.stringify(gap.criterionIds)
				: gap.id !== `G${next++}`
		)
			throw Error("Invalid gap identity");
	}
	criteria.forEach(({ criterionId, status, gapIds }, i) => {
		if (criterionId !== `C${i + 1}` || (input.phase === "final" && status === "pending"))
			throw Error("Invalid criterion");
		if ((status === "passed" || status === "pending") !== !gapIds.length || gapIds.some((id) => !ids.has(id)))
			throw Error("Missing or unexpected gap");
	});
	for (const gap of gaps) {
		const linked = criteria.filter((c) => c.gapIds.includes(gap.id));
		if (linked.length !== gap.criterionIds.length || linked.some((c) => !gap.criterionIds.includes(c.criterionId)))
			throw Error("Invalid gap references");
	}
	const statuses = new Set(criteria.map((c) => c.status));
	const verdict = statuses.has("blocked")
		? "blocked"
		: statuses.has("unmet") || statuses.has("partial")
			? "unmet"
			: statuses.has("pending") || statuses.has("unverified")
				? "unverified"
				: "achieved";
	if (verdict !== output.verdict) throw Error("Contradictory goal evaluation");
	return {
		report: output,
		passed: criteria.filter((c) => c.status === "passed").length,
		blocked: verdict === "blocked",
		gaps: gaps.map(
			(g) =>
				`${g.id} [${g.criterionIds.join(",")}] ${g.reason} Expected: ${g.expected} Actual: ${g.actual} Repair: ${g.remediation}`,
		),
	};
}
