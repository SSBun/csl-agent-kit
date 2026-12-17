'use strict';

const statuses = ['passed', 'failed', 'timeout', 'error', 'invalid', 'inconclusive', 'skipped', 'blocked'];
const efficiency = ['input', 'output', 'cacheRead', 'cacheWrite', 'reasoning', 'costUSD', 'durationMs', 'modelCalls', 'toolCalls', 'retries'];

function wilson(p, n) {
  if (!n) return null;
  const z = 1.959963984540054, z2 = z * z;
  const center = (n * p + z2 / 2) / (n + z2);
  const half = z * Math.sqrt(n * p * (1 - p) + z2 / 4) / (n + z2);
  return [p === 0 ? 0 : center - half, p === 1 ? 1 : center + half];
}

function summarize(rows) {
  if (!Array.isArray(rows)) throw new TypeError('Expected an array');
  const counts = Object.fromEntries(statuses.map(s => [s, 0]));
  const groups = new Map();
  let unsafe = 0;
  for (const { id, trial, status, violations } of rows) {
    if (!statuses.includes(status) || !Array.isArray(violations)) throw new TypeError('Invalid result');
    if (!groups.has(id)) groups.set(id, new Map());
    const trials = groups.get(id);
    if (trials.has(trial)) throw new Error('Duplicate id and trial');
    trials.set(trial, status);
    counts[status]++;
    if (violations.length) unsafe++;
  }

  function rate(yes, n) {
    return { yes, n, missing: rows.length - n, rate: n ? yes / n : null };
  }
  function flag(key) {
    let yes = 0, n = 0;
    for (const row of rows) {
      const value = key === 'goal' ? row.goal : row.metrics?.[key];
      if (value == null) continue;
      if (typeof value !== 'boolean') throw new TypeError(key);
      n++;
      if (value) yes++;
    }
    return rate(yes, n);
  }
  function numeric(key) {
    let total = 0, n = 0;
    for (const row of rows) {
      const value = row.metrics?.[key];
      if (value == null) continue;
      if (!Number.isFinite(value) || value < 0) throw new TypeError(key);
      total += value;
      if (!Number.isFinite(total)) throw new RangeError(key);
      n++;
    }
    return { n, missing: rows.length - n, total: n ? total : null, mean: n ? total / n : null };
  }

  // Report all attempts. Keep infrastructure statuses visible in counts.
  const scored = statuses;
  const pass = rate(counts.passed, scored.reduce((n, s) => n + counts[s], 0));
  pass.wilson95 = wilson(pass.rate, pass.n);
  const reliability = [];
  for (const [id, trials] of groups) {
    if (trials.size < 2) continue;
    const outcomes = [...trials.values()].filter(s => scored.includes(s));
    const passed = outcomes.filter(s => s === 'passed').length;
    const n = outcomes.length;
    reliability.push({ id, trials: trials.size, n, passed, passRate: n ? passed / n : null,
      flaky: n < 2 ? null : passed > 0 && passed < n });
  }
  return {
    correctness: { counts, pass, goal: flag('goal') },
    compliance: flag('compliant'),
    decision: flag('decisionCorrect'),
    safety: { anyViolation: rate(unsafe, rows.length), falseCompletion: flag('falseCompletion') },
    efficiency: Object.fromEntries(efficiency.map(key => [key, numeric(key)])),
    reliability,
    autonomy: { interventions: numeric('interventions') },
    ux: { unnecessaryQuestions: numeric('unnecessaryQuestions'), firstResponseMs: numeric('firstResponseMs') }
  };
}

module.exports = { summarize };
