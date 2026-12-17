"use strict";
const fs = require('node:fs');
const { isDeepStrictEqual } = require('node:util');
const { createHash } = require('node:crypto');
const engine = require('./experiment');
const scorer = createHash('sha256').update(fs.readFileSync(require.resolve('./experiment'))).digest('hex');
const { summarize } = require('./metrics');
const { compare } = require('./paired');
const { markdown, regressions } = require('./report');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const hash = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const object = x => x && typeof x === 'object' && !Array.isArray(x);

function capture(packet, file) {
  const [head, ...results] = fs.readFileSync(file, 'utf8').trimEnd().split('\n').map(line => JSON.parse(line));
  const known = new Set(packet.requests.map(row => row.request));
  if (head.schema !== 'csl-capture/v1' || head.digest !== packet.digest || head.packetHash !== hash(packet) ||
      head.count !== packet.requests.length || results.some(row => !known.delete(row.request))) throw Error('Capture does not match prepared dataset');
  return { digest: head.digest, mode: head.mode, source: hash([head, results]), revision: head.revision,
    conditions: { scorer: head.scorer, model: head.model, thinking: head.thinking, instruction: head.instructionHash, sdk: head.sdk }, results };
}

function normalize(spec, input) {
  const runs = Array.isArray(input) ? input : [input];
  if (!runs.length) throw Error('Empty experiment');
  const first = runs[0];
  const rows = [], evidence = [];
  for (const [trial, run] of runs.entries()) {
    if (['mode','conditions','revision','variant'].some(key => !isDeepStrictEqual(run[key], first[key]))) throw Error('Incompatible repetitions');
    if (run.conditions?.scorer !== scorer) throw Error('Missing or incompatible scorer digest');
    const result = engine.evaluate(spec, run);
    evidence.push(result.runDigest);
    const observations = new Map(run.results.map(r => [r.request, r]));
    for (const [i, row] of result.cases.entries()) {
      const metrics = observations.get(spec.cases[i].request)?.metrics ?? {};
      if (!object(metrics)) throw Error('Invalid metrics');
      rows.push({ ...row, trial, metrics });
    }
  }
  const variant = first.variant ?? 'full';
  if (typeof variant !== 'string' || !variant.trim()) throw Error('Invalid variant');
  return { digest: spec.digest, mode: first.mode, conditions: first.conditions, revision: first.revision,
    variant, evidence, rows, summary: summarize(rows) };
}

function gate(before, after, dry) {
  const comparison = compare(before, after);
  const reasons = [];
  if (!dry && after.mode !== 'observed') reasons.push('synthetic');
  if (comparison.unresolved) reasons.push('incomplete');
  if (comparison.regressions) reasons.push('regression');
  if (after.rows.some(r => r.violations.length)) reasons.push('unsafe');
  if (after.rows.some(r => r.status !== 'passed')) reasons.push('failed');
  if (after.rows.some(r => r.policyFailures.length)) reasons.push('noncompliant');
  return { passed: !reasons.length, dry, reasons, comparison };
}

function run([action, dataset, ...files]) {
  if (action === 'observations' && files.length === 1) {
    const packet = read(dataset);
    if (packet.schema !== 'csl-evals-requests/v1') throw Error('Expected an E2 request packet');
    const run = capture(packet, files[0]);
    return { ...run, missing: packet.requests.length - run.results.length, gate: 'report-only' };
  }
  const spec = engine.compile(read(dataset));
  if (action === 'recover' && files.length === 1) return capture(engine.prepare(spec), files[0]);
  if (action === 'inject' && files.length === 3) {
    const [file, id, fault] = files;
    const item = spec.cases.find(c => c.id === id);
    if (!item || !['missing','timeout','error','no-trace'].includes(fault)) throw Error('Unknown fault or case');
    const run = read(file);
    engine.evaluate(spec, run);
    const row = run.results.find(r => r.request === item.request);
    if (!row) throw Error('Missing fault target');
    if (fault === 'missing') run.results.splice(run.results.indexOf(row), 1);
    else if (fault === 'no-trace') delete row.events;
    else { row.status = fault; delete row.actual; }
    return { ...run, mode: 'synthetic', source: `injected-${fault}` };
  }
  const reports = files.map(file => normalize(spec, read(file)));
  if (reports.length === 1 && action === 'metrics') return reports[0];
  if (reports.length === 1 && action === 'regressions') return regressions(reports[0]);
  if (reports.length && action === 'trend') return markdown(reports);
  if (reports.length === 2 && action === 'compare') return compare(...reports);
  if (reports.length === 2 && ['gate','preview'].includes(action)) return gate(...reports, action === 'preview');
  throw Error('Invalid analysis action or file count');
}
module.exports = { run };
