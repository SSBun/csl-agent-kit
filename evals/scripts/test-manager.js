'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { performance } = require('node:perf_hooks');
const root = path.resolve(__dirname, '../..');
const [major, minor] = process.versions.node.split('.').map(Number);
const supportsPi = major > 22 || (major === 22 && minor >= 19);

function discover(dir = 'tests', files = []) {
  const entries = fs.readdirSync(path.join(root, dir), { withFileTypes: true });
  for (const entry of entries) {
    const file = `${dir}/${entry.name}`;
    if (entry.isDirectory() && entry.name !== 'node_modules') discover(file, files);
    if (!entry.isFile() || !/\.test\.[cm]?js$/.test(entry.name)) continue;
    const group = /\/pi[-./]/.test(file) ? 'pi'
      : /(?:^|[-./])integration[-./]|\/(cli-install-output|archive-session|agent-hooks|task-files|third-party-skills)\.test\./.test(file) ? 'integration' : 'unit';
    files.push({ file, group });
  }
  return files;
}

function execute({ file, group }, timeout) {
  if (group === 'pi' && !supportsPi) return { status: 'skipped', reason: 'Requires Node 22.19+' };
  if (timeout <= 0) return { status: 'error', reason: 'Run deadline exceeded' };
  const flags = group === 'pi' ? ['--experimental-strip-types'] : [];
  return new Promise(resolve => {
    const detached = process.platform !== 'win32';
    const child = spawn(process.execPath, [...flags, '--test', file], {
      cwd: root, stdio: 'ignore', detached
    });
    const timer = setTimeout(() => {
      try {
        if (detached) process.kill(-child.pid, 'SIGKILL');
        else child.kill('SIGKILL');
      } catch { /* Process may have already exited. */ }
      child.unref();
      resolve({ status: 'error', reason: 'Timeout' });
    }, timeout);
    child.once('error', () => {
      clearTimeout(timer);
      resolve({ status: 'error', reason: 'Runner error' });
    });
    child.once('exit', code => {
      clearTimeout(timer);
      resolve(code === null ? { status: 'error', reason: 'Runner interrupted' }
        : { status: code === 0 ? 'passed' : 'failed', exitCode: code });
    });
  });
}

async function run(args) {
  const invalid = { passed: false, error: 'Expected list or run <group|basename> [--execute]' };
  if (!Array.isArray(args)) return invalid;
  const [command, target, flag] = args;
  const list = command === 'list' && args.length === 1;
  if (!list && (command !== 'run' || typeof target !== 'string' || /[\\/]/.test(target)
    || !(args.length === 2 || (args.length === 3 && flag === '--execute')))) return invalid;
  let files;
  try {
    files = discover().sort((a, b) => a.file < b.file ? -1 : a.file > b.file ? 1 : 0);
  } catch { return { passed: false, error: 'Cannot read tests' }; }
  const groups = ['unit', 'integration', 'pi', 'all'];
  if (list) return { passed: true, groups, files };
  const selected = files.filter(({ file, group }) => target === 'all' || target === group
    || target === path.basename(file));
  if (!selected.length || (!groups.includes(target) && selected.length !== 1)) return invalid;
  if (!flag) return { passed: true, dryRun: true, files: selected };

  const start = performance.now();
  const counts = { passed: 0, failed: 0, skipped: 0, error: 0 };
  const results = [];
  for (const test of selected) {
    const before = performance.now();
    const result = await execute(test, Math.floor(Math.min(30000, start + 120000 - before)));
    counts[result.status]++;
    results.push({ ...test, ...result, durationMs: Math.round(performance.now() - before) });
  }
  return { passed: counts.passed > 0 && !counts.skipped && !counts.failed && !counts.error, dryRun: false, counts, results,
    durationMs: Math.round(performance.now() - start) };
}

module.exports = { run };
