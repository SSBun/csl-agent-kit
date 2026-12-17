'use strict';
// Additional post-hoc measurement: one committed core revision, then a queryable graph.
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite'),
  { runMemory } = require('../../bin/memory/core');
const old = require('../../bin/experimental/memory-graph'),
  lpg = require('../../bin/experimental/sqlite-lpg');
for (const k of Object.keys(process.env))
  if (k.startsWith('GIT_') || k.startsWith('CSL_MEMORY_'))
    delete process.env[k];
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lpg-revision-'));
const stores = {};
try {
  const docs = require('./graph-cases')[0].docs;
  for (const arm of 'AB') {
    const workspace = path.join(root, arm),
      home = path.join(workspace, 'private'),
      file = path.join(home, 'memory/memory.sqlite');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (arm === 'B') lpg.create(file);
    function call(op, input = {}) {
      process.env.CSL_AGENT_KIT_HOME = home;
      const reply = runMemory(op, input, { workspace });
      assert(reply.ok, JSON.stringify(reply.error));
      return reply.data;
    }
    call('init');
    const base = {
      basis: 'observed',
      sources: [{ type: 'task', uri: 'lpg-update' }],
    };
    const records = docs.map(
      (doc, i) =>
        call('remember', { ...base, ...doc, idempotencyKey: `insert-${i}` })
          .memory,
    );
    const db = (stores[arm] = { source: new DatabaseSync(file) });
    const rows = db.source.prepare(
      'SELECT id,scope,project_id,revision,metadata FROM memories JOIN memory_attributes ON id=memory_id ORDER BY id',
    );
    function refresh() {
      const all = rows.all(),
        project = all[0].project_id;
      const raw = old.build(all, 'mixed', project);
      fs.writeFileSync(file + '.tmp', raw);
      fs.renameSync(file + '.tmp', file + '.graph');
      return old.open(raw, project);
    }
    if (arm === 'A') refresh();
    db.update = (i) => {
      const metadata = {
        ...docs[i].metadata,
        appliesTo: { ...docs[i].metadata.appliesTo, modules: ['changed-' + i] },
      };
      const { id, revision } = records[i];
      const request = {
        ...base,
        id,
        content: `Revised ${docs[i].content}`,
        metadata,
        expectedRevision: revision,
        idempotencyKey: `revise-${i}`,
      };
      const start = performance.now();
      const result = call('revise', request).memory;
      const commit = performance.now() - start;
      const graph = arm === 'A' ? refresh() : null;
      const ready = performance.now() - start;
      const read = graph
        ? graph.metadata(id, result.revision)
        : db.source
            .prepare('SELECT metadata FROM memory_attributes WHERE memory_id=?')
            .get(id).metadata;
      assert.deepEqual(JSON.parse(read), result.metadata);
      assert.equal(result.revision, revision + 1);
      if (arm === 'B')
        assert.equal(
          db.source
            .prepare(
              "SELECT n.name FROM edges e JOIN entity_nodes n ON e.target=n.id WHERE source=? AND relation='modules' AND source_revision=?",
            )
            .get(id, result.revision).name,
          'changed-' + i,
        );
      return { commit, ready };
    };
  }
  for (let i = 0; i < 44; i++) {
    const row = { i, warmup: i < 4 };
    for (const arm of i % 2 ? 'AB' : 'BA') row[arm] = stores[arm].update(i);
    console.log(JSON.stringify(row));
  }
} finally {
  for (const db of Object.values(stores)) db.source.close();
  fs.rmSync(root, { recursive: true, force: true });
}
