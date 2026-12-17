'use strict';
// Run the original collector unchanged, binding a separate lock in a disposable copy.
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  { execFileSync } = require('node:child_process');
const [op, file] = process.argv.slice(2);
if (!['original', 'regression'].includes(op) || !file)
  throw Error('Expected original|regression FILE');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'unified-replay-'));
try {
  const suite = path.join(root, 'evals/memory'),
    cwd = path.join(root, 'bin/experimental');
  fs.mkdirSync(suite, { recursive: true });
  for (const name of ['experimental', 'memory'])
    fs.cpSync(
      path.resolve(__dirname, '../../bin', name),
      path.join(root, 'bin', name),
      { recursive: true },
    );
  for (const name of ['unified.js', 'unified-design.json'])
    fs.copyFileSync(path.join(__dirname, name), path.join(suite, name));
  if (op === 'original')
    execFileSync(
      'patch',
      [
        '--batch',
        '-s',
        '-p0',
        '-i',
        path.join(__dirname, 'unified-before.patch'),
      ],
      { cwd },
    );
  fs.copyFileSync(
    path.join(
      __dirname,
      op === 'original'
        ? 'unified-release.json'
        : 'unified-regression-lock.json',
    ),
    path.join(suite, 'unified-release.json'),
  );
  execFileSync(
    process.execPath,
    [
      path.join(suite, 'unified.js'),
      op === 'original' ? 'score' : 'final',
      path.resolve(file),
    ],
    { stdio: 'inherit' },
  );
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
