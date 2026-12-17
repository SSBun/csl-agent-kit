'use strict';
// Restore only an isolated copy. Existing scores and original release locks stay read-only.
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const { execFileSync } = require('node:child_process');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pre-formation-'));
try {
  const suite = path.join(root, 'evals/memory');
  fs.mkdirSync(suite, { recursive: true });
  for (const folder of ['memory', 'experimental']) {
    fs.cpSync(
      path.resolve(__dirname, '../../bin', folder),
      path.join(root, 'bin', folder),
      { recursive: true },
    );
  }
  execFileSync(
    'patch',
    [
      '--batch',
      '-s',
      '-p0',
      '-i',
      path.join(__dirname, 'round16-source.patch'),
    ],
    { cwd: path.join(root, 'bin/memory') },
  );
  for (const file of [
    'auto-fact.js',
    'auto-fact-design.json',
    'auto-fact-cases.js',
  ]) {
    fs.copyFileSync(path.join(__dirname, file), path.join(suite, file));
  }
  execFileSync(
    process.execPath,
    [
      path.join(suite, 'auto-fact.js'),
      'score',
      path.join(__dirname, 'auto-fact-results.jsonl'),
    ],
    { stdio: 'inherit' },
  );
  for (const [folder, patch] of [
    ['memory', 'source'],
    ['experimental', 'temporal'],
  ]) {
    const cwd = path.join(root, 'bin', folder);
    execFileSync(
      'patch',
      [
        '--batch',
        '-s',
        '-p0',
        '-i',
        path.join(__dirname, `round15-${patch}.patch`),
      ],
      { cwd },
    );
  }
  for (const file of fs.readdirSync(__dirname))
    if (
      /^(graph|lpg|temporal-graph|multi)(?:-|\.)/.test(file) &&
      /\.(json|js)$/.test(file)
    )
      fs.copyFileSync(path.join(__dirname, file), path.join(suite, file));
  for (const name of ['graph', 'lpg', 'temporal-graph'])
    execFileSync(
      process.execPath,
      [
        path.join(suite, name + '.js'),
        'score',
        path.join(__dirname, name + '-results.jsonl'),
      ],
      { stdio: 'inherit' },
    );
  execFileSync(
    process.execPath,
    [
      path.join(suite, 'multi.js'),
      'score',
      path.join(__dirname, 'multi-results.json'),
    ],
    { stdio: 'inherit' },
  );
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
