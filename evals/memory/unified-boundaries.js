'use strict';
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const g = require('../../bin/experimental/unified'),
  q = require('../../bin/memory/formation/queue'),
  decisions = require('../../bin/memory/formation/decisions'),
  { runMemory } = require('../../bin/memory/core');
for (const k of Object.keys(process.env))
  if (k.startsWith('CSL_MEMORY_') || k.startsWith('GIT_'))
    delete process.env[k];
process.env.CSL_TEMPORAL_FORMATION = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'unified-bounds-')),
  root = path.join(tmp, 'lab');
let store, db, queue;
try {
  g.init(root);
  store = g.open(root);
  db = new DatabaseSync(path.join(root, 'private/memory/memory.sqlite'));
  const p = q.project(root);
  queue = q.open(p, true);
  q.toggle(queue, true);
  const { epoch } = q.state(queue);
  const count = (t) => db.prepare(`SELECT count(*) n FROM ${t}`).get().n;
  function stage(session, target, date, replace) {
    const quote = `Valley uses ${target} from ${date}.`;
    q.baseline(queue, epoch, session, []);
    q.capture(queue, epoch, session, session, [
      { id: 'u1', type: 'message', message: { role: 'user', content: quote } },
    ]);
    const job = queue
      .prepare('SELECT * FROM jobs WHERE session=?')
      .get(session);
    const c = {
      entry: 'u1',
      quote,
      reason: 'confirmed',
      scope: 'project',
      duration: 'durable',
      event: 'decision',
      assessment: {
        verified: true,
        reusable: true,
        useful: true,
        durable: true,
      },
      candidate: {
        content: quote,
        metadata: { kind: 'decision', appliesTo: { technologies: [target] } },
      },
      facts: [
        {
          source: 'Valley',
          target,
          relation: 'DEFAULT_DATABASE',
          time: 'exact',
          validFrom: date,
          replaces: replace,
        },
      ],
    };
    const out = { reason: 'confirmed', candidates: [c] };
    const changes = decisions.proposals(p, job, JSON.parse(job.payload), out);
    q.atomic(queue, () => decisions.stage(queue, job, out, changes));
    return queue.prepare('SELECT * FROM changes WHERE id=?').get(changes[0].id);
  }
  const row = stage('first', 'Topaz', '2024-01-01T00:00:00Z', false),
    apply = () => q.atomic(queue, () => decisions.apply(queue, p, row));
  db.exec(
    "CREATE TRIGGER fail_edge BEFORE INSERT ON relationship_evidence BEGIN SELECT RAISE(ABORT,'injected'); END",
  );
  assert.throws(apply, /injected/);
  for (const t of [
    'memories',
    'entities',
    'fact_edges',
    'evidence',
    'knowledge_evidence',
    'memory_requests',
  ])
    assert.equal(count(t), 0);
  db.exec('DROP TRIGGER fail_edge');
  const receipt = apply();
  assert.deepEqual(apply(), receipt);
  assert.equal(count('entities'), 2);
  const lookup = (more = {}) =>
    store.retrieve({ query: 'Valley', includeEvidence: true, ...more });
  const first = lookup();
  assert.equal(first.fallback, 'MODEL_DISABLED');
  assert.equal(first.items.length, 1);
  const fact = first.items[0];
  assert.equal(fact.id, receipt.edges[0]);
  assert.equal(fact.evidence[0].excerpt, fact.content);
  assert.equal(
    fact.targetId,
    db.prepare('SELECT target FROM edges').get().target,
  );
  const save = (content, uri, metadata = {}) =>
    store.remember({
      content,
      sources: [{ type: 'task', uri, excerpt: fact.content }],
      basis: 'observed',
      idempotencyKey: uri + content,
      metadata,
    }).memory;
  const second = save(fact.content + ' Reconfirmed.', 'second');
  const shared = save(fact.content + ' Additional context.', 'second');
  assert.equal(count('evidence'), 2);
  const ref = {
    edgeId: fact.id,
    knowledgeId: second.id,
    revision: 1,
    evidenceId: lookup().items.find((x) => x.id === second.id).evidenceIds[0],
  };
  store.link(ref);
  store.link(ref);
  assert.equal(
    lookup().items.find((x) => x.id === fact.id).evidenceIds.length,
    2,
  );
  assert.throws(() => store.link({ ...ref, evidenceId: fact.evidenceIds[0] }));
  store.link({ ...ref, knowledgeId: shared.id });
  const later = stage('next', 'Coral', '2025-01-01T00:00:00Z', true);
  assert.equal(later.state, 'waiting');
  assert.equal(count('fact_edges'), 1);
  decisions.decide(queue, p, later.id, true, epoch);
  assert.equal(lookup().items.length, 1);
  assert.equal(lookup().items[0].target, 'coral');
  assert.equal(
    lookup({ validAt: '2024-06-01T00:00:00Z' }).items[0].target,
    'topaz',
  );
  const k = save('Valley disabled entry', 'expiry', {
    validUntil: '2023-01-01T00:00:00Z',
    verifiedAt: '2022-01-01T00:00:00Z',
  });
  assert(!lookup().items.some((x) => x.id === k.id));
  const hidden = save('Valley harness entry', 'harness', {
    appliesTo: { harnesses: ['other'] },
  });
  assert(!lookup().items.some((x) => x.id === hidden.id));
  const limited = lookup({ maxBytes: 850, maxChars: 5 });
  assert(
    Buffer.byteLength(JSON.stringify(limited)) <= 850 &&
      limited.items.every((x) => x.content.length <= 5),
  );
  assert.throws(() => lookup({ knownAt: '2025-01-01T00:00:00Z' }));
  assert.throws(() => lookup({ includeUser: true }));
  assert.throws(() => store.remember({ scope: { kind: 'user' } }));
  function remove(id) {
    const r = runMemory(
      'forget',
      {
        id,
        expectedRevision: 1,
        mode: 'purge',
        reason: 'synthetic',
        idempotencyKey: 'purge-' + id,
      },
      { workspace: root },
    );
    assert(r.ok, JSON.stringify(r));
  }
  remove(second.id);
  assert.equal(
    db.prepare("SELECT count(*) n FROM evidence WHERE uri='second'").get().n,
    1,
  );
  remove(shared.id);
  assert.equal(
    db.prepare("SELECT count(*) n FROM evidence WHERE uri='second'").get().n,
    0,
  );
  for (const { id } of db.prepare('SELECT id FROM memories').all()) remove(id);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  for (const t of [
    'entities',
    'evidence',
    'fact_edges',
    'relationship_evidence',
    'knowledge_evidence',
  ])
    assert.equal(count(t), 0);
  console.log(
    JSON.stringify({
      rollback: true,
      replay: true,
      sharedEntity: true,
      sharedEvidence: true,
      approval: true,
      history: true,
      expiry: true,
      harness: true,
      budget: true,
      invalidScopeRejected: true,
      offline: first.fallback,
      purge: true,
      foreignKeys: true,
    }),
  );
} finally {
  queue?.close();
  db?.close();
  store?.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
