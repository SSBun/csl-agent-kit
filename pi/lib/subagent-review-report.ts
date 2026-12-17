import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

const text = Type.String({ pattern: "\\S" });
const strings = Type.Array(text);
const finding = Type.Object({ id: Type.String({ pattern: "^TR-[1-9][0-9]*$" }), requirement: text, location: text, trigger: text, impact: text, fix: text }, { additionalProperties: false });
const observation = Type.Object({ requirement: text, location: text, observed: text }, { additionalProperties: false });
const schema = Type.Object({
	outcome: Type.Union([Type.Literal("findings"), Type.Literal("no blocking findings"), Type.Literal("incomplete")]),
	findings: Type.Array(finding), evidence: Type.Array(observation), risks: strings, previous: strings,
	authorEvidence: text, limits: text,
}, { additionalProperties: false });
export type ReviewReport = Static<typeof schema>;

export const reportContract = `Return one JSON object without fences. Use only these keys:
- outcome: "findings" for blocking defects, "no blocking findings" for verified coverage without blockers, or "incomplete" for missing coverage or an unresolved blocking risk.
- findings: array of objects with nonempty string fields id (TR-1, TR-2, ...), requirement, location, trigger, impact, fix. Use unique IDs. Preserve open IDs and use the supplied nextFinding for new defects, starting at 1 without a ledger.
- evidence: one object per checked requirement with nonempty strings requirement, location and observed. Include counterevidence. At least one observation is required for a complete report.
- risks and previous: arrays of nonempty strings. Account for each prior TR-ID in previous. Use empty arrays when none.
- authorEvidence and limits: nonempty strings. State explicitly when none.
Never issue approval. A finding requires a feasible path and observable consequence.`;

export function parseReport(value: unknown): ReviewReport {
	if (!Value.Check(schema, value)) throw new Error("Invalid reviewer report");
	if (new Set(value.findings.map(f => f.id)).size !== value.findings.length ||
		(value.outcome !== "incomplete" && (!value.evidence.length || (value.outcome === "findings") !== !!value.findings.length)))
		throw new Error("Inconsistent review evidence or findings");
	return value;
}

// Keep the task ledger and its existing text consumers compatible.
export function taskReport(text: string) {
	const value = JSON.parse(text);
	if (value && !Object.hasOwn(value, "evidence") && typeof value.checks === "string") {
		const { outcome, findings, risks, previous, checks, authorEvidence, limits } = value;
		return { outcome, findings, risks, previous, checks, authorEvidence, limits, structured: undefined };
	}
	const report = parseReport(value);
	return {
		...report, structured: report,
		findings: report.findings.map(f => `${f.id}: ${f.requirement} at ${f.location}. ${f.trigger} → ${f.impact}. ${f.fix}`),
		checks: report.evidence.map(e => `${e.requirement} (${e.location}): ${e.observed}`).join("\n") || "Incomplete coverage",
	};
}

export function candidateReport(text: string) {
	// Legacy candidate feedback never enters the task ledger. Do not infer a verdict from prose.
	if (!/^[\s]*[\[{`]/.test(text)) return { feedback: text, format: "legacy-text" };
	const structured = parseReport(JSON.parse(text));
	if (structured.previous.length) throw new Error("Candidate has no prior task ledger");
	return { feedback: text, format: "structured", structured };
}
