'use strict';
// Post-hoc access-path control. No writes to the frozen experiment or production stores.
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const bt = require('../../bin/experimental/bitemporal');
const { runMemory } = require('../../bin/memory/core');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'temporal-index-'));
const home = (process.env.CSL_AGENT_KIT_HOME = path.join(root, 'private'));
for (const k of Object.keys(process.env))
  if (k.startsWith('GIT_') || k.startsWith('CSL_MEMORY_'))
    delete process.env[k];
const file = path.join(home, 'memory/memory.sqlite');
let db, g;
try {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  bt.create(file);
  const call = (op, input = {}) =>
    runMemory(op, input, { workspace: root }).data;
  const p = call('init').projectId;
  db = new DatabaseSync(file);
  const at = '2026-07-01T00:00:00.000Z';
  g = bt.open(file, p, () => Date.parse(at));
  const ids = Array.from({ length: 128 }, (_, i) => 'Tenant' + i);
  const times = ['2026-01-01T00:00:00.000Z', '2026-06-01T00:00:00.000Z'];
  for (const source of ids)
    for (const [i, target] of ['SQLite', 'PostgreSQL'].entries()) {
      const relation = 'DEFAULT_DATABASE',
        fact = `${source} ${relation} ${target}`,
        metadata = {
          subject: source,
          key: relation,
          value: target,
          kind: 'fact',
          validFrom: times[i],
          ...(i ? {} : { validUntil: times[1] }),
        };
      const m = call('remember', {
        content: fact,
        metadata,
        basis: 'observed',
        sources: [{ type: 'task', uri: fact }],
        idempotencyKey: fact,
      }).memory;
      g.put({
        source,
        target,
        relation,
        fact,
        knowledgeId: m.id,
        revision: 1,
        evidence: fact,
        idempotencyKey: fact,
        validFrom: metadata.validFrom,
        validUntil: metadata.validUntil,
      });
    }
  const select = (field, from) =>
    `SELECT json_extract(${field},'$.value') target FROM ${from} WHERE m.scope='project' AND m.project_id=? AND m.status='active' AND json_extract(${field},'$.subject')=? AND json_extract(${field},'$.key')='DEFAULT_DATABASE' AND json_extract(${field},'$.validFrom')<=? AND coalesce(json_extract(${field},'$.validUntil'),'Z')>? AND NOT EXISTS(SELECT 1 FROM memory_feedback WHERE memory_id=m.id AND revision=m.revision AND kind IN ('incorrect','outdated'))`;
  const paths = {
    view: select(
      'a.metadata',
      'memories m JOIN memory_attributes a ON a.memory_id=m.id',
    ),
    properties: select('m.properties', 'memories m'),
    indexed: select('m.properties', 'memories m INDEXED BY knowledge_identity'),
  };
  const queries = {};
  const plans = {};
  for (const [name, statement] of Object.entries(paths)) {
    plans[name] = db
      .prepare('EXPLAIN QUERY PLAN ' + statement)
      .all(p, ids[0], at, at)
      .map((x) => x.detail);
    const s = db.prepare(statement);
    queries[name] = (source) => s.all(p, source, at, at).map((x) => x.target);
  }
  queries.temporal = (source) =>
    g.read({ source, relation: 'DEFAULT_DATABASE' }).items.map((x) => x.target);
  const samples = [];
  for (let i = -4; i < ids.length; i++) {
    const row = {};
    const source = ids[Math.abs(i)];
    for (let j = 0; j < 4; j++) {
      const key = Object.keys(queries)[(i + j + 4) % 4];
      const start = performance.now();
      const result = queries[key](source);
      row[key] = performance.now() - start;
      assert.deepEqual(result, ['PostgreSQL']);
    }
    if (i >= 0) samples.push(row);
  }
  const latency = {};
  for (const k of Object.keys(queries)) {
    const v = samples.map((r) => r[k]).sort((a, b) => a - b);
    latency[k] = [v[63], v[121]];
  }
  console.log(JSON.stringify({ plans, latency, samples }));
} finally {
  g?.close();
  db?.close();
  fs.rmSync(root, { recursive: true, force: true });
}
