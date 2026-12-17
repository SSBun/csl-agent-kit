'use strict';
// Post-run paired audit. Never invokes an inference service or updates saved runs.
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const assert = require('node:assert/strict');
const graph = require('../../bin/experimental/memory-graph');
const groups = require('./graph-cases');
const [header, ...lines] = fs
  .readFileSync(process.argv[2], 'utf8')
  .trim()
  .split('\n')
  .map(JSON.parse);
const tasks = lines.filter((r) => r.out);
assert.equal(
  tasks.length,
  groups.filter((g) => g.split === header.split).length * 20,
);
for (const mode of Object.keys(tasks[0].out)) {
  const counts = {
    hits: 0,
    required: 0,
    complete: 0,
    gained: 0,
    lost: 0,
    extra: 0,
    unknown: 0,
    wrong: 0,
  };
  for (const { name, i, out } of tasks) {
    const { need } = groups.find((g) => g.name === name).tasks[i];
    const ids = out[mode].ids;
    counts.wrong += ids.filter((id) => id % 7 >= 5).length;
    if (!need.length) {
      counts.unknown += ids.length;
      continue;
    }
    const before = need.every((id) => out.sql.ids.includes(id));
    const hits = need.filter((id) => ids.includes(id)).length;
    const complete = hits === need.length;
    counts.hits += hits;
    counts.required += need.length;
    counts.extra += ids.length - hits;
    counts.complete += Number(complete);
    counts.gained += Number(complete && !before);
    counts.lost += Number(!complete && before);
  }
  console.log(mode, JSON.stringify(counts));
}
// Post-hoc comparison with authoritative SQL attributes and a derived graph.
// Reuse the frozen Top 15 seeds. Inserting at position six cannot expose a lower seed.
const { plan } = require('../../bin/memory/knowledge');
for (const mode of ['nodes', 'mixed']) {
  let same = 0,
    total = 0;
  for (const group of groups.filter((g) => g.split === header.split)) {
    const db = new DatabaseSync(':memory:');
    db.exec(
      fs.readFileSync(require.resolve('../../bin/memory/schema.sql'), 'utf8'),
    );
    db.exec("INSERT INTO projects VALUES('p','fixture','2026-01-01')");
    const insert = db.prepare(
      `INSERT INTO memories VALUES(NULL,?,'project','p',?,?,NULL,'observed','[]','active',1,'2026-01-01','2026-01-01')`,
    );
    const attr = db.prepare('INSERT INTO memory_attributes VALUES(?,?)');
    const rows = group.docs.map(({ content, metadata }, i) => {
      const id = 'mem_' + String(i).padStart(4, '0');
      insert.run(id, content, content);
      attr.run(id, JSON.stringify(metadata));
      return {
        id,
        scope: 'project',
        project_id: 'p',
        revision: 1,
        metadata: JSON.stringify(metadata),
      };
    });
    const derived = graph.open(graph.build(rows, mode, 'p'), 'p');
    for (const { i, out } of tasks.filter((t) => t.name === group.name)) {
      const { query } = group.tasks[i];
      const context = plan({ harnesses: ['pi'] }, query);
      const items = out.sql.ids.map((index) => ({
        id: rows[index].id,
        content: group.docs[index].content,
      }));
      for (const depth of [1, 2]) {
        const reply = derived.expand(
          { items, search: 'hybrid' },
          { query: (s) => db.prepare(s).all() },
          { query, search: 'hybrid' },
          context,
          depth,
        );
        const ids = reply.data.items.map((x) => Number(x.id.slice(4)));
        total++;
        same += Number(
          ids.join() === out[depth === 1 ? 'one' : 'two'].ids.join(),
        );
      }
    }
    db.close();
  }
  console.log('SQL plus derived', mode, { same, total });
}
// Probe graph-only metadata for an immutable snapshot, including uncommon JSON shapes.
for (const mode of ['properties', 'nodes', 'mixed']) {
  const metadata = {
    kind: 'experience',
    details: { problem: '锁', solution: '短事务' },
    appliesTo: { modules: ['a', 'b'], topics: ['a'] },
    needsVerification: false,
    summary: '007',
  };
  const row = {
    id: 'm',
    scope: 'project',
    project_id: 'p',
    revision: 3,
    metadata: JSON.stringify(metadata),
  };
  assert.throws(() => graph.build([row], mode, 'foreign'));
  const raw = graph.build([row], mode, 'p');
  const db = new DatabaseSync(':memory:');
  db.exec(
    "CREATE TABLE memories(id,revision,scope,project_id); INSERT INTO memories VALUES('m',3,'project','p')",
  );
  assert.throws(
    () => db.prepare('SELECT * FROM memory_attributes'),
    /no such table/,
  );
  graph.open(raw, 'p').mount(db);
  const read = () =>
    JSON.parse(
      db.prepare('SELECT metadata FROM memory_attributes').get().metadata,
    );
  assert.deepEqual(read(), metadata);
  assert.throws(
    () => db.exec("INSERT OR REPLACE INTO memory_attributes VALUES('m','{}')"),
    /view/,
  );
  db.exec('UPDATE memories SET revision=4');
  assert.throws(read, /stale/);
  db.exec("UPDATE memories SET revision=3,project_id='other'");
  assert.throws(read, /Wrong project/);
  db.close();
  console.log(
    mode,
    'roundtrip, write rejection, missing graph, stale revision and foreign project checked',
  );
}
