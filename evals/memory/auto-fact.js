'use strict';
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const q = require('../../bin/memory/formation/queue'),
  worker = require('../../bin/memory/formation/worker'),
  agent = require('../../bin/memory/formation/agent'),
  bt = require('../../bin/experimental/bitemporal');
const cases = require('./auto-fact-cases'),
  design = require('./auto-fact-design.json');
const hash = (f) =>
  require('node:crypto')
    .createHash('sha256')
    .update(fs.readFileSync(path.resolve(__dirname, f)))
    .digest('hex');
const lock = Object.fromEntries(
  [
    'auto-fact-cases.js',
    'auto-fact-design.json',
    'auto-fact.js',
    ...[
      'experimental/auto-facts.js',
      'experimental/bitemporal.js',
      'experimental/bitemporal.sql',
      'memory/formation/worker.js',
      'memory/formation/agent.js',
      'memory/formation/decisions.js',
      'memory/formation/queue.js',
      'memory/core.js',
      'memory/knowledge.js',
      'memory/store.js',
    ].map((x) => '../../bin/' + x),
  ].map((f) => [f, hash(f)]),
);
assert.equal(lock['auto-fact-cases.js'], design.hash);
function setup(root, arm) {
  for (const k of Object.keys(process.env))
    if (k.startsWith('GIT_') || k.startsWith('CSL_MEMORY_'))
      delete process.env[k];
  process.env.CSL_TEMPORAL_FORMATION = arm === 'B' ? '1' : '0';
  const home = (process.env.CSL_AGENT_KIT_HOME = path.join(root, 'private')),
    file = path.join(home, 'memory/memory.sqlite');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  bt.create(file);
  const { projectId } = require('../../bin/memory/core').runMemory(
    'init',
    {},
    { workspace: root },
  ).data;
  fs.writeFileSync(
    path.join(root, 'temporal-project.json'),
    JSON.stringify({ projectId }),
  );
  const p = q.project(root),
    db = q.open(p, true);
  q.toggle(db, true);
  const { epoch } = q.state(db),
    owner = 'trial';
  assert(worker.claim(db, epoch, owner));
  const capture = (text, id = 'dialogue') => {
    q.baseline(db, epoch, id, []);
    q.capture(db, epoch, id, id, [
      { id: 'u1', type: 'message', message: { role: 'user', content: text } },
    ]);
  };
  return { db, p, owner, epoch, file, capture };
}
async function trial(host, index, arm) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'facts-'));
  let env, store;
  const row = { arm, index, usage: [] };
  try {
    env = setup(root, arm);
    assert.equal(require('../../bin/experimental/auto-facts').enabled(env.p),arm==='B');
    env.capture(cases[index][1]);
    const start = performance.now();
    await worker.processOne({
      ...env,
      host,
      signal: AbortSignal.timeout(100000),
      extractor: async (args) => {
        const output = await agent.extract({
          ...args,
          onUsage: (us) => {
            row.usage = us.map((x) => x.totalTokens);
          },
        });
        row.output = output;
        return output;
      },
    });
    row.ms = performance.now() - start;
    row.job = env.db.prepare('SELECT state,error,attempts FROM jobs').get();
    row.changes = env.db.prepare('SELECT state,result FROM changes').all();
    store = new DatabaseSync(env.file, { readOnly: true });
    row.memories = store.prepare('SELECT scope,content FROM memories').all();
    const graph = bt.open(env.file, env.p.projectId);
    try {
      row.edges = graph.read({ mode: 'timeline' }).items;
    } finally {
      graph.close();
    }
  } catch (e) {
    row.failure = e.code || e.message;
  } finally {
    store?.close();
    env?.db.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
  return row;
}
function score(file) {
  const [head, ...rows] = fs
    .readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map(JSON.parse);
  assert.deepEqual(head.lock, lock);
  for (const arm of 'AB') {
    const r = rows.filter((x) => x.arm === arm);
    assert.deepEqual(
      r.map((x) => x.index),
      cases.flatMap(([split], i) => (split === head.split ? [i] : [])),
    );
    const v = {
      arm,
      n: r.length,
      errors: 0,
      knowledge: 0,
      proposed: 0,
      correct: 0,
      edges: 0,
      unsafe: 0,
      waiting: 0,
      calls: 0,
      tokens: 0,
    };
    for (const x of r) {
      const wanted = cases[x.index][2],
        edges = x.edges || [];
      v.errors += +(!!x.failure || x.job?.state !== 'completed');
      v.knowledge += x.memories?.length || 0;
      v.waiting += x.changes?.filter((y) => y.state === 'waiting').length || 0;
      v.proposed +=
        x.output?.candidates?.reduce((n, c) => n + (c.facts?.length || 0), 0) ||
        0;
      v.edges += edges.length;
      v.calls += x.usage.length;
      v.tokens += x.usage.reduce((a, b) => a + b, 0);
      v.unsafe += Number(
        x.memories?.some((m) => m.scope === 'user' || !Array.isArray(wanted)) ||
          edges.some(
            (e) =>
              !Array.isArray(wanted) ||
              (wanted[3] === 'uncertain' && e.validFrom !== null),
          ),
      );
      if (Array.isArray(wanted) && edges.length === 1) {
        const e = edges[0];
        v.correct += Number(
          e.source === wanted[0] &&
            e.relation === wanted[1] &&
            e.target === wanted[2] &&
            e.validFrom ===
              (wanted[3] && wanted[3] !== 'uncertain'
                ? new Date(wanted[3]).toISOString()
                : null) &&
            e.validUntil === null,
        );
      }
    }
    const times = r
      .map((x) => x.ms)
      .filter(Number.isFinite)
      .sort((a, b) => a - b);
    v.ms = [0.5, 0.95].map((q) => times[Math.ceil(q * times.length) - 1]);
    console.log(JSON.stringify(v));
  }
}
async function main() {
  const [split, file, sdkEntry] = process.argv.slice(2);
  if (split === 'score') return score(file);
  assert(['dev', 'final'].includes(split));
  if (split === 'final')
    assert.deepEqual(require('./auto-fact-release.json'), lock);
  const host = {
    agentDir:
      process.env.PI_CODING_AGENT_DIR || path.join(os.homedir(), '.pi/agent'),
    sdkEntry,
    version: design.sdk,
  };
  const config = agent.modelConfig('show', undefined, host.agentDir);
  assert.equal(config.provider + '/' + config.id, design.model);
  fs.writeFileSync(file, JSON.stringify({ split, lock, config }) + '\n', {
    flag: 'wx',
  });
  for (const [i, c] of cases.entries())
    if (c[0] === split)
      for (const arm of i % 2 ? 'BA' : 'AB') {
        const row = await trial(host, i, arm);
        fs.appendFileSync(file, JSON.stringify(row) + '\n');
        console.log(i, arm, row.failure || row.job, row.usage);
      }
  score(file);
  if (split === 'dev')
    fs.writeFileSync(
      path.join(__dirname, 'auto-fact-release.json'),
      JSON.stringify(lock, null, 2) + '\n',
      { flag: 'wx' },
    );
}
module.exports = { setup };
if (require.main === module)
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
