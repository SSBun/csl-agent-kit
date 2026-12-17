'use strict';
const { isDeepStrictEqual } = require('node:util');

function index(run) {
  if (!run || typeof run.digest !== 'string' || typeof run.mode !== 'string' ||
      typeof run.revision !== 'string' || typeof run.variant !== 'string' ||
      !run.conditions || typeof run.conditions !== 'object' || Array.isArray(run.conditions) ||
      !Array.isArray(run.rows)) throw new Error('Invalid run');
  const rows = new Map();
  for (const row of run.rows) {
    if (typeof row.id !== 'string' || !Number.isSafeInteger(row.trial)) throw new Error('Invalid pair');
    const key = JSON.stringify([row.id, row.trial]);
    if (rows.has(key)) throw new Error(`Duplicate pair ${key}`);
    rows.set(key, row);
  }
  return rows;
}

function resolved(row) {
  return ['passed', 'failed'].includes(row.status) && row.goal != null && row.tracePresent;
}

function compare(baseline, candidate) {
  const before = index(baseline), after = index(candidate);
  if (baseline.digest !== candidate.digest || baseline.mode !== candidate.mode ||
      !isDeepStrictEqual(baseline.conditions, candidate.conditions)) throw new Error('Incompatible runs');
  if (before.size !== after.size) throw new Error('Missing pairs');

  const changes = [], clusters = new Map();
  const metrics = { costUSD: { count: 0, delta: null }, durationMs: { count: 0, delta: null } };
  let regressions = 0, improvements = 0, unresolved = 0, paired = 0, sum = 0;
  for (const [key, a] of before) {
    const b = after.get(key);
    if (!b) throw new Error(`Missing pair ${key}`);
    const { id, trial } = a;
    const addedViolations = b.violations.filter(v => !a.violations.some(w => isDeepStrictEqual(v, w)));
    const pending = !resolved(a) || !resolved(b);
    const pass = row => Number(row.status === 'passed' && Boolean(row.goal));
    const delta = pending ? null : pass(b) - pass(a);
    const addedPolicyFailures = b.policyFailures.filter(reason => !a.policyFailures.includes(reason));
    const regression = delta < 0 || addedViolations.length > 0 || addedPolicyFailures.length > 0;
    const improvement = delta > 0;
    if (regression) regressions++;
    if (improvement) improvements++;
    if (pending) unresolved++;
    else {
      paired++;
      sum += delta;
      const cluster = clusters.get(id) || { sum: 0, count: 0 };
      cluster.sum += delta;
      cluster.count++;
      clusters.set(id, cluster);
    }
    const change = { id, trial, regression, improvement, addedViolations, addedPolicyFailures, unresolved: pending,
      baselineStatus: a.status, candidateStatus: b.status, passDelta: delta };
    for (const [name, metric] of Object.entries(metrics)) {
      const x = a.metrics?.[name], y = b.metrics?.[name];
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      change[name + 'Delta'] = y - x;
      metric.delta = (metric.delta ?? 0) + y - x;
      metric.count++;
    }
    changes.push(change);
  }

  // Cluster-robust standard error of the pair-weighted mean, corrected for cluster count.
  const passDelta = paired ? sum / paired : null;
  const n = clusters.size;
  let squares = 0;
  for (const c of clusters.values()) squares += (c.sum - c.count * passDelta) ** 2;
  const standardError = n > 1 ? Math.sqrt(squares * n / (n - 1)) / paired : null;
  return { changes, regressions, improvements, unresolved, paired, passDelta: unresolved ? null : passDelta, metrics,
    uncertainty: { clusters: n, standardError: unresolved ? null : standardError } };
}

module.exports = { compare };
