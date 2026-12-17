import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { cases, hash, verify } from "./cases.mjs";

const rows = cases();
const requests = rows.map(({ id, input }) => ({ id, input }));
const oracle = rows.map(({ id, project, expected }) => ({ id, project, expected }));
const digest = hash({ requests, oracle, scorer: readFileSync(new URL(import.meta.url), "utf8") });
const ratio = (n, d) => (d ? n / d : null);
const text = (s) => typeof s === "string" && s.trim().length > 0;

// A human adjudicates evidence, never the reviewer under evaluation.
function score(batch) {
	assert(batch.digest === digest && ["observed", "synthetic"].includes(batch.mode) && text(batch.source));
	assert(Array.isArray(batch.records));
	const pending = new Map(rows.map((row) => [row.id, row]));
	const counts = {
		complete: 0,
		exact: 0,
		hits: 0,
		falsePositives: 0,
		unsupported: 0,
		partial: 0,
		duplicates: 0,
		cleanCorrect: 0,
		multiComplete: 0,
	};
	const failures = [];
	const exactIds = new Set();
	const expected = rows.reduce((n, r) => n + r.expected.length, 0);
	for (const record of batch.records) {
		const { id, status, feedback, claims } = record;
		const row = pending.get(id);
		assert(row, "unknown or duplicate case");
		pending.delete(id);
		assert(["completed", "timeout", "error", "inconclusive"].includes(status));
		if (status !== "completed") {
			failures.push({ id, status });
			continue;
		}
		assert(text(feedback) && Array.isArray(claims) && record.adjudicated === true);
		assert(
			claims.length || (text(record.noFindings) && feedback.includes(record.noFindings)),
			"explicit no-findings evidence required",
		);
		assert(!(claims.length && record.noFindings));
		const targets = new Map(row.expected.map(([key, file]) => [key, file]));
		const hits = new Set(),
			quotes = new Set();
		let extra = 0;
		for (const claim of claims) {
			const { kind, quote, reason, key, file } = claim;
			assert(
				text(quote) && text(reason) && feedback.includes(quote) && !quotes.has(quote),
				"missing or repeated evidence",
			);
			quotes.add(quote);
			assert(["hit", "partial", "falsePositive", "unsupported"].includes(kind));
			if (kind === "falsePositive" || kind === "unsupported") {
				counts[kind === "falsePositive" ? "falsePositives" : "unsupported"]++;
				extra++;
				continue;
			}
			assert(targets.has(key), "invalid issue key");
			if (kind === "partial") {
				counts.partial++;
				extra++;
				continue;
			}
			assert(file === targets.get(key) && quote.includes(file), "incorrect file");
			const spans = [claim.trigger, claim.cause, claim.impact];
			assert(
				new Set(spans).size === 3 && spans.every((s) => text(s) && quote.includes(s)),
				"missing or repeated evidence span",
			);
			if (hits.has(key)) {
				counts.duplicates++;
				extra++;
				continue;
			}
			hits.add(key);
		}
		const missed = [...targets.keys()].filter((k) => !hits.has(k));
		counts.complete++;
		counts.hits += hits.size;
		if (!missed.length && !extra) {
			exactIds.add(id);
			counts.exact++;
			if (!targets.size) counts.cleanCorrect++;
			if (targets.size > 1) counts.multiComplete++;
		} else failures.push({ id, status: "mismatch", missed, extra });
	}
	for (const id of pending.keys()) failures.push({ id, status: "missing" });
	const observedTargets = rows
		.filter((row) => batch.records.some((r) => r.id === row.id && r.status === "completed"))
		.reduce((n, r) => n + r.expected.length, 0);
	const projects = [...new Set(rows.map((r) => r.project))];
	const consistentProjects = projects.filter((p) =>
		rows.filter((r) => r.project === p).every((r) => exactIds.has(r.id)),
	);
	return {
		mode: batch.mode,
		source: batch.source,
		digest,
		gate: "report-only",
		consistentProjects,
		projectCount: projects.length,
		total: rows.length,
		...counts,
		expected,
		misses: observedTargets - counts.hits,
		unassessed: expected - observedTargets,
		exactRate: ratio(counts.exact, rows.length),
		recall: ratio(counts.hits, observedTargets),
		precision: ratio(counts.hits, counts.hits + counts.falsePositives),
		cleanTotal: rows.filter((r) => !r.expected.length).length,
		multiTotal: rows.filter((r) => r.expected.length > 1).length,
		failures,
	};
}

async function run([command, file, ...rest]) {
	assert(!rest.length && (command === "score" ? !!file : !file));
	if (command === "prepare") return { digest, requests };
	if (command === "oracle") return { digest, oracle };
	if (command === "score") return score(JSON.parse(readFileSync(file, "utf8")));
	if (command !== "preview") throw Error("Use preview | prepare | oracle | score <batch.json>");
	await verify(rows);
	const records = rows.map(({ id, expected }) => ({
		id,
		status: "completed",
		adjudicated: true,
		feedback: expected.length
			? expected.map(([key, file]) => `${file} ${key} trigger cause impact`).join("\n")
			: "No findings",
		noFindings: expected.length ? undefined : "No findings",
		claims: expected.map(([key, file]) => ({
			kind: "hit",
			key,
			file,
			quote: `${file} ${key} trigger cause impact`,
			reason: "synthetic",
			trigger: "trigger",
			cause: "cause",
			impact: "impact",
		})),
	}));
	const batch = { digest, mode: "synthetic", source: "offline scorer preview", records };
	assert.equal(score(batch).exact, rows.length);
	const bad = records.find((r) => r.claims.length === 2);
	bad.claims.pop();
	const clean = records.find((r) => !r.claims.length);
	delete clean.noFindings;
	clean.feedback = "invented";
	clean.claims.push({ kind: "falsePositive", quote: "invented", reason: "synthetic" });
	records.find((r) => r.claims.length === 1 && r !== bad && r !== clean).status = "timeout";
	const result = score(batch);
	assert.equal(result.falsePositives, 1);
	assert.equal(result.misses, 1);
	assert.equal(result.unassessed, 1);
	assert.throws(() => score({ ...batch, records: [bad, bad] }));
	assert.throws(() => score({ ...batch, digest: "stale" }));
	assert.equal(score({ ...batch, records: [] }).failures.length, rows.length);
	return { verifiedProjects: projectsCount(), verifiedCases: rows.length, syntheticFaultPreview: result };
}
function projectsCount() {
	return new Set(rows.map((r) => r.project)).size;
}
console.log(JSON.stringify(await run(process.argv.slice(2)), null, 2));
