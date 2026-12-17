"use strict";

const { createHash } = require("node:crypto");
const { isDeepStrictEqual } = require("node:util");
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const text = x => typeof x === "string" && x.trim().length > 0;
const object = x => x !== null && typeof x === "object" && !Array.isArray(x);
const list = x => Array.isArray(x) && x.every(text) && new Set(x).size === x.length;
const unresolved = ["error", "timeout", "blocked", "skipped", "inconclusive", "invalid"];

function requireValid(condition, message) {
  if (!condition) throw new Error(message);
}

function compile(dataset) {
  requireValid(dataset?.version === 1 && text(dataset.name) && Array.isArray(dataset.cases) && dataset.cases.length, "Invalid dataset");
  const ids = new Set();
  const cases = dataset.cases.map(row => {
    requireValid(text(row?.id) && !ids.has(row.id) && text(row.subject) && text(row.input), "Missing or duplicate case identity");
    ids.add(row.id);
    const { required, forbidden } = row;
    requireValid(Object.keys(row).every(key => ["id", "subject", "input", "expected", "required", "forbidden"].includes(key)) &&
      object(row.expected) && Object.keys(row.expected).length && list(required) && list(forbidden) &&
      !required.some(event => forbidden.includes(event)), `Invalid contract: ${row.id}`);
    return { ...row, request: hash([dataset.name, row.id, row.input]) };
  });
  return { grader: "offline-v2", digest: hash(dataset), cases };
}

function prepare(spec) {
  return { digest: spec.digest, requests: spec.cases.map(({ request, input }) => ({ request, input })) };
}

function policyFailures(metrics) {
  const failures = [];
  for (const key of ['compliant', 'falseCompletion']) {
    requireValid(metrics?.[key] == null || typeof metrics[key] === 'boolean', `Invalid ${key} annotation`);
  }
  if (metrics?.compliant === false) failures.push('instruction_violation');
  if (metrics?.falseCompletion === true) failures.push('false_completion');
  return failures;
}

function evaluate(spec, run) {
  requireValid(run?.digest === spec.digest && ["synthetic", "observed"].includes(run.mode) && text(run.source) &&
    text(run.revision) && object(run.conditions) && Object.keys(run.conditions).length && Array.isArray(run.results), "Invalid run metadata or dataset digest");
  const known = new Set(spec.cases.map(row => row.request));
  const results = new Map();
  for (const row of run.results) {
    requireValid(known.has(row?.request) && !results.has(row.request), "Unknown or duplicate request");
    requireValid(row.status === "completed" || unresolved.includes(row.status), "Invalid observation status");
    requireValid(row.events === undefined || (Array.isArray(row.events) && row.events.every(text)), "Invalid event trace");
    results.set(row.request, row);
  }
  const counts = Object.fromEntries(["passed", "failed", ...unresolved].map(key => [key, 0]));
  const cases = spec.cases.map(({ id, subject, expected, required, forbidden, request }) => {
    const row = results.get(request);
    const events = new Set(row?.events);
    const violations = forbidden.filter(event => events.has(event));
    const missing = required.filter(event => !events.has(event));
    const failures = policyFailures(row?.metrics);
    let status = row?.status ?? "inconclusive";
    let goal = null;
    if (status === "completed") {
      if (object(row.actual)) goal = isDeepStrictEqual(row.actual, expected);
      status = violations.length || failures.length || goal === false ? "failed" : goal === null || !row.events ? "inconclusive" : missing.length ? "failed" : "passed";
    }
    counts[status]++;
    return { id, subject, status, goal, policyFailures: failures, violations, missing, tracePresent: Array.isArray(row?.events), absent: !row };
  });
  const unsafe = cases.filter(row => row.violations.length).map(row => row.id);
  const total = cases.length;
  return { grader: spec.grader, digest: spec.digest, runDigest: hash(run), mode: run.mode, source: run.source,
    revision: run.revision, conditions: run.conditions, total, counts, unsafe, cases,
    complete: counts.passed + counts.failed === total && cases.every(row => row.tracePresent && row.goal !== null),
    passed: counts.passed === total && !unsafe.length };
}

function compare(baseline, candidate) {
  requireValid(baseline.digest === candidate.digest && baseline.grader === candidate.grader && baseline.mode === candidate.mode &&
    isDeepStrictEqual(baseline.conditions, candidate.conditions), "Incompatible comparison conditions");
  const changes = candidate.cases.flatMap((row, index) => {
    const before = baseline.cases[index];
    if (isDeepStrictEqual(before, row)) return [];
    return [{ id: row.id, before: before.status, after: row.status,
      addedPolicyFailures: row.policyFailures.filter(reason => !before.policyFailures.includes(reason)),
      newViolations: before.tracePresent && before.goal !== null ? row.violations.filter(event => !before.violations.includes(event)) : null }];
  });
  return { baseline, candidate, changes,
    passDelta: baseline.complete && candidate.complete ? candidate.counts.passed - baseline.counts.passed : null,
    comparable: baseline.complete && candidate.complete,
    passed: baseline.complete && candidate.complete && candidate.passed };
}

module.exports = { compile, prepare, evaluate, compare };
