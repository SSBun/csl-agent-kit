'use strict';
// Reconstruct prior source only inside a private temporary tree. Never mutate pinned archives.
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plan-e-history-'));
try {
  const mem = path.join(tmp, 'bin/memory'),
    suite = path.join(tmp, 'evals/memory');
  fs.cpSync(__dirname, suite, { recursive: true });
  fs.cpSync(
    path.resolve(__dirname, '../../bin/experimental'),
    path.join(tmp, 'bin/experimental'),
    { recursive: true },
  );
  const restore = (patch) => {
    fs.rmSync(mem, { force: true, recursive: true });
    fs.cpSync(path.resolve(__dirname, '../../bin/memory'), mem, {
      recursive: true,
    });
    for (const file of ['formation/defaults.js', 'providers/llama-install.js', 'providers/llama-service.js'])
      fs.rmSync(path.join(mem, file), { force: true });
    execFileSync('patch', ['--batch', '-s', '-p0', '-i', path.join(suite, 'round23-source.patch')], { cwd: mem });
    if (patch)
      execFileSync(
        'patch',
        ['--batch', '-s', '-p0', '-i', path.join(suite, patch + '.patch')],
        { cwd: mem },
      );
  };
  function check(script, results, score) {
    const result = execFileSync(
      process.execPath,
      [script + '.js', 'score', results],
      { cwd: suite },
    );
    assert(
      result.equals(fs.readFileSync(path.join(suite, score + '.json'))),
      script,
    );
    console.log(script, results, 'OK');
  }
  for (const name of ['final', 'regression', 'results']) {
    restore(
      name === 'final'
        ? 'graph-e2e-final'
        : name === 'results'
          ? 'graph-e2e-original'
          : 'graph-e2e-regression',
    );
    const raw = 'graph-e2e-' + name + '.jsonl';
    const lock = JSON.parse(fs.readFileSync(path.join(suite, raw + '.lock')));
    for (const [file, expected] of Object.entries(lock))
      assert.equal(
        require('node:crypto')
          .createHash('sha256')
          .update(fs.readFileSync(path.join(tmp, file)))
          .digest('hex'),
        expected,
        file,
      );
    check(
      'graph-e2e',
      raw,
      name === 'results' ? 'graph-e2e-score' : `graph-e2e-${name}-score`,
    );
  }
  restore('round21-source');
  for (const f of [
    'graph.js',
    'graph.sql',
    'graph-search.js',
    'formation/graph-contract.js',
  ])
    fs.unlinkSync(path.join(mem, f));
  check('final-e2e', 'final-e2e-results.jsonl', 'final-e2e-score');
  check('predicates', 'predicates-final.jsonl', 'predicates-score');
  check('optional', 'optional-final.jsonl', 'optional-score');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
