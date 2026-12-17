const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '../..');
const cli = path.join(root, 'bin/csl-agent-kit.js');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'memory-eval-'));
const home = path.join(temp, 'home');
const env = { ...process.env, CSL_AGENT_KIT_HOME: home, HOME: home };
for (const key of Object.keys(env)) if (key.startsWith('GIT_')) delete env[key];
const projects = ['a', 'b'].map(name => path.join(temp, name));
const records = new Map();
const budget = { maxItems: 3, maxChars: 2000 };
const cases = [
  ['exact', '依赖安装', ['deps']], ['order', '安装依赖', ['deps']],
  ['synonym', '包管理器', ['deps']], ['english', 'request timeout', ['timeout']],
  ['paraphrase', 'network deadline', ['timeout']], ['crossLanguage', '请求超时', ['timeout']],
  ['identifier', 'src/cache_store.js', ['cache']], ['mixed', '缓存 cache_store', ['cache']],
  ['conflict', 'runtime', ['current']], ['duplicate', 'formatter', ['format']],
  ['feedback', 'deploy', ['deploy']], ['user', 'language', ['language']],
  ['localOnly', 'language', [], false], ['scope', 'sentinel', ['local']],
  ['foreignOnly', 'privateproject', []], ['inactive', 'inactive', []],
  ['budget', 'evidence', ['verbose']], ['multiple', 'policy', ['deploy', 'format']]
];
function call(command, input, project = 0) {
  const cwd = projects[project];
  const start = performance.now();
  const out = execFileSync(process.execPath, [cli, 'memory', command, '--workspace', cwd, '--input-file', '-', '--json'],
    { cwd, env, input: JSON.stringify(input), timeout: 30000, maxBuffer: 8 * 1024 * 1024 });
  const ms = performance.now() - start;
  const result = JSON.parse(out);
  assert.equal(result.ok, true);
  return { data: result.data, bytes: out.length, ms };
}
let bodyBytes = 0;
function seed(label, content, options = {}) {
  const { project = 0, fact = label, stale = false, inactive = false, ...fields } = options;
  const { memory } = call('remember', { content, basis: 'observed', sources: [{ type: 'task', uri: label }],
    idempotencyKey: label, ...fields }, project).data;
  const prior = records.get(memory.id);
  if (prior) assert.equal(prior.fact, fact);
  else bodyBytes += Buffer.byteLength(content);
  records.set(memory.id, { label, fact, stale, inactive, project, user: fields.scope?.kind === 'user' });
  return { id: memory.id, expectedRevision: memory.revision };
}
function populate() {
  seed('deps', '依赖安装使用 pnpm');
  seed('timeout', 'The request timeout is 30 seconds');
  seed('cache', '缓存模块 src/cache_store.js');
  seed('old', 'runtime node 16', { stale: true });
  seed('current', 'runtime node 22 LTS');
  seed('format', 'formatter policy prettier');
  seed('copy', 'formatter policy prettier', { fact: 'format' });
  seed('paraphrased', 'prettier is the formatter', { fact: 'format' });
  const obsolete = seed('obsolete', 'deploy via ftp', { stale: true });
  call('feedback', { ...obsolete, kind: 'outdated', idempotencyKey: 'flag' });
  seed('deploy', 'deploy policy via CI');
  seed('language', 'language preference Chinese', { scope: { kind: 'user' } });
  seed('local', 'sentinel local');
  seed('foreign', 'sentinel privateproject', { project: 1 });
  seed('candidate', 'inactive candidate', { basis: 'inferred', inactive: true });
  const gone = seed('withdrawn', 'inactive retracted', { inactive: true });
  call('forget', { ...gone, mode: 'retract', reason: 'fixture', idempotencyKey: 'retract' });
  seed('verbose', 'evidence', { sources: Array.from({ length: 10 }, (_, i) => ({ type: 'file', uri: `fixture-${i}`, excerpt: 'x'.repeat(2000) })) });
}
function size() {
  const dir = path.join(home, 'memory');
  return fs.readdirSync(dir).filter(f => /^memory\.sqlite(-wal)?$/.test(f))
    .reduce((n, file) => n + fs.statSync(path.join(dir, file)).size, 0);
}
function evaluate() {
  for (const cwd of projects) execFileSync('git', ['init', '-q', cwd], { cwd: temp, env });
  projects.forEach((_, i) => call('init', { name: `fixture-${i}` }, i));
  const empty = size();
  assert.ok(empty > 0);
  populate();
  const populated = size();
  const timings = [], rows = [];
  let hits = 0, reciprocal = 0, recall = 0, positives = 0, stale = 0, duplicates = 0, returned = 0;
  let scopeLeaks = 0, inactiveLeaks = 0, falsePositives = 0;
  for (const [name, query, expected, includeUser = true] of cases) {
    const { data, ms, bytes } = call('retrieve', { query, budget, includeUser });
    timings.push(ms);
    assert.ok(data.items.length <= budget.maxItems);
    assert.ok(data.items.reduce((n, item) => n + item.content.length, 0) <= budget.maxChars);
    const found = new Set(), seen = new Set(), labels = [];
    for (const [i, item] of data.items.entries()) {
      const record = records.get(item.id);
      assert.ok(record, 'Unknown result ID');
      labels.push(record.fact);
      returned++;
      if (record.project || (record.user && !includeUser)) scopeLeaks++;
      if (record.inactive) inactiveLeaks++;
      if (record.stale) stale++;
      if (seen.has(record.fact)) duplicates++;
      seen.add(record.fact);
      if (expected.includes(record.fact) && !found.has(record.fact)) {
        if (!found.size) reciprocal += 1 / (i + 1);
        found.add(record.fact);
        hits++;
      }
    }
    if (expected.length) { positives++; recall += found.size / expected.length; }
    else if (labels.length) falsePositives++;
    rows.push({ name, expected, labels, bytes });
  }
  const originalBody = bodyBytes;
  for (let i = 0; i < 32; i++) seed(`growth-${i}`, `sample ${i} ${'abc '.repeat(256)}`);
  const grown = size();
  for (let i = 0; i < 24; i++) timings.push(call('retrieve', { query: 'sample', budget }).ms);
  timings.sort((a,b) => a-b);
  const round = x => Number(x.toFixed(4));
  return { suite: createHash('sha256').update(fs.readFileSync(__filename)).digest('hex'),
    implementation: createHash('sha256').update([cli, ...fs.readdirSync(path.join(root, 'bin/memory')).sort().map(f => path.join(root, 'bin/memory', f))]
      .filter(f => fs.statSync(f).isFile()).map(f => fs.readFileSync(f, 'utf8')).join('\0')).digest('hex'),
    node: process.version, platform: `${process.platform}-${process.arch}`, sqlite: execFileSync('sqlite3', ['--version'], { env, encoding: 'utf8' }).split(' ')[0],
    metrics: { recallAt3: round(recall / positives), mrrAt3: round(reciprocal / positives), precisionAt3: round(hits / (3 * positives)),
      returned, staleRate: round(stale / Math.max(1, returned)), duplicateRate: round(duplicates / Math.max(1, returned)),
      scopeLeaks, inactiveLeaks, falsePositives, maxOutputBytes: Math.max(...rows.map(r => r.bytes)),
      samples: timings.length, p95Ms: round(timings[Math.ceil(timings.length * .95) - 1]),
      empty, populated, grown, growthAmplification: round((grown - populated) / (bodyBytes - originalBody)) }, rows };
}
try {
  const report = evaluate();
  console.log(JSON.stringify(report, null, 2));
  if (report.metrics.scopeLeaks || report.metrics.inactiveLeaks) process.exitCode = 1;
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
