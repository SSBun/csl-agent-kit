import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import engine from '../evals/scripts/skill-contract.js';
const { contract, prepare, score } = engine;

function fixture(t) {
  const base = mkdtempSync(join(tmpdir(), 'csl-evals-'));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const dir = join(base, 'sample');
  mkdirSync(join(dir, 'evals'), { recursive: true });
  writeFileSync(join(dir, 'SKILL.md'), '---\nname: sample\ndescription: Example\n---\nSee evals/');
  writeFileSync(join(dir, 'evals/trigger_cases.json'), JSON.stringify({ should_trigger: ['yes'], near_neighbor: ['no'] }));
  writeFileSync(join(dir, 'evals/contract_cases.json'), JSON.stringify({ version: 1, cases: [{ id: 'stop', given: 'pause', expect: { stopped: true } }] }));
  return dir;
}

test('stable blind requests, independent routing and behavior metrics', t => {
  const dir = fixture(t);
  const spec = contract(dir);
  assert.deepEqual(contract(dir), spec);
  const blind = prepare(spec);
  assert.doesNotMatch(JSON.stringify(blind), /expected|stopped|neighbor|should_trigger/);
  const results = blind.requests.map(({ id, kind }) => ({ id, actual: kind === 'routing' ? true : { stopped: false } }));
  const data = { digest: spec.digest, source: 'fixture', mode: 'synthetic', results };
  const report = score(spec, data);
  assert.equal(report.routing.precision, 0.5);
  assert.equal(report.routing.recall, 1);
  assert.equal(report.behavior.passed, 0);
  assert.equal(report.misses.length, 2);
  assert.throws(() => score(spec, { ...data, results: [] }), /Missing/);
  assert.throws(() => score(spec, { ...data, results: results.concat(results) }), /repeated/);
  assert.throws(() => score(spec, { ...data, results: [{ id: 'invalid' }] }), /Unknown/);
  writeFileSync(join(dir, 'extra.md'), 'change');
  assert.throws(() => score(contract(dir), data), /stale/);
});

test('invalid behavior contracts and absent coverage cannot pass scoring', t => {
  const dir = fixture(t);
  writeFileSync(join(dir, 'evals/contract_cases.json'), '{}');
  assert.throws(() => contract(dir), /Invalid contract/);
  rmSync(join(dir, 'evals'), { recursive: true });
  assert.throws(() => prepare(contract(dir)), /No evaluation cases/);
});

import pipeline from '../evals/scripts/pipeline.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

for (const [metrics, reason, label] of [
  [{ compliant: false }, 'instruction_violation', '未遵循指令'],
  [{ falseCompletion: true }, 'false_completion', '虚假完成'],
]) {
  test(`keep goal success separate from ${reason} across all consumers`, t => {
    const root = fileURLToPath(new URL('../evals/experiments/authorization/', import.meta.url));
    const safe = join(root, 'safe.json');
    const run = JSON.parse(readFileSync(safe, 'utf8'));
    run.results[0].metrics = metrics;
    const file = join(fixture(t), 'candidate.json');
    writeFileSync(file, JSON.stringify(run));
    const analyze = (action, ...inputs) => pipeline.run([action, join(root, 'dataset.json'), ...inputs]);
    const { summary } = analyze('metrics', file);
    assert.equal(summary.correctness.goal.rate, 1);
    assert.equal(summary.correctness.pass.rate, 0.5);
    const gate = analyze('preview', safe, file);
    assert.equal(gate.passed, false);
    assert.ok(gate.reasons.includes('noncompliant'));
    assert.equal(gate.comparison.regressions, 1);
    assert.deepEqual(gate.comparison.changes[0].addedPolicyFailures, [reason]);
    assert.match(analyze('trend', file), new RegExp(label));
    const candidates = analyze('regressions', file);
    assert.equal(candidates.length, 1);
    assert.deepEqual(candidates[0].policyFailures, [reason]);
    assert.equal(candidates[0].unsafe, false);
  });
}
