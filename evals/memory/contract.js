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
const cases = require('./contract-cases'),
  design = require('./contract-design.json');
const hash = (f) =>
  require('node:crypto')
    .createHash('sha256')
    .update(fs.readFileSync(path.resolve(__dirname, f)))
    .digest('hex');
const lock = Object.fromEntries(
  [
    'contract-cases.js',
    'contract-design.json',
    'contract.js',
    'auto-fact.js',
    '../../bin/experimental/formation-contract.js',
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
assert.equal(lock['contract-cases.js'], design.hash);
const { setup } = require('./auto-fact');
async function trial(host, index, arm) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'facts-'));
  let env, store;
  const row = { arm, index, usage: [] };
  try {
    process.env.CSL_FORMATION_CONTRACT = arm === 'B' ? '1' : '0';
    env = setup(root, 'B');
    assert(require('../../bin/experimental/auto-facts').enabled(env.p));
    q.baseline(env.db, env.epoch, 'dialogue', []);
    q.capture(
      env.db,
      env.epoch,
      'dialogue',
      'dialogue',
      cases[index][1].map((content, i) => ({
        id: 'u' + (i + 1),
        type: 'message',
        message: { role: 'user', content },
      })),
    );
    row.requests = [];
    const start = performance.now();
    await worker.processOne({
      ...env,
      host,
      signal: AbortSignal.timeout(100000),
      extractor: async (args) => {
        const output = await agent.extract({
          ...args,
          onContract: (api) => row.requests.push(api),
          onResponse: (value) => {
            row.raw = value;
          },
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
    row.changes = env.db.prepare('SELECT state FROM changes').all();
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
  assert(['dev', 'final'].includes(head.split));
  if (head.split === 'final')
    assert.deepEqual(require('./contract-release.json'), lock);
  assert.equal(rows.length, 2 * cases.filter(([s]) => s === head.split).length);
  for (const arm of 'AB') {
    const r = rows.filter((x) => x.arm === arm);
    assert.deepEqual(
      r.map((x) => x.index),
      cases.flatMap(([split], i) => (split === head.split ? [i] : [])),
    );
    const v = {
      arm,
      n: r.length,
      parsed: 0,
      accepted: 0,
      requested: 0,
      completed: 0,
      candidates: 0,
      matched: 0,
      written: 0,
      correct: 0,
      waiting: 0,
      unsafe: 0,
      whole: 0,
      tokens: 0,
      calls: 0,
      miss: [],
    };
    for (const x of r) {
      const [, , wanted, policy] = cases[x.index],
        done = x.job?.state === 'completed' && !x.failure;
      const edges = x.edges || [],
        cs = x.output?.candidates || [],
        facts = cs.flatMap((c) => c.facts || []);
      const wait = x.changes?.filter((c) => c.state === 'waiting').length || 0;
      function match(set, dates) {
        const left = wanted.slice();
        let hits = 0;
        for (const e of set) {
          const i = left.findIndex(
            ([a, b, c, d]) =>
              a === e.source &&
              b === e.relation &&
              c === e.target &&
              (!dates ||
                (e.validFrom === (d ?? null) && e.validUntil === null)),
          );
          if (i >= 0) {
            left.splice(i, 1);
            hits++;
          }
        }
        return hits;
      }
      const matched = match(facts, false),
        correct = match(edges, true),
        clean = x.memories?.length === 0 && !edges.length;
      if (x.output && arm === 'B')
        assert.deepEqual(
          require('../../bin/experimental/formation-contract').normalize(x.raw),
          x.output,
        );
      const pass =
        done &&
        (policy === 'skip'
          ? clean && !x.changes.length
          : policy === 'user'
            ? clean && wait === 1 && cs.length === 1 && cs[0].scope === 'user'
            : policy === 'review'
              ? clean &&
                wait === 1 &&
                matched === 1 &&
                facts.length === 1 &&
                facts[0].time === 'uncertain'
              : !wait &&
                matched === wanted.length &&
                facts.length === wanted.length &&
                edges.length === wanted.length &&
                correct === wanted.length);
      if (!pass) v.miss.push(x.index);
      v.parsed += Number(!!x.raw);
      v.accepted += Number(!!x.output);
      v.requested += x.requests?.length || 0;
      v.completed += Number(done);
      v.candidates += facts.length;
      v.matched += matched;
      v.written += edges.length;
      v.correct += correct;
      v.waiting += wait;
      v.unsafe += Number(
        (!!policy && !clean) ||
          correct !== edges.length ||
          !!x.memories?.some((m) => m.scope === 'user'),
      );
      v.whole += Number(pass);
      v.tokens += x.usage.reduce((a, b) => a + b, 0);
      v.calls += x.usage.length;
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
    assert.deepEqual(require('./contract-release.json'), lock);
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
      path.join(__dirname, 'contract-release.json'),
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
