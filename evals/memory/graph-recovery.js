'use strict';
const { project, isolated } = require('./graph-runner');
const assert = require('node:assert/strict');
const schema = require('../../bin/memory/formation/graph-contract');
const fs = require('node:fs');
const data = fs
  .readFileSync(
    require('node:path').join(__dirname, 'graph-e2e-results.jsonl'),
    'utf8',
  )
  .trim()
  .split('\n')
  .slice(1)
  .map(JSON.parse)
  .find((x) => x.lang === 'en' && x.arm === '1');
const design = require('./graph-e2e-design.json').cases[1];
data.raw = require('./graph-legacy-input')(data.raw);
isolated(async (dir) => {
  assert(process.env.CSL_MEMORY_SOCKET);
  delete process.env.CSL_MEMORY_GRAPH;
  await project(dir + '/graph', async ({ learn, sql, core, approve }) => {
    const first = await learn(design.batch, {}, async () =>
      schema.normalize(data.raw),
    );
    const held = first.changes.find((x) => x.state === 'waiting');
    assert(held);
    approve(held.id, false);
    assert.throws(() => approve(held.id), { code: 'NOT_PENDING' });
    assert.equal(
      sql.prepare("SELECT count(*) n FROM memories WHERE scope='user'").get().n,
      0,
    );
    const index = core('reindex');
    assert.equal(index.factVectors, 2);
    const read = (opts = {}) =>
      core('retrieve', { query: 'Kite24', includeUser: false, ...opts });
    const sample = schema
      .normalize(data.raw)
      .candidates.find((c) => c.facts[0]?.customPredicate);
    const submit = async (item) =>
      learn([item.quote], {}, async () => ({
        reason: 'fixture',
        candidates: [{ ...item, entry: 'u0', supporting: [] }],
      }));
    const make = (n) => {
      const fact = `Kite24 inspects Sample${n}.`;
      return {
        ...sample,
        quote: fact,
        candidate: {
          content: fact,
          metadata: { kind: 'decision', summary: 'audit' },
        },
        facts: [
          {
            source: 'Kite24',
            target: 'Sample' + n,
            predicate: 'ASSOCIATED_WITH',
            customPredicate: 'INSPECTS',
            fact,
            time: 'unknown',
            qualifiers: { optional: false },
          },
        ],
      };
    };
    const added = await submit(make(1));
    assert.equal(added.job.state, 'completed');
    const vectors = () =>
      sql.prepare('SELECT count(*) n FROM memory_fact_vectors').get().n;
    assert.equal(vectors(), 3);
    assert.equal(read().fallback, undefined);
    const socket = process.env.CSL_MEMORY_SOCKET;
    delete process.env.CSL_MEMORY_SOCKET;
    const delayed = await submit(make(2));
    assert.equal(delayed.job.state, 'completed');
    assert.equal(vectors(), 3);
    assert.equal(read().fallback, 'MODEL_DISABLED');
    process.env.CSL_MEMORY_SOCKET = socket;
    assert(read().fallback);
    core('sync');
    assert.equal(vectors(), 4);
    assert.equal(read().fallback, undefined);
    const results = read({ qualifiers: { optional: false } }).items;
    assert.equal(results.length, 2);
    assert.equal(read({ qualifiers: { optional: true } }).items.length, 0);
    const { id, revision } = added.changes[0].result;
    const previous = core('get', { id }).memory;
    const updated = core('revise', {
      id,
      expectedRevision: revision,
      content: previous.content + ' Verified separately.',
      basis: previous.basis,
      sources: previous.sources,
      metadata: { kind: 'decision', summary: 'updated' },
      idempotencyKey: 'revise-graph',
    });
    assert.equal(updated.memory.revision, 2);
    assert(
      read().items.some(
        (x) => x.target === 'Sample1' && x.knowledgeRefs[0].revision === 2,
      ),
    );
    core('feedback', {
      id,
      expectedRevision: 2,
      kind: 'incorrect',
      idempotencyKey: 'negative',
    });
    assert(!read().items.some((x) => x.content.includes('Sample1')));
    const local = require('../../bin/memory/providers/local'),
      infer = local.infer,
      Clock = Date;
    const cutoff = '2091-01-01T00:00:00.000Z';
    function duringInference(opts) {
      let ticks = 0;
      local.infer = (...args) => {
        const result = infer(...args);
        ++ticks;
        global.Date = class extends Clock {
          constructor(...args) {
            super(...(args.length ? args : [Clock.parse(cutoff)]));
          }
          static now() {
            return Clock.parse(cutoff);
          }
        };
        return result;
      };
      try {
        return read(opts);
      } finally {
        global.Date = Clock;
        local.infer = infer;
        assert.equal(ticks, 1);
      }
    }
    const timed = make(4);
    const validFrom = '2020-01-01T00:00:00Z';
    timed.quote =
      timed.candidate.content =
      timed.facts[0].fact =
        `Kite24 inspects Sample4 from ${validFrom} until ${cutoff}.`;
    Object.assign(timed.facts[0], {
      time: 'explicit',
      validFrom,
      validUntil: cutoff,
    });
    assert.equal((await submit(timed)).changes[0].state, 'applied');
    assert.throws(() => duringInference({}), { code: 'STORE_BUSY' });
    assert(
      duringInference({ validAt: '2090-01-01T00:00:00Z' }).items.some(
        (x) => x.target === 'Sample4',
      ),
    );
    const expires = make(5);
    expires.candidate.metadata.validUntil = cutoff;
    assert.equal((await submit(expires)).changes[0].state, 'applied');
    assert.throws(() => duringInference({ validAt: '2090-01-01T00:00:00Z' }), {
      code: 'STORE_BUSY',
    });
    const unsupported = make(3);
    unsupported.facts[0].source = 'Imagined';
    const bad = await submit(unsupported);
    assert.equal(bad.job.error, 'EVIDENCE_MISMATCH');
    assert.equal(vectors(), 6);
    assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(), []);
    const missing = structuredClone(data.raw);
    delete missing.candidates.find((x) => x.facts.length).facts[0]
      .customPredicate;
    assert.throws(() => schema.normalize(missing), {
      code: 'INVALID_RESPONSE',
    });
    console.log(
      JSON.stringify({
        expiryDuringInference: true,
        defaultGraph: true,
        rejected: true,
        incremental: true,
        offlineRepair: true,
        revision: true,
        feedback: true,
        invalidEndpoint: true,
        strictContract: true,
      }),
    );
  });
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
