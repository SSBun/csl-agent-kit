'use strict';
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { createHash } = require('node:crypto');
const { sensitive } = require('../memory/knowledge');
const { infer } = require('../memory/providers/local');
function create(file) {
  require('./sqlite-lpg').create(file);
  const db = new DatabaseSync(file);
  try {
    db.exec('BEGIN IMMEDIATE');
    db.exec(fs.readFileSync(require.resolve('./bitemporal.sql'), 'utf8'));
    db.exec('COMMIT');
  } finally {
    db.close();
  }
}
const check = (ok, message) => {
  if (!ok) throw Error(message);
};
function string(s) {
  check(
    typeof s === 'string' &&
      s.trim() === s &&
      s.length > 0 &&
      s.length <= 2000 &&
      !s.includes('\0'),
    'Invalid string',
  );
  return s;
}
function date(value) {
  if (value == null) return null;
  const match = string(value).match(
    /^(\d{4}-\d\d-\d\d)T\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/,
  );
  const ms = Date.parse(value);
  check(
    match &&
      Number.isFinite(ms) &&
      new Date(match[1]).toISOString().startsWith(match[1]) &&
      !value.includes('T24:'),
    'Expected an ISO timestamp with timezone',
  );
  return ms;
}
const iso = (n) => (n == null ? null : new Date(n).toISOString());
const single = new Set([
  'DEFAULT_DATABASE',
  'DEFAULT_MODEL',
  'CURRENT_VERSION',
]);
function open(file, project, clock = Date.now) {
  check(fs.existsSync(file), 'Missing store');
  string(project);
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000');
  return bind(db, project, clock, false);
}
function bind(db,project,clock=Date.now,borrowed=true){
  string(project);
  const cache = new Map();
  function sql(s) {
    if (!cache.has(s)) cache.set(s, db.prepare(s));
    return cache.get(s);
  }
  function transaction(write, fn) {
    if (borrowed) {
      check(db.isTransaction,'Expected enclosing knowledge transaction');
      return fn();
    }
    db.exec(write ? 'BEGIN IMMEDIATE' : 'BEGIN');
    try {
      const r = fn();
      db.exec('COMMIT');
      return r;
    } catch (e) {
      if (db.isTransaction) db.exec('ROLLBACK');
      throw e;
    }
  }
  const last = () =>
    sql('SELECT tick FROM fact_clock WHERE project=?').get(project)?.tick ?? 0;
  function put(input) {
    return transaction(true, () => {
      const {
        source,
        target,
        relation,
        purpose = '',
        fact,
        knowledgeId,
        revision,
        evidence,
        idempotencyKey,
        replace,
      } = input;
      check(
        Object.keys(input).every((k) =>
          [
            'source',
            'target',
            'relation',
            'purpose',
            'fact',
            'knowledgeId',
            'revision',
            'evidence',
            'idempotencyKey',
            'replace',
            'validFrom',
            'validUntil',
          ].includes(k),
        ),
        'Unexpected fact field',
      );
      [
        source,
        target,
        relation,
        fact,
        knowledgeId,
        evidence,
        idempotencyKey,
      ].forEach(string);
      if (purpose !== '') string(purpose);
      check(
        /^[A-Z][A-Z_]{0,63}$/.test(relation) &&
          Number.isSafeInteger(revision) &&
          revision > 0 &&
          !sensitive(input),
        'Invalid fact',
      );
      const from = date(input.validFrom),
        until = date(input.validUntil);
      check(
        from === null || until === null || from < until,
        'Invalid interval',
      );
      const digest = createHash('sha256')
        .update(
          JSON.stringify(
            Object.keys(input)
              .sort()
              .map((k) => [k, input[k]]),
          ),
        )
        .digest('hex');
      const previous = sql(
        'SELECT digest,edge FROM fact_requests WHERE project=? AND token=?',
      ).get(project, idempotencyKey);
      if (previous) {
        check(
          previous.digest === digest && previous.edge != null,
          'Request conflict or purged',
        );
        return previous.edge;
      }
      const m = sql(
        `SELECT content,sources FROM memories WHERE scope='project' AND project_id=? AND id=? AND revision=? AND status='active'`,
      ).get(project, knowledgeId, revision);
      check(
        m &&
          m.content.includes(fact) &&
          JSON.parse(m.sources).some((s) => s.uri === evidence),
        'Missing current evidence',
      );
      const now = Math.max(clock(), last() + 1);
      check(
        replace === undefined || Number.isSafeInteger(replace),
        'Invalid predecessor',
      );
      sql('INSERT OR REPLACE INTO fact_clock VALUES(?,?)').run(project, now);
      function node(name) {
        sql('INSERT OR IGNORE INTO fact_nodes(project,name) VALUES(?,?)').run(
          project,
          name,
        );
        return sql('SELECT id FROM fact_nodes WHERE project=? AND name=?').get(
          project,
          name,
        ).id;
      }
      const a = node(source),
        b = node(target);
      const insert = sql(
        'INSERT INTO fact_edges(project,source,target,relation,purpose,fact,knowledge,revision,evidence,valid_from,valid_until,recorded_at,predecessor) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
      );
      if (replace !== undefined) {
        check(
          Number.isSafeInteger(replace) && from !== null,
          'Explicit edge and effective date required',
        );
        const old = sql(
          `SELECT e.* FROM fact_edges e JOIN memories m ON m.id=e.knowledge AND m.revision=e.revision AND m.status='active' WHERE e.project=? AND e.id=? AND e.source=? AND e.relation=? AND e.purpose=? AND e.superseded_at IS NULL`,
        ).get(project, replace, a, relation, purpose);
        check(
          old &&
            (old.valid_from === null || old.valid_from <= from) &&
            (old.valid_until === null || from < old.valid_until),
          'Stale or incompatible replacement',
        );
        check(
          old.valid_until === null ||
            (until !== null && until <= old.valid_until),
          'Replacement exceeds existing interval',
        );
        sql('UPDATE fact_edges SET superseded_at=? WHERE id=?').run(
          now,
          replace,
        );
        const preserve = (start, end) =>
          insert.run(
            project,
            a,
            old.target,
            relation,
            purpose,
            old.fact,
            old.knowledge,
            old.revision,
            old.evidence,
            start,
            end,
            now,
            replace,
          );
        if (old.valid_from === null || old.valid_from < from)
          preserve(old.valid_from, from);
        if (
          until !== null &&
          (old.valid_until === null || until < old.valid_until)
        )
          preserve(until, old.valid_until);
      }
      if (single.has(relation))
        check(
          !sql(
            `SELECT 1 FROM fact_edges e JOIN memories m ON m.id=e.knowledge AND m.revision=e.revision AND m.status='active' WHERE e.project=? AND e.source=? AND e.relation=? AND e.purpose=? AND e.superseded_at IS NULL AND (? IS NULL OR valid_from IS NULL OR valid_from<?) AND (? IS NULL OR valid_until IS NULL OR valid_until>?)`,
          ).get(project, a, relation, purpose, until, until, from, from),
          'Explicit replacement required',
        );
      const id = insert.run(
        project,
        a,
        b,
        relation,
        purpose,
        fact,
        knowledgeId,
        revision,
        evidence,
        from,
        until,
        now,
        replace ?? null,
      ).lastInsertRowid;
      sql('INSERT INTO fact_requests VALUES(?,?,?,?)').run(
        project,
        idempotencyKey,
        digest,
        id,
      );
      return id;
    });
  }
  function read(q) {
    return transaction(false, () => {
      const {
        mode = 'current',
        source,
        relation,
        purpose,
        query,
        search = 'fts5',
        depth = 1,
        limit = 15,
        harness = 'pi',
      } = q;
      check(
        Object.keys(q).every((k) =>
          [
            'mode',
            'source',
            'relation',
            'purpose',
            'query',
            'search',
            'depth',
            'limit',
            'harness',
            'validAt',
            'knownAt',
          ].includes(k),
        ),
        'Unexpected query field',
      );
      check(
        ['current', 'historical', 'as-known-at', 'timeline'].includes(mode) &&
          ['fts5', 'hybrid', 'vector'].includes(search) &&
          [1, 2].includes(depth) &&
          Number.isInteger(limit) &&
          limit > 0 &&
          limit <= 100,
        'Invalid query',
      );
      check(
        depth === 1 || (source && query === undefined && mode !== 'timeline'),
        'Use a point-in-time source for traversal',
      );
      const now = Math.max(clock(), last()),
        point = ['historical', 'as-known-at'].includes(mode);
      const valid = point ? date(q.validAt) : now,
        known = mode === 'as-known-at' ? date(q.knownAt) : now;
      check(
        valid != null &&
          known != null &&
          known <= now &&
          (point || q.validAt === undefined) &&
          (mode === 'as-known-at' || q.knownAt === undefined),
        'Invalid temporal coordinates',
      );
      const params = [project, string(harness)],
        where = [
          `e.project=? AND m.scope='project' AND m.project_id=e.project AND m.status='active' AND m.revision=e.revision`,
          `NOT EXISTS(SELECT 1 FROM edges x WHERE x.source=m.id AND x.relation='harnesses' GROUP BY x.source HAVING sum(x.target IN (SELECT id FROM entity_nodes WHERE name=?))=0)`,
          `NOT EXISTS(SELECT 1 FROM memory_feedback f WHERE f.memory_id=m.id AND f.revision=m.revision AND f.kind IN ('incorrect','outdated'))`,
        ];
      if (mode !== 'timeline') {
        where.push(
          'e.recorded_at<=? AND (e.superseded_at IS NULL OR ?<e.superseded_at)',
          `(e.valid_from<=? OR (e.valid_from IS NULL AND e.recorded_at<=?)) AND (e.valid_until IS NULL OR ?<e.valid_until)`,
          "coalesce(json_extract(m.properties,'$.validFrom'),'')<=? AND coalesce(json_extract(m.properties,'$.validUntil'),'Z')>?",
        );
        params.push(known, known, valid, valid, valid, iso(valid), iso(valid));
      }
      if (relation !== undefined) {
        where.push('e.relation=?');
        params.push(string(relation));
      }
      if (purpose !== undefined) {
        where.push('e.purpose=?');
        params.push(purpose === '' ? '' : string(purpose));
      }
      const base = `SELECT e.id,s.name source,t.name target,e.relation,e.purpose,e.fact,e.knowledge knowledgeId,e.revision,e.evidence,e.valid_from validFrom,e.valid_until validUntil,e.recorded_at recordedAt,e.superseded_at supersededAt,e.predecessor FROM fact_edges e JOIN fact_nodes s ON s.id=e.source JOIN fact_nodes t ON t.id=e.target JOIN memories m ON m.id=e.knowledge WHERE ${where.join(' AND ')}`;
      const lookup = (name) =>
        sql(
          base +
            (name === undefined
              ? ''
              : ' AND e.source=(SELECT id FROM fact_nodes WHERE project=? AND name=?)') +
            ' ORDER BY e.recorded_at,e.id',
        ).all(
          ...params,
          ...(name === undefined ? [] : [project, string(name)]),
        );
      let rows = lookup(source),
        fallback;
      if (depth === 2) {
        const seen = new Set(rows.map((x) => x.id));
        for (const first of rows.slice(0, limit))
          for (const edge of lookup(first.target))
            if (!seen.has(edge.id)) {
              seen.add(edge.id);
              rows.push({ ...edge, via: first.id });
            }
      }
      if (query !== undefined) {
        const tokens = string(query).match(/[\p{L}\p{N}_]+/gu);
        check(tokens?.length, 'Empty query');
        const lexical = sql(
          'SELECT rowid id FROM fact_fts WHERE fact_fts MATCH ? ORDER BY rank,rowid',
        ).all(tokens.map((t) => `"${t}"`).join(' AND '));
        const allowed = new Map(rows.map((x) => [x.id, x]));
        const lists = [lexical.filter((x) => allowed.has(x.id))];
        if (search !== 'fts5' && rows.length) {
          try {
            const {
              model,
              values: [v],
            } = infer('query', query);
            const semantic = [];
            for (let i = 0; i < rows.length; i += 16) {
              const batch = rows.slice(i, i + 16);
              const enc = infer(
                'documents',
                undefined,
                batch.map((x) => x.fact),
              );
              check(enc.model === model, 'Model changed');
              enc.values.forEach((d, j) => {
                const score = d.reduce((sum, x, k) => sum + x * v[k], 0);
                if (score >= 0.45) semantic.push({ id: batch[j].id, score });
              });
            }
            if (search === 'vector') lists.length = 0;
            lists.push(semantic.sort((a, b) => b.score - a.score));
          } catch (e) {
            fallback = e.code || 'MODEL_ERROR';
          }
        }
        const scores = new Map();
        for (const list of lists)
          list.forEach(({ id }, i) =>
            scores.set(id, (scores.get(id) || 0) + 1 / (61 + i)),
          );
        rows = [...scores.keys()]
          .sort((a, b) => scores.get(b) - scores.get(a))
          .map((id) => allowed.get(id));
      }
      return {
        fallback,
        truncated: rows.length > limit,
        items: rows.slice(0, limit).map((row) => {
          if (mode === 'as-known-at') row.supersededAt = null;
          for (const k of [
            'validFrom',
            'validUntil',
            'recordedAt',
            'supersededAt',
          ])
            row[k] = iso(row[k]);
          return row;
        }),
      };
    });
  }
  return borrowed ? {put} : { put, read, close: () => db.close() };
}
module.exports = { create, open, bind };
