'use strict';
const { DatabaseSync } = require('node:sqlite'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { runMemory } = require('../../bin/memory/core'),
  lpg = require('../../bin/experimental/sqlite-lpg');
for (const key of Object.keys(process.env))
  if (key.startsWith('GIT_') || key.startsWith('CSL_MEMORY_'))
    delete process.env[key];
for (const adapter of ['native', 'cli'])
  for (const arm of ['A', 'B']) {
    process.env.CSL_MEMORY_SQLITE_CLI = adapter === 'cli' ? '1' : '0';
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lpg-life-'));
    const home = (process.env.CSL_AGENT_KIT_HOME = path.join(root, 'private'));
    const file = path.join(home, 'memory/memory.sqlite');
    const run = (op, input = {}) => {
      const res = runMemory(op, input, { workspace: root });
      if (!res.ok) throw Error(JSON.stringify(res.error));
      return res.data;
    };
    let db;
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      if (arm === 'B') lpg.create(file);
      run('init');
      db = new DatabaseSync(file);
      assert.throws(() => lpg.create(file), /EEXIST/);
      const data = {
        basis: 'observed',
        sources: [{ type: 'task', uri: 'fixture' }],
        content: 'Blue marine gateway',
        metadata: {
          kind: 'fact',
          appliesTo: {
            modules: ['zeta', 'alpha'],
            topics: ['alpha'],
            harnesses: ['pi'],
          },
          summary: 'Marine',
          needsVerification: false,
        },
        idempotencyKey: 'initial',
      };
      const first = run('remember', data).memory,
        id = first.id;
      assert.equal(run('remember', data).memory.id, id);
      assert.equal(
        run('remember', { ...data, idempotencyKey: 'again' }).memory.id,
        id,
      );
      const get = () => run('get', { id }).memory;
      const second = run('remember', {
        ...data,
        idempotencyKey: 'shared',
        content: 'Second marine gateway',
      }).memory;
      run('remember', {
        ...data,
        idempotencyKey: 'user',
        scope: { kind: 'user' },
      });
      const revision = {
        ...data,
        id,
        expectedRevision: get().revision,
        content: 'Blue ocean gateway',
        metadata: {
          kind: 'fact',
          appliesTo: {
            modules: ['beta'],
            topics: ['alpha'],
            harnesses: ['pi'],
          },
        },
        idempotencyKey: 'update',
      };
      const previous = get();
      if (arm === 'B') {
        assert.equal(
          db
            .prepare(
              "SELECT count(*) n FROM entity_nodes WHERE label='modules' AND name='alpha'",
            )
            .get().n,
          2,
        );
        db.exec(
          "CREATE TRIGGER fault BEFORE INSERT ON edges BEGIN SELECT RAISE(ABORT,'injected'); END",
        );
        assert.throws(() => run('revise', revision));
        assert.deepEqual(get(), previous);
        db.exec('DROP TRIGGER fault');
      }
      const changed = run('revise', revision).memory;
      assert.deepEqual(changed.metadata, revision.metadata);
      assert.equal(run('revise', revision).memory.revision, changed.revision);
      assert.throws(
        () => run('revise', { ...revision, idempotencyKey: 'late' }),
        /REVISION_CONFLICT/,
      );
      const find = () =>
        run('retrieve', {
          query: 'ocean',
          search: 'fts5',
          context: { harnesses: ['pi'] },
          includeUser: false,
        }).items.map((x) => x.id);
      assert.deepEqual(find(), [id]);
      assert.deepEqual(
        run('get', { id: second.id }).memory.metadata,
        second.metadata,
      );
      if (arm === 'B')
        assert.equal(
          db
            .prepare(
              'SELECT count(*) n FROM edges e JOIN memories m ON e.source=m.id WHERE m.revision<>e.source_revision',
            )
            .get().n,
          0,
        );
      const remove = {
        id,
        expectedRevision: changed.revision,
        reason: 'fixture',
        mode: 'retract',
        idempotencyKey: 'remove',
      };
      run('forget', remove);
      assert.deepEqual(find(), []);
      run('forget', {
        ...remove,
        expectedRevision: changed.revision + 1,
        mode: 'purge',
        idempotencyKey: 'purge',
      });
      if (arm === 'B')
        assert.equal(
          db
            .prepare("SELECT count(*) n FROM entity_nodes WHERE name='beta'")
            .get().n,
          0,
        );
      assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
      console.log(
        JSON.stringify({
          adapter,
          arm,
          revision: changed.revision,
          rollback: arm === 'B',
          ok: true,
        }),
      );
    } finally {
      db?.close();
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
