'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { setup } = require('./auto-fact'),
  q = require('../../bin/memory/formation/queue'),
  d = require('../../bin/memory/formation/decisions');
const graph = require('../../bin/experimental/bitemporal');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fact-bounds-'));
let env, db, g;
try {
  env = setup(root, 'B');
  db = new DatabaseSync(env.file);
  g = graph.open(env.file, env.p.projectId);
  const one = () => db.prepare('SELECT count(*) n FROM memories').get().n;
  function plan(id, target, validFrom, extra = {}) {
    const quote = `Station has default database ${target} from ${validFrom}.`;
    env.capture(quote, id);
    const job = env.db.prepare('SELECT * FROM jobs WHERE session=?').get(id);
    const candidate = {
      entry: 'u1',
      quote,
      scope: 'project',
      event: 'decision',
      duration: 'durable',
      assessment: {
        durable: true,
        verified: true,
        reusable: true,
        useful: true,
        costlyToRecover: true,
      },
      reason: 'confirmed project storage',
      candidate: { content: quote, metadata: { kind: 'decision' } },
      facts: [
        {
          source: 'Station',
          target,
          relation: 'DEFAULT_DATABASE',
          validFrom,
          time: 'exact',
          ...extra,
        },
      ],
    };
    const output = { reason: 'decision', candidates: [candidate] };
    const changes = d.proposals(env.p, job, JSON.parse(job.payload), output);
    q.atomic(env.db, () => d.stage(env.db, job, output, changes));
    return get(changes[0].id);
  }
  const get = (id) =>
    env.db.prepare('SELECT * FROM changes WHERE id=?').get(id);
  const apply = (row) => q.atomic(env.db, () => d.apply(env.db, env.p, row));
  const start = '2025-01-01T00:00:00Z',
    later = '2025-08-01T00:00:00Z';
  const initial = plan('first', 'Pine', start);
  assert.equal(initial.state, 'ready');
  db.exec(
    "CREATE TRIGGER inject BEFORE INSERT ON fact_edges BEGIN SELECT RAISE(ABORT,'injected'); END",
  );
  assert.throws(() => apply(initial), /injected/);
  assert.equal(one(), 0);
  for (const t of [
    'memory_revisions',
    'memory_requests',
    'fact_edges',
    'fact_nodes',
    'fact_requests',
  ])
    assert.equal(db.prepare('SELECT count(*) n FROM ' + t).get().n, 0);
  db.exec('DROP TRIGGER inject');
  const receipt = apply(initial);
  assert.deepEqual(apply(initial), receipt);
  assert.equal(one(), 1);
  assert.throws(
    () => plan('forge', 'Palm', later, { target: 'Fabricated' }),
    /endpoints/,
  );
  assert.throws(
    () => plan('date', 'Palm', later, { validFrom: start }),
    /time evidence/,
  );
  assert.throws(() => plan('overlap', 'Palm', later), /replacement/);
  const reject = plan('reject', 'Palm', later, { replaces: true });
  assert.equal(reject.state, 'waiting');
  assert.throws(() => apply(reject));
  d.decide(env.db, env.p, reject.id, false, env.epoch);
  assert.equal(one(), 1);
  const accepted = plan('accept', 'Palm', later, { replaces: true });
  const stale = plan('stale', 'Willow', later, { replaces: true });
  assert.equal(g.read({ source: 'Station' }).items[0].target, 'Pine');
  const result = d.decide(env.db, env.p, accepted.id, true, env.epoch);
  assert.equal(result.state, 'applied');
  assert.equal(g.read({ source: 'Station' }).items[0].target, 'Palm');
  assert.equal(
    g.read({ source: 'Station', mode: 'historical', validAt: start }).items[0]
      .target,
    'Pine',
  );
  assert.throws(
    () => d.decide(env.db, env.p, stale.id, true, env.epoch),
    /Stale/,
  );
  assert.equal(one(), 2);
  assert.equal(g.read({ source: 'Station', mode: 'timeline' }).items.length, 3);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  console.log(
    JSON.stringify({
      rollback: true,
      replay: true,
      forgedEntityRejected: true,
      forgedDateRejected: true,
      implicitConflictRejected: true,
      rejectedUnchanged: true,
      approved: true,
      staleRolledBack: true,
      knowledge: one(),
      versions: 3,
    }),
  );
} finally {
  db?.close();
  env?.db.close();
  g?.close();
  fs.rmSync(root, { force: true, recursive: true });
}
