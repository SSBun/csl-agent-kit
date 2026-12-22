'use strict';
const { randomUUID } = require('node:crypto');
const { openStore, MemoryError, text } = require('./store');
const { predicates } = require('./formation/graph-contract');
const invalid = (message, code = 'INVALID_INPUT') => {
  throw new MemoryError(code, message);
};
const qualifiers = [
  'sourceRole',
  'targetRole',
  'purpose',
  'environment',
  'condition',
  'version',
  'language',
  'instrument',
  'default',
  'optional',
];
function instant(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(
      value,
    ) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value.slice(0, 10)).toISOString().slice(0, 10) !==
      value.slice(0, 10)
  )
    invalid('Expected an ISO instant with timezone');
  return Date.parse(value);
}
function normalize(q) {
  if (!q || typeof q !== 'object' || Array.isArray(q))
    invalid('Expected qualifiers');
  const result = {};
  for (const key of Object.keys(q).sort()) {
    const v = q[key];
    if (
      !qualifiers.includes(key) ||
      (['default', 'optional'].includes(key)
        ? typeof v !== 'boolean'
        : typeof v !== 'string' ||
          !v.trim() ||
          v.length > 200 ||
          v.includes('\0'))
    )
      invalid('Invalid qualifier');
    result[key] = typeof v === 'string' ? v.trim() : v;
  }
  return result;
}
function priorSQL(id, project) {
  return `SELECT f.*,t.name AS previousTarget,s.name AS previousSource,m.id AS knowledge,m.revision AS baseline FROM memory_edges f
    JOIN memory_entities s ON s.id=f.source JOIN memory_entities t ON t.id=f.target JOIN memory_links l ON f.id=l.edge
    JOIN memories m ON m.id=l.knowledge AND m.revision=l.revision AND m.status='active' AND m.project_id=f.project
    WHERE f.id=${id} AND f.project=${text(project)} AND f.closed IS NULL AND NOT EXISTS(SELECT 1 FROM memory_feedback b WHERE b.memory_id=m.id AND b.revision=m.revision AND b.kind IN ('incorrect','outdated')) ORDER BY m.id LIMIT 1`;
}
function singleValue(predicate, custom, q) {
  return (
    predicate === 'USES' &&
    custom === null &&
    q.default === true &&
    ['database', 'model'].includes(q.targetRole) &&
    !!q.environment
  );
}
function prepare(p, item, proposal, state) {
  if (!proposal.write || !item.facts?.length) return state;
  if (
    !Array.isArray(item.facts) ||
    item.facts.length > 4 ||
    item.scope !== 'project' ||
    item.target
  )
    invalid('Invalid graph candidate');
  proposal.graph = item.facts.map((f) => {
    const {
      source,
      target,
      fact,
      predicate,
      customPredicate: custom,
      time,
      replace,
    } = f;
    if (
      !predicates.includes(predicate) ||
      !(
        custom === null ||
        (typeof custom === 'string' &&
          /^[A-Z][A-Z0-9_]{0,63}$/.test(custom) &&
          !predicates.includes(custom))
      )
    )
      invalid('Invalid predicate');
    if (
      typeof fact !== 'string' ||
      !item.quote.includes(fact) ||
      !item.candidate.content.includes(fact) ||
      [source, target].some(
        (n) =>
          typeof n !== 'string' ||
          !n.trim() ||
          n !== n.trim() ||
          n.length > 200 ||
          n.includes('\0') ||
          !fact.includes(n),
      ) ||
      source.toLowerCase() === target.toLowerCase()
    )
      invalid('Unbound fact', 'EVIDENCE_MISMATCH');
    const q = normalize(f.qualifiers);
    for (const type of [f.sourceType, f.targetType])
      if (
        type != null &&
        (typeof type !== 'string' ||
          !type.trim() ||
          type.length > 80 ||
          !fact.includes(type))
      )
        invalid('Unbound entity type', 'EVIDENCE_MISMATCH');
    const date = (x) => {
      if (x == null) return null;
      if (!fact.includes(x)) invalid('Unbound date', 'EVIDENCE_MISMATCH');
      return instant(x);
    };
    const start = date(f.validFrom),
      end = date(f.validUntil);
    if (
      !['explicit', 'uncertain', 'unknown'].includes(time) ||
      (time === 'explicit') !== (start != null || end != null) ||
      (end != null && start != null && end <= start)
    )
      invalid('Invalid fact time');
    if (
      time === 'uncertain' ||
      (start == null && /\d{4}-\d\d-\d\dT/.test(fact))
    )
      state = 'waiting';
    let prior;
    if (
      custom &&
      [
        source,
        target,
        ...Object.values(q).filter((x) => typeof x === 'string'),
      ].some((value) => {
        const name = value.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
        return name.length > 2 && `_${custom}_`.includes(`_${name}_`);
      })
    )
      invalid('Predicate encodes an endpoint or qualifier');
    if (replace != null) {
      if (!singleValue(predicate, custom, q))
        invalid('Not an exclusive configuration', 'NON_EXCLUSIVE');
      if (!Number.isSafeInteger(replace) || replace < 1 || start == null)
        invalid('Expected predecessor and effective date');
      const store = openStore({ readOnly: true });
      try {
        prior = store.graph && store.query(priorSQL(replace, p.projectId))[0];
      } finally {
        store.close();
      }
      if (
        !prior ||
        prior.previousSource !== source ||
        prior.predicate !== predicate ||
        prior.custom !== custom ||
        prior.qualifiers !== JSON.stringify(q) ||
        prior.previousTarget === target ||
        !fact.includes(prior.previousTarget)
      )
        invalid('Incompatible predecessor');
      state = 'waiting';
    }
    return {
      source,
      target,
      predicate,
      custom,
      sourceType: f.sourceType ?? null,
      targetType: f.targetType ?? null,
      qualifiers: JSON.stringify(q),
      fact,
      start,
      end,
      time,
      prior,
    };
  });
  return state;
}
// Labels are explicit, project-local annotations of an existing Knowledge revision.
// Retraction, revision and negative feedback revoke the annotation via memory_live_labels.
function label(store, scope, input) {
  const { entityId, name, action, knowledgeId, revision, evidenceId, dryRun } =
    input;
  if (
    scope.kind !== 'project' ||
    !store.graph ||
    !store.native ||
    !['alias', 'rename'].includes(action) ||
    typeof name !== 'string' ||
    !name.trim() ||
    name !== name.trim() ||
    name.length > 200 ||
    name.includes('\0') ||
    typeof knowledgeId !== 'string' ||
    typeof dryRun !== 'boolean' ||
    ![entityId, revision, evidenceId].every(
      (x) => Number.isSafeInteger(x) && x > 0,
    )
  )
    invalid('Expected a supported project label');
  const db = store.native,
    project = scope.projectId;
  db.exec('BEGIN IMMEDIATE');
  try {
    const source = db
      .prepare(
        `SELECT n.name FROM memory_entities n JOIN memories m ON m.project_id=n.project
      JOIN memory_support s ON s.knowledge=m.id AND s.revision=m.revision JOIN memory_evidence e ON e.id=s.evidence AND e.owner=n.project
      WHERE n.project=? AND n.id=? AND m.id=? AND m.revision=? AND m.status='active' AND e.id=? AND instr(e.excerpt,n.name)>0 AND instr(e.excerpt,?)>0 AND instr(m.content,n.name)>0 AND instr(m.content,?)>0`,
      )
      .get(project, entityId, knowledgeId, revision, evidenceId, name, name);
    if (!source)
      invalid('Expected current evidence for both names', 'EVIDENCE_MISMATCH');
    const other = db
      .prepare(
        `SELECT entity FROM memory_names WHERE project=? AND name=? UNION SELECT entity FROM memory_live_labels WHERE project=? AND name=?`,
      )
      .all(project, name, project, name);
    if (other.some((r) => r.entity !== entityId))
      invalid('Name already bound', 'AMBIGUOUS_ENTITY');
    const args = [
      project,
      entityId,
      name,
      action,
      knowledgeId,
      revision,
      evidenceId,
    ];
    db.prepare(
      'INSERT OR IGNORE INTO memory_entity_labels(project,entity,name,action,knowledge,revision,evidence) VALUES(?,?,?,?,?,?,?)',
    ).run(...args);
    if (
      !db
        .prepare(
          'SELECT 1 FROM memory_live_labels WHERE project=? AND entity=? AND name=? AND action=? AND knowledge=? AND revision=? AND evidence=?',
        )
        .get(...args)
    )
      invalid('Label requires unconditional, unflagged support');
    db.exec(dryRun ? 'ROLLBACK' : 'COMMIT');
    return {
      ok: true,
      data: {
        entityId,
        original: source.name,
        name,
        action,
        knowledgeId,
        revision,
        evidenceId,
        dryRun,
      },
    };
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
}
function resolve(db, project, name, type) {
  const matches = db
    .prepare(
      `SELECT id entity FROM memory_entities WHERE project=? AND (? IS NULL OR type=? COLLATE NOCASE) AND id IN (
      SELECT entity FROM memory_names WHERE project=? AND name=? UNION SELECT entity FROM memory_live_labels WHERE project=? AND name=?)`,
    )
    .all(project, type, type, project, name, project, name);
  if (matches.length > 1) invalid('Ambiguous entity', 'AMBIGUOUS_ENTITY');
  if (matches.length) return matches[0].entity;
  const id = db
    .prepare('INSERT INTO memory_entities(project,name,type) VALUES(?,?,?)')
    .run(project, name, type).lastInsertRowid;
  db.prepare('INSERT INTO memory_names VALUES(?,?,?)').run(project, name, id);
  return id;
}
function put(db, project, f) {
  const source = resolve(db, project, f.source, f.sourceType ?? null),
    target = resolve(db, project, f.target, f.targetType ?? null);
  if (source === target) invalid('Ambiguous self reference');
  const now = Math.max(
    Date.now(),
    db
      .prepare(
        'SELECT coalesce(max(recorded),0)+1 AS next FROM memory_edges WHERE project=?',
      )
      .get(project).next,
  );
  const insert = db.prepare(
    `INSERT INTO memory_edges(project,identity,source,target,predicate,custom,qualifiers,fact,start,end,recorded,first_seen,predecessor) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  );
  const { predicate, custom, qualifiers: q, fact, start, end, prior } = f;
  if (prior) {
    if (!singleValue(predicate, custom, JSON.parse(q)))
      invalid('Not an exclusive configuration', 'NON_EXCLUSIVE');
    const current = db.prepare(priorSQL(prior.id, project)).get();
    if (
      JSON.stringify(current) !== JSON.stringify(prior) ||
      source !== prior.source ||
      start < (prior.start ?? prior.first_seen) ||
      (prior.end != null &&
        (end == null || end > prior.end || start >= prior.end))
    )
      invalid('Stale predecessor', 'STALE_EDGE');
    db.prepare('UPDATE memory_edges SET closed=? WHERE id=?').run(
      now,
      prior.id,
    );
    function retain(a, b) {
      const id = insert.run(
        project,
        prior.identity,
        source,
        prior.target,
        predicate,
        custom,
        q,
        prior.fact,
        a,
        b,
        now,
        prior.first_seen,
        prior.id,
      ).lastInsertRowid;
      db.prepare(
        'INSERT INTO memory_links(edge,knowledge,revision,evidence) SELECT ?,knowledge,revision,evidence FROM memory_links WHERE edge=?',
      ).run(id, prior.id);
    }
    if (start > (prior.start ?? prior.first_seen)) retain(prior.start, start);
    if (end != null && (prior.end == null || end < prior.end))
      retain(end, prior.end);
  }
  const existing = db
    .prepare(
      `SELECT id FROM memory_edges WHERE project=? AND source=? AND target=? AND predicate=? AND custom IS ? AND qualifiers=? AND fact=? AND start IS ? AND end IS ? AND closed IS NULL`,
    )
    .get(project, source, target, predicate, custom, q, fact, start, end);
  if (existing) return existing.id;
  if (
    singleValue(predicate, custom, JSON.parse(q)) &&
    db
      .prepare(
        `SELECT 1 FROM memory_edges f JOIN memory_links l ON l.edge=f.id JOIN memories m ON m.id=l.knowledge AND m.revision=l.revision AND m.status='active' WHERE f.project=? AND f.source=? AND f.target<>? AND f.predicate=? AND f.custom IS ? AND f.qualifiers=? AND f.closed IS NULL AND (f.end IS NULL OR f.end>?) AND (? IS NULL OR coalesce(f.start,f.first_seen)<?)`,
      )
      .get(
        project,
        source,
        target,
        predicate,
        custom,
        q,
        start ?? now,
        end,
        end,
      )
  )
    invalid('Explicit replacement required', 'EDGE_CONFLICT');
  return insert.run(
    project,
    prior?.identity ?? randomUUID(),
    source,
    target,
    predicate,
    custom,
    q,
    fact,
    start,
    end,
    now,
    now,
    prior?.id ?? null,
  ).lastInsertRowid;
}
function commit(p, proposal, key, receipt, approved) {
  if (
    !approved &&
    proposal.graph.some((f) => f.prior || f.time === 'uncertain')
  )
    invalid('Approval required', 'APPROVAL_REQUIRED');
  return (db, m) => {
    const replay = db
      .prepare('SELECT edges FROM memory_graph_receipts WHERE request=?')
      .get(key);
    if (replay) {
      receipt.edges = JSON.parse(replay.edges);
      return;
    }
    const project = p.projectId;
    const { uri, digest, excerpt } = proposal.source;
    const support = db
      .prepare(
        `SELECT e.id FROM memory_evidence e JOIN memory_support s ON e.id=s.evidence JOIN memories m ON m.id=s.knowledge AND m.revision=s.revision WHERE e.owner=? AND m.project_id=? AND m.status='active' AND s.knowledge=? AND s.revision=? AND e.uri=? AND e.digest=? AND e.excerpt=?`,
      )
      .get(project, project, m.id, m.revision, uri, digest, excerpt);
    if (!support) invalid('Missing current support', 'EVIDENCE_MISMATCH');
    receipt.edges = proposal.graph.map((f) => {
      const id = put(db, project, f);
      db.prepare(
        `INSERT OR IGNORE INTO memory_links(edge,knowledge,revision,evidence)
        SELECT ?,s.knowledge,s.revision,s.evidence FROM memory_support s JOIN memory_evidence e ON e.id=s.evidence
        WHERE s.knowledge=? AND s.revision=? AND e.owner=? AND instr(e.excerpt,?)>0`,
      ).run(id, m.id, m.revision, project, f.fact);
      return id;
    });
    db.prepare('INSERT INTO memory_graph_receipts VALUES(?,?,?)').run(
      key,
      m.id,
      JSON.stringify(receipt.edges),
    );
  };
}
module.exports = { prepare, commit, instant, normalize, label, put };
