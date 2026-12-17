'use strict';
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { rank, pack } = require('../memory/retrieval');
const { text } = require('../memory/store');
// Only create a brand new store. Never migrate an existing user's database.
function create(file) {
  fs.closeSync(fs.openSync(file, 'wx', 0o600));
  const db = new DatabaseSync(file);
  try {
    db.exec(fs.readFileSync(require.resolve('../memory/schema.sql'), 'utf8'));
    db.exec('BEGIN IMMEDIATE');
    db.exec(fs.readFileSync(require.resolve('./sqlite-lpg.sql'), 'utf8'));
    db.exec('COMMIT');
  } catch (e) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw e;
  } finally {
    db.close();
  }
}
// Invoke search and expansion inside the same read transaction. Accept project-only results.
function expand(db, project, result, input, context, depth = 2) {
  if (
    !db.isTransaction ||
    !project ||
    ![1, 2].includes(depth) ||
    result.search !== 'hybrid'
  )
    throw Error('Invalid graph read');
  const filter = `m.scope='project' AND m.project_id=${text(project)}`;
  const refs = db
    .prepare(
      `SELECT id,revision,0 score FROM memories m WHERE ${filter} ORDER BY id`,
    )
    .all();
  const ranked = rank(
    { query: (sql) => db.prepare(sql).all() },
    input,
    [],
    filter,
    context,
    refs,
  );
  if (ranked.truncated)
    throw Error('Experimental expansion exceeds rank limit');
  const visible = new Map(ranked.items.map((item) => [item.id, item]));
  const current = new Map(refs.map((r) => [r.id, r.revision]));
  for (const row of result.items)
    if (row.scope.projectId !== project || current.get(row.id) !== row.revision)
      throw Error('Invalid seed');
  const outgoing = db.prepare(
    'SELECT target,relation FROM edges WHERE source=? AND source_revision=? ORDER BY dimension_position,position',
  );
  const incoming = db.prepare(
    'SELECT source,source_revision FROM edges WHERE target=?',
  );
  const order = new Map([...visible.keys()].map((id, i) => [id, i]));
  const keep = result.items.slice(0, 5),
    seen = new Set(keep.map((item) => item.id)),
    added = [];
  let frontier = keep.slice(0, 3).map((item) => item.id);
  for (let step = 0; step < depth && added.length < 6; step++) {
    const next = [];
    for (const seed of frontier) {
      if (!visible.has(seed)) continue;
      for (const { target, relation } of outgoing.all(
        seed,
        current.get(seed),
      )) {
        const neighbors = incoming
          .all(target)
          .filter((e) => visible.get(e.source)?.revision === e.source_revision);
        if (neighbors.length > 8) continue;
        neighbors.sort((a, b) => order.get(a.source) - order.get(b.source));
        for (const { source: id } of neighbors) {
          if (added.length === 6 || seen.has(id)) continue;
          const { score, ...item } = visible.get(id);
          added.push({
            ...item,
            reason: 'graph',
            via: seed,
            dimension: relation,
          });
          next.push(id);
          seen.add(id);
        }
      }
    }
    frontier = next;
  }
  const items = [
    ...keep,
    ...added,
    ...result.items.filter((x) => !seen.has(x.id)),
  ];
  return pack({ ...result, items }, 15, 10000, 40960);
}
module.exports = { create, expand };
