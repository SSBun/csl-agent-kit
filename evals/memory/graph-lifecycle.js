'use strict';
const { project, isolated } = require('./graph-runner');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const start = '2020-01-01T00:00:00Z',
  switchAt = '2022-01-01T00:00:00Z',
  end = '2023-01-01T00:00:00Z';
const q = { targetRole: 'database', default: true, environment: 'production' };
function sample(fact, target, extra = {}) {
  return {
    duration: 'durable',
    entry: 'u0',
    scope: 'project',
    quote: fact,
    reason: 'durable',
    event: 'decision',
    assessment: { reusable: true, durable: true, useful: true, verified: true },
    candidate: {
      content: fact,
      metadata: { kind: 'decision', summary: 'project decision' },
    },
    facts: [
      {
        source: 'Aster',
        target,
        predicate: 'USES',
        customPredicate: null,
        qualifiers: q,
        fact,
        time: 'explicit',
        validFrom: start,
        ...extra,
      },
    ],
  };
}
isolated(async (dir) => {
  process.env.CSL_MEMORY_GRAPH = '1';
  delete process.env.CSL_MEMORY_SOCKET;
  fs.mkdirSync(dir + '/config');
  fs.writeFileSync(
    dir + '/config/settings.json',
    JSON.stringify({ defaultProvider: 'fixture', defaultModel: 'fixture' }),
  );
  await project(dir + '/p', async ({ core, sql, learn, approve, db }) => {
    const query = (opts = {}) =>
      core('retrieve', {
        query: 'Aster',
        includeUser: false,
        includeSources: true,
        ...opts,
      }).items;
    const submit = async (c) =>
      learn([c.quote], { agentDir: dir + '/config' }, async () => ({
        reason: 'fixture',
        candidates: [c],
      }));
    const first = await submit(
      sample(
        `Aster uses Hazel as default production database from ${start}.`,
        'Hazel',
      ),
    );
    assert.equal(first.job.state, 'completed', JSON.stringify(first));
    const original = query()[0];
    assert.equal(original.target, 'Hazel');
    assert.equal(core('get', { id: original.id }).memory.target, 'Hazel');
    assert.equal(original.sources[0].excerpt, undefined);
    assert.equal(query({ validAt: '2019-01-01T00:00:00Z' }).length, 0);
    assert.equal(query({ qualifiers: { default: false } }).length, 0);
    const verbatim = sample(
      `Aster uses Hazel as default production database from ${start}.`,
      'Hazel',
    );
    const reinforced = await submit(verbatim);
    assert.equal(reinforced.changes[0].state, 'applied');
    const then = query({
      validAt: start,
      knownAt: new Date(original.recordedAt).toISOString(),
    })[0];
    assert.equal(then.sourceCount, 1);
    assert.equal(then.knowledgeRefs[0].revision, 1);
    assert.equal(query()[0].sourceCount, 2);
    assert.equal(query()[0].knowledgeRefs[0].revision, 2);
    const other = await submit(
      sample(`Aster uses Hazel for staging from ${start}.`, 'Hazel', {
        qualifiers: {
          targetRole: 'database',
          default: true,
          environment: 'staging',
        },
      }),
    );
    assert.equal(other.job.state, 'completed');
    assert.equal(query().length, 2);
    const change = sample(
      `Aster replaces Hazel with Birch as default production database from ${switchAt} until ${end}.`,
      'Birch',
      { validFrom: switchAt, validUntil: end, replace: original.edgeId },
    );
    const pending = await submit(change);
    assert.equal(pending.changes[0]?.state, 'waiting', JSON.stringify(pending));
    const target = (validAt, knownAt) =>
      query({
        validAt,
        knownAt,
        qualifiers: { environment: 'production' },
      }).map((x) => x.target);
    assert.deepEqual(target(switchAt), ['Hazel']);
    approve(pending.changes[0].id);
    assert.throws(() => core('get', { id: original.id }), {
      code: 'NOT_FOUND',
    });
    assert.deepEqual(target(switchAt), ['Birch']);
    assert.deepEqual(target(end), ['Hazel']);
    assert.deepEqual(
      target(switchAt, new Date(original.recordedAt).toISOString()),
      ['Hazel'],
    );
    assert.deepEqual(
      query().map((x) => x.target),
      ['Hazel', 'Hazel'],
    );
    const alias = 'Aster is now called Borealis.';
    const named = core('remember', {
      content: alias,
      basis: 'user-stated',
      sources: [{ type: 'task', uri: 'synthetic', excerpt: alias }],
      idempotencyKey: 'label',
    }).memory;
    const evidenceId = core('retrieve', {
      query: 'Borealis',
      includeUser: false,
      includeSources: true,
    }).items.find((x) => x.id === named.id).evidenceIds[0];
    const label = {
      action: 'rename',
      name: 'Borealis',
      entityId: original.sourceId,
      knowledgeId: named.id,
      revision: 1,
      evidenceId,
    };
    core('entity', { ...label, dryRun: true });
    assert.equal(query({ predicate: 'USES' })[0].source, 'Aster');
    core('entity', { ...label, dryRun: false });
    assert.equal(query({ predicate: 'USES' })[0].source, 'Borealis');
    assert.throws(
      () => core('entity', { ...label, name: 'Unverified', dryRun: false }),
      { code: 'EVIDENCE_MISMATCH' },
    );
    core('forget', {
      id: named.id,
      mode: 'purge',
      expectedRevision: 1,
      reason: 'remove alias',
      idempotencyKey: 'alias-delete',
    });
    assert.equal(query({ predicate: 'USES' })[0].source, 'Aster');
    const action = sample('Aster translates Zephyr.', 'Zephyr', {
      predicate: 'ASSOCIATED_WITH',
      customPredicate: 'TRANSLATES',
      qualifiers: { sourceRole: 'translator' },
      time: 'unknown',
      validFrom: null,
    });
    const a = await submit(action);
    assert.equal(a.job.state, 'completed');
    assert.equal(
      query({ customPredicate: 'TRANSLATES' })[0].sourceId,
      original.sourceId,
    );
    assert.equal(query({ predicate: 'ASSOCIATED_WITH' }).length, 1);
    const c = a.changes[0];
    db.prepare("UPDATE changes SET state='ready' WHERE id=?").run(c.id);
    const replay = require('../../bin/memory/formation/decisions').apply(
      db,
      require('../../bin/memory/formation/queue').project(dir + '/p'),
      db.prepare('SELECT * FROM changes WHERE id=?').get(c.id),
    );
    assert.deepEqual(replay, c.result);
    const id = c.result.id;
    core('forget', {
      id,
      mode: 'retract',
      expectedRevision: 1,
      reason: 'withdrawn',
      idempotencyKey: 'retract',
    });
    assert.equal(query({ customPredicate: 'TRANSLATES' }).length, 0);
    core('forget', {
      id,
      mode: 'purge',
      expectedRevision: 2,
      reason: 'remove',
      idempotencyKey: 'purge',
    });
    assert.equal(
      sql
        .prepare("SELECT count(*) n FROM memory_entities WHERE name='Zephyr'")
        .get().n,
      0,
    );
    assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(), []);
    await learn(
      [
        'Do not retain this interaction.',
        {
          role: 'assistant',
          content: 'Secret synthetic data',
          stopReason: 'stop',
        },
      ],
      {},
      () => {
        throw Error('private');
      },
    );
    assert.equal(
      db
        .prepare(
          "SELECT count(*) n FROM jobs WHERE payload LIKE '%Secret synthetic%'",
        )
        .get().n,
      0,
    );
    await project(dir + '/foreign', async (x) =>
      assert.equal(
        x.core('retrieve', { query: 'Aster', includeUser: false }).items.length,
        0,
      ),
    );
    const chinese = sample('紫藤项目一直依赖青竹服务。', '青竹', {
      source: '紫藤',
      predicate: 'DEPENDS_ON',
      qualifiers: {},
      time: 'unknown',
      validFrom: null,
    });
    const zh = await submit(chinese);
    assert.equal(zh.job.state, 'completed');
    const lexical = () =>
      core('retrieve', {
        query: '一直依赖',
        search: 'fts5',
        validAt: '2099-01-01T00:00:00Z',
        includeUser: false,
      }).items;
    assert.equal(lexical()[0].target, '青竹');
    core('maintenance', { action: 'rebuild', allScopes: true, dryRun: false });
    assert.equal(lexical()[0].target, '青竹');
    for (const type of ['library', 'database']) {
      const typed = sample(`The ${type} Echo uses Maple.`, 'Maple', {
        source: 'Echo',
        sourceType: type,
        qualifiers: {},
        time: 'unknown',
        validFrom: null,
      });
      typed.candidate.metadata.appliesTo = { technologies: ['Maple'] };
      assert.equal((await submit(typed)).job.state, 'completed');
    }
    const namesakes = core('retrieve', {
      query: 'Echo',
      includeUser: false,
    }).items.filter((x) => x.source === 'Echo');
    assert.equal(new Set(namesakes.map((x) => x.sourceId)).size, 2);
    assert.equal(new Set(namesakes.map((x) => x.targetId)).size, 1);
    assert.equal(
      sql
        .prepare(
          "SELECT count(*) n FROM memory_applicability_entities WHERE label='maple' AND entity=?",
        )
        .get(namesakes[0].targetId).n,
      2,
    );
    for (const [index, f] of [
      sample(`Aster replaces Hazel with Spruce from ${switchAt}.`, 'Spruce', {
        replace: original.edgeId,
        qualifiers: {},
      }),
      sample(`Aster replaces Hazel with Spruce from ${switchAt}.`, 'Spruce', {
        replace: original.edgeId,
        customPredicate: 'ADOPTS',
      }),
    ].entries()) {
      await project(dir + '/invalid' + index, async ({ learn, core }) => {
        const send = (item) =>
          learn([item.quote], { agentDir: dir + '/config' }, async () => ({
            reason: 'fixture',
            candidates: [item],
          }));
        const old = sample(`Aster uses Hazel from ${start}.`, 'Hazel', {
          qualifiers: f.facts[0].qualifiers,
          customPredicate: f.facts[0].customPredicate,
        });
        const before = await send(old);
        assert.equal(before.job.state, 'completed');
        f.facts[0].replace = before.changes[0].result.edges[0];
        f.facts[0].validFrom = switchAt;
        const result = await send(f);
        assert.equal(result.job.error, 'NON_EXCLUSIVE');
        assert.equal(
          core('retrieve', { query: 'Aster', includeUser: false }).items[0]
            .target,
          'Hazel',
        );
      });
    }
    const bad = await submit(
      sample(`Aster uses Elder from ${start}.`, 'Elder'),
    );
    assert.notEqual(bad.job.state, 'completed');
    assert.equal(
      sql
        .prepare("SELECT count(*) n FROM memories WHERE content LIKE '%Elder%'")
        .get().n,
      0,
    );
    console.log(
      JSON.stringify({
        historicalEvidence: true,
        offlineChinese: true,
        nonExclusive: true,
        typedIdentity: true,
        rename: true,
        edgeRead: true,
        temporal: true,
        parallel: true,
        approval: true,
        extension: true,
        replay: true,
        purge: true,
        privacy: true,
        foreign: true,
        rollback: bad.job.error,
      }),
    );
  });
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
