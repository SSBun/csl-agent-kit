#!/usr/bin/env node
import { accessSync, constants, existsSync, openSync, closeSync, readSync, readdirSync, statSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const usage = `Usage: pi-recover <duration> [--dry-run]
Examples: pi-recover 6h --dry-run | pi-recover 2d | pi-recover 3 hours
Resume Pi sessions last written within the interval in this exact directory.
Run inside Rex. Close existing Pi sessions first to avoid concurrent writers.`;
const cwd = process.cwd();
const env = process.env;
function executable(name, fallback) {
  for (const path of [...env.PATH.split(':').filter(Boolean).map(dir => resolve(dir, name)), fallback]) {
    try { accessSync(path, constants.X_OK); if (statSync(path).isFile()) return path; } catch {}
  }
  throw Error(`${name} executable not found`);
}
function expand(path) {
  return resolve(path.replace(/^~(?=\/|$)/, () => homedir()));
}
function sessionDir() {
  const agent = expand(env.PI_CODING_AGENT_DIR || '~/.pi/agent');
  if (env.PI_CODING_AGENT_SESSION_DIR) return expand(env.PI_CODING_AGENT_SESSION_DIR);
  const settings = join(agent, 'settings.json');
  const custom = existsSync(settings) && JSON.parse(readFileSync(settings, 'utf8')).sessionDir;
  if (custom) return expand(custom);
  return join(agent, 'sessions', `--${cwd.slice(1).replace(/[/\\:]/g, '-')}--`);
}
function header(file) {
  const fd = openSync(file, 'r');
  try {
    const buffer = Buffer.alloc(65536);
    const bytes = readSync(fd, buffer);
    return JSON.parse(buffer.toString('utf8', 0, bytes).split('\n', 1)[0]);
  } finally { closeSync(fd); }
}
function main(args) {
  if (args.includes('--help') || args.includes('-h')) return console.log(usage);
  const preview = args.includes('--dry-run');
  const duration = args.filter(a => a !== '--dry-run').join(' ');
  const match = /^(\d+(?:\.\d+)?)\s*(h|hours?|d|days?)$/i.exec(duration);
  if (!match) throw Error(usage);
  const ms = Number(match[1]) * 3600000 * (/^d/i.test(match[2]) ? 24 : 1);
  if (!Number.isFinite(ms) || ms <= 0) throw Error(usage);
  const cutoff = Date.now() - ms;
  const dir = sessionDir();
  const sessions = [];
  for (const entry of existsSync(dir) ? readdirSync(dir, {withFileTypes:true}) : []) {
    if (!entry.isFile() || !entry.name.endsWith('.jsonl')) continue;
    const file = join(dir, entry.name);
    try {
      const time = statSync(file).mtimeMs;
      if (time < cutoff) continue;
      const {type, cwd: origin, id} = header(file);
      if (type === 'session' && origin === cwd && typeof id === 'string' && /^[\w-]+$/.test(id)) {
        sessions.push({file, time, id});
      }
    } catch (error) {
      console.error(`Skipping ${entry.name} (${error.code || 'invalid session header'})`);
      process.exitCode = 1;
    }
  }
  sessions.sort((a,b) => b.time - a.time);
  console.log(`${sessions.length} matching session(s) in ${cwd}`);
  for (const {time,id} of sessions) console.log(new Date(time).toLocaleString(), id);
  if (preview || !sessions.length) return;
  if (!env.REX_BLOCK) throw Error('Run inside a Rex terminal or use --dry-run.');
  const rex = executable('rex', '/Applications/Rex.app/Contents/Helpers/Rex Server.rex/Contents/MacOS/rex');
  const pi = executable('pi', join(homedir(), '.pi/agent/bin/pi'));
  function run(...argv) {
    const result = spawnSync(rex, ['window', ...argv, '-s', env.REX_BLOCK, '--json'], {encoding:'utf8'});
    if (result.status !== 0) throw result.error || Error(result.stderr.trim() || 'Rex failed');
    return JSON.parse(result.stdout);
  }
  const {windows, session_id} = run('ls');
  const labels = new Set(windows.map(w => w.label));
  let opened = 0;
  for (const {file,id} of sessions) {
    const label = `Pi-${id.slice(-12)}`;
    if (labels.has(label)) { console.log(`Already open: ${label}`); continue; }
    const result = spawnSync(rex, ['window','new','-s',session_id,'--cwd',cwd,'--focus=false',
      '--shell','none','--env','PATH', ...['PI_CODING_AGENT_DIR','PI_CODING_AGENT_SESSION_DIR']
        .filter(key => env[key]).flatMap(key => ['--env',key]), label,'--',pi,'--session',file],
      {stdio:['ignore','ignore','inherit']});
    if (result.status !== 0) throw result.error || Error(`Failed to open ${label} after ${opened} tab(s)`);
    labels.add(label);
    opened++;
  }
  console.log(`Opened ${opened} Rex tab(s).`);
}
try { main(process.argv.slice(2)); }
catch (error) { console.error(error.message); process.exitCode = 1; }
