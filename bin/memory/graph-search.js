'use strict';
const { text, MemoryError } = require('./store');
const { eligible, tokens, rank } = require('./retrieval');
const { normalize, instant } = require('./graph');
const { predicates } = require('./formation/graph-contract');
const local = require('./providers/local');
function invalid() {
  throw new MemoryError('INVALID_INPUT', 'Invalid relationship query');
}
function syncFacts(store, scope, result, automatic = false, rebuild = false) {
  if (!store.graph || scope.kind !== 'project' || !result?.data?.model)
    return result;
  const project = scope.projectId,
    model = result.data.model;
  const rows = store.query(
    `SELECT f.id,f.fact FROM memory_edges f LEFT JOIN memory_fact_vectors v ON f.id=v.edge WHERE f.project=${text(project)} AND (${rebuild ? 1 : 0} OR v.model IS NOT ${text(model)}) AND EXISTS (SELECT 1 FROM memory_links l JOIN memories m ON m.id=l.knowledge AND m.revision=l.revision AND m.status='active' WHERE l.edge=f.id) ORDER BY f.id`,
  );
  if (!rows.length) return result;
  const db = new (require('node:sqlite').DatabaseSync)(store.file);
  try {
    db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=500');
    const put = db.prepare(
      'INSERT OR REPLACE INTO memory_fact_vectors SELECT id,?,? FROM memory_edges WHERE project=? AND id=? AND fact=?',
    );
    let count = 0;
    for (let i = 0; i < rows.length; i += 16) {
      const batch = rows.slice(i, i + 16),
        encoded = local.infer(
          'documents',
          undefined,
          batch.map((x) => x.fact),
        );
      if (encoded.model !== model)
        throw new MemoryError('MODEL_CHANGED', 'Fact model changed');
      for (const [j, r] of batch.entries())
        count += put.run(
          model,
          Buffer.from(encoded.values[j].buffer),
          project,
          r.id,
          r.fact,
        ).changes;
      if (automatic) break;
    }
    result.data.factVectors = count;
    if (count < rows.length)
      result.data.skipped = (result.data.skipped || 0) + rows.length - count;
    return result;
  } finally {
    db.close();
  }
}
function validate(input) {
  const { predicate, customPredicate, qualifiers, validAt, knownAt, entityId } =
    input;
  if (predicate !== undefined && !predicates.includes(predicate)) invalid();
  if (
    customPredicate !== undefined &&
    (typeof customPredicate !== 'string' ||
      !/^[A-Z][A-Z0-9_]{0,63}$/.test(customPredicate))
  )
    invalid();
  if (
    entityId !== undefined &&
    (!Number.isSafeInteger(entityId) || entityId < 1)
  )
    invalid();
  if (qualifiers !== undefined) normalize(qualifiers);
  if (validAt !== undefined) instant(validAt);
  if (knownAt !== undefined) {
    if (validAt === undefined) invalid();
    instant(knownAt);
  }
  return [predicate, customPredicate, qualifiers, validAt, entityId].some(
    (x) => x !== undefined,
  );
}
// Global knowledge has no project entity namespace. Derive its graph from
// current structured facts, applicability labels and shared evidence only.
function userGraph(store, input, context, base) {
  const filter = "m.scope='user' AND m.project_id IS NULL";
  const where = eligible(input, filter, context);
  const rows = store.query(`SELECT m.id,m.revision,a.metadata,
    (SELECT json_group_array(s.evidence) FROM memory_support s
     JOIN memory_evidence e ON e.id=s.evidence AND e.owner='user'
     WHERE s.knowledge=m.id AND s.revision=m.revision) AS evidence
    FROM memories m LEFT JOIN memory_attributes a ON a.memory_id=m.id WHERE ${where}`);
  const queries = [input.query,...(input.queries || [])].filter(Boolean)
    .map(q => ` ${tokens(q).join(' ')} `);
  const seeds = new Set(base.items.filter(r=>r.scope.kind==='user').slice(0,5).map(r=>r.id));
  const nodes = new Map(), direct = new Set();
  for (const row of rows) {
    const meta = JSON.parse(row.metadata || '{}');
    function link(kind, value) {
      const label = tokens(value).join(' ');
      if (!label) return;
      if (label.length>1 && queries.some(q=>q.includes(` ${label} `))) direct.add(row.id);
      const key = `${kind}:${label}`;
      if (!nodes.has(key)) nodes.set(key,new Set());
      nodes.get(key).add(row.id);
    }
    if (meta.subject && meta.key && meta.value) {
      link('subject',meta.subject);
      link('property',meta.key);
      link(`value:${meta.key}`,meta.value);
    }
    for (const [dimension,labels] of Object.entries(meta.appliesTo || {})) {
      if (dimension!=='harnesses') for (const label of labels) link(dimension,label);
    }
    for (const id of JSON.parse(row.evidence)) {
      const key = `evidence:${id}`;
      if (!nodes.has(key)) nodes.set(key,new Set());
      nodes.get(key).add(row.id);
    }
  }
  const related = new Set(direct);
  for (const ids of nodes.values()) {
    // Avoid expanding a generic label into the entire user library.
    if (ids.size<2 || ids.size>20) continue;
    if ([...ids].some(id=>seeds.has(id) || direct.has(id))) {
      for (const id of ids) related.add(id);
    }
  }
  if (!related.size) return base;
  // Reuse the ordinary result projection, feedback, evidence and scope checks.
  const found = rank(store,input,[],filter,context,undefined,[...related].slice(0,200));
  const hits = new Map(base.items.map((item,i)=>[item.id,{...item,score:1/(61+i)}]));
  for (const item of found.items) {
    const prior = hits.get(item.id);
    const hit = prior || {...item,reason:'graph',score:0};
    hit.channels = [...(prior?.channels || (prior ? [prior.reason] : [])),'graph'];
    hit.score += (direct.has(item.id) ? 1 : 0.5)/61;
    hits.set(item.id,hit);
  }
  return {...base,items:[...hits.values()].sort((a,b)=>b.score-a.score),
    truncated:base.truncated || related.size>200 || found.truncated};
}
function searchGraph(store, scope, input, context, base, restricted) {
  if (store.graph && !restricted && !input.edgeId && input.search==='hybrid' &&
      (scope.kind==='user' || input.includeUser!==false)) {
    base = userGraph(store,input,context,base);
  }
  if (!store.graph || scope.kind !== 'project')
    return restricted ? { items: [], truncated: false } : base;
  const project = text(scope.projectId),
    db = store.native;
  const known = input.knownAt ? instant(input.knownAt) : null;
  function snapshot() {
    const filter = eligible(
      input,
      `m.project_id=${project} AND m.scope='project'`,
      { tags: { harnesses: ['pi'], ...context?.tags } },
    );
    const when = input.validAt ? instant(input.validAt) : Date.now();
    const time = `${known === null ? 'f.closed IS NULL' : `f.recorded<=${known} AND (f.closed IS NULL OR f.closed>${known})`} AND coalesce(f.start,f.first_seen)<=${when} AND (f.end IS NULL OR f.end>${when})`;
    // Current support authorizes the read. Only project the revision and evidence already observed at knownAt.
    const revision =
      known === null
        ? 'l.revision'
        : `(SELECT max(h.revision) FROM memory_links h WHERE h.edge=l.edge AND h.knowledge=l.knowledge AND h.evidence=l.evidence AND h.observed<=${known})`;
    const sql = `SELECT f.*,s.name AS sourceName,t.name AS targetName,s.type AS sourceType,t.type AS targetType,l.knowledge,${revision} AS revision,e.id AS evidence,e.kind,e.uri,e.digest,e.excerpt FROM memory_edges f
    JOIN memory_entities s ON s.id=f.source JOIN memory_entities t ON t.id=f.target JOIN memory_links l ON l.edge=f.id JOIN memory_evidence e ON e.id=l.evidence AND e.owner=f.project
    JOIN memories m ON m.id=l.knowledge AND m.revision=l.revision LEFT JOIN memory_attributes a ON a.memory_id=m.id
    WHERE f.project=${project} AND ${filter} AND ${time} AND ${revision} IS NOT NULL ORDER BY f.id,l.knowledge,e.id`;
    return { filter, time, rows: store.query(sql) };
  }
  const { filter, time, rows } = snapshot();
  const edges = new Map();
  for (const r of rows) {
    const edge = edges.get(r.id) || {
      ...r,
      refs: [],
      sources: [],
      evidenceIds: [],
    };
    if (
      !edge.refs.some((x) => x.id === r.knowledge && x.revision === r.revision)
    )
      edge.refs.push({ id: r.knowledge, revision: r.revision });
    if (!edge.evidenceIds.includes(r.evidence)) {
      edge.evidenceIds.push(r.evidence);
      edge.sources.push({
        type: r.kind,
        uri: r.uri,
        digest: r.digest,
        ...(input.includeExcerpts ? { excerpt: r.excerpt } : {}),
      });
    }
    edges.set(r.id, edge);
  }
  const stale = new Set(
    store
      .query(
        `SELECT DISTINCT l.knowledge FROM memory_links l JOIN memory_edges f ON f.id=l.edge JOIN memories m ON l.knowledge=m.id AND l.revision=m.revision WHERE f.project=${project} AND NOT (${time}) AND NOT EXISTS(SELECT 1 FROM memory_edges retained JOIN memory_links h ON h.edge=retained.id WHERE h.knowledge=l.knowledge AND h.revision=l.revision AND retained.identity=f.identity AND retained.fact=f.fact AND retained.id IN (SELECT id FROM memory_edges f WHERE ${time}))`,
      )
      .map((x) => x.knowledge),
  );
  const authorized = new Map(
    store
      .query(
        `SELECT m.id,m.revision FROM memories m LEFT JOIN memory_attributes a ON a.memory_id=m.id WHERE ${filter}`,
      )
      .map((r) => [r.id, r.revision]),
  );
  const knowledge = restricted
    ? []
    : base.items.filter(
        (x) =>
          x.scope.kind === 'user' ||
          (authorized.get(x.id) === x.revision && !stale.has(x.id)),
      );
  if (input.includeSources && knowledge.length) {
    const ids = knowledge.map((k) => text(k.id)).join(',');
    const evidence = store.query(
      `SELECT s.knowledge,s.revision,s.evidence FROM memory_support s JOIN memories m ON s.knowledge=m.id AND s.revision=m.revision WHERE s.knowledge IN (${ids}) AND m.project_id=${project}`,
    );
    for (const k of knowledge)
      if (k.scope.kind === 'project')
        k.evidenceIds = evidence
          .filter((r) => r.knowledge === k.id && r.revision === k.revision)
          .map((r) => r.evidence);
  }
  if (knowledge.length) {
    const bound = store.query(
      `SELECT knowledge,dimension,label,entity FROM memory_applicability_entities WHERE knowledge IN (${knowledge.map((x) => text(x.id)).join(',')})`,
    );
    const visible = new Set(
      [...edges.values()].flatMap((e) => [e.source, e.target]),
    );
    for (const item of knowledge) {
      const tags = bound.filter(
        (x) => x.knowledge === item.id && visible.has(x.entity),
      );
      if (tags.length)
        item.entityRefs = tags.map(({ dimension, label, entity }) => ({
          dimension,
          label,
          entityId: entity,
        }));
    }
  }
  if (!edges.size) return { ...base, items: knowledge };
  const labels = input.validAt
    ? []
    : store.query(
        `SELECT entity,name,action FROM memory_live_labels WHERE project=${project} ORDER BY id`,
      );
  const display = new Map(
    labels.filter((x) => x.action === 'rename').map((x) => [x.entity, x.name]),
  );
  const questions = [input.query, ...(input.queries || [])].filter(Boolean),
    terms = [...new Set(questions.flatMap(tokens))].slice(0, 64);
  const hits = new Map();
  function add(id, channel, rank) {
    if (!edges.has(id)) return;
    const hit = hits.get(id) || { score: 0, channels: [] };
    if (!hit.channels.includes(channel)) {
      hit.channels.push(channel);
      hit.score += 1 / (61 + rank);
      hits.set(id, hit);
    }
  }
  if (input.edgeId) add(input.edgeId, 'identity', 0);
  if (terms.length) {
    const match = terms
      .map((x) => {
        const chars = Array.from(x);
        if (/^\p{Script=Han}{2,}$/u.test(x))
          return (
            '"' +
            chars
              .slice(1)
              .map((c, i) => chars[i] + c)
              .join(' ') +
            '"'
          );
        return '"' + x.replaceAll('"', '""') + '"';
      })
      .join(' OR ');
    store
      .query(
        `SELECT rowid AS id FROM memory_fact_fts WHERE memory_fact_fts MATCH ${text(match)} ORDER BY rank`,
      )
      .filter((x) => edges.has(x.id))
      .forEach((r, i) => add(r.id, 'fts5', i));
  }
  if (!db && input.search !== 'fts5' && !base.fallback)
    base.fallback = 'FACT_INDEX_UNAVAILABLE';
  if (
    db &&
    ['hybrid', 'vector', 'rerank'].includes(input.search) &&
    !base.fallback &&
    questions.length
  ) {
    try {
      const batch =
        questions.length === 1
          ? local.infer('query', questions[0])
          : local.infer('queries', undefined, questions);
      const targets = batch.values,
        scores = [];
      const read = db.prepare(
        'SELECT embedding FROM memory_fact_vectors WHERE edge=? AND model=?',
      );
      for (const id of edges.keys()) {
        const blob = read.get(id, batch.model)?.embedding;
        if (blob?.length !== 4096) throw Error('missing vector');
        const v = new Float32Array(blob.slice().buffer);
        const score = Math.max(
          ...targets.map((q) => v.reduce((sum, x, i) => sum + q[i] * x, 0)),
        );
        if (!Number.isFinite(score)) throw Error('invalid vector');
        if (score >= 0.45) scores.push({ id, score });
      }
      scores
        .sort((a, b) => b.score - a.score)
        .slice(0, 20)
        .forEach((r, i) => add(r.id, 'vector', i));
    } catch {
      base.fallback = 'FACT_INDEX_UNAVAILABLE';
    }
  }
  const constraint = normalize(input.qualifiers ?? {});
  const matches = (e) =>
    (!input.predicate || input.predicate === e.predicate) &&
    (!input.customPredicate || input.customPredicate === e.custom) &&
    Object.entries(constraint).every(
      ([k, v]) => JSON.parse(e.qualifiers)[k] === v,
    );
  const explicit = input.predicate || input.customPredicate || input.qualifiers;
  let frontier = new Set(input.entityId ? [input.entityId] : []);
  const lower = questions.join(' ').toLowerCase();
  if (!input.entityId) {
    for (const label of labels)
      if (lower.includes(label.name.toLowerCase())) frontier.add(label.entity);
    for (const row of store.query(
      `SELECT name,entity FROM memory_names WHERE project=${project}`,
    )) {
      if (lower.includes(row.name.toLowerCase())) frontier.add(row.entity);
    }
  }
  for (const e of edges.values()) {
    if (!input.entityId) {
      if (explicit && matches(e)) add(e.id, 'constraint', 0);
      if (e.refs.some((r) => knowledge.slice(0, 5).some((k) => k.id === r.id)))
        add(e.id, 'knowledge', 0);
    }
  }
  if (!frontier.size && !explicit) {
    for (const [id] of [...hits]
      .sort((a, b) => b[1].score - a[1].score)
      .slice(0, 3)) {
      const e = edges.get(id);
      frontier.add(e.source);
      frontier.add(e.target);
    }
  }
  for (let hop = 1; hop <= 2 && frontier.size; hop++) {
    const next = new Set();
    for (const e of edges.values())
      if (frontier.has(e.source) || frontier.has(e.target)) {
        add(e.id, 'graph', hop);
        next.add(e.source);
        next.add(e.target);
      }
    frontier = next;
  }
  const items = knowledge.map((item, i) => ({ ...item, score: 1 / (61 + i) }));
  for (const [id, hit] of hits) {
    const e = edges.get(id);
    if (
      (input.edgeId && id !== input.edgeId) ||
      !matches(e) ||
      (input.entityId && !hit.channels.includes('graph'))
    )
      continue;
    const item = {
      id: 'edge:' + id,
      edgeId: id,
      identity: e.identity,
      scope: { kind: 'project', projectId: e.project },
      sourceType: e.sourceType,
      targetType: e.targetType,
      sourceId: e.source,
      targetId: e.target,
      source: display.get(e.source) ?? e.sourceName,
      target: display.get(e.target) ?? e.targetName,
      predicate: e.predicate,
      customPredicate: e.custom,
      qualifiers: JSON.parse(e.qualifiers),
      content: e.fact,
      validFrom: e.start,
      validUntil: e.end,
      recordedAt: e.recorded,
      supersededAt: known === null ? e.closed : null,
      predecessorId: e.predecessor,
      knowledgeRefs: e.refs,
      evidenceIds: e.evidenceIds,
      sourceCount: e.sources.length,
      ...(input.includeSources ? { sources: e.sources } : {}),
      reason: 'relationship',
      ...hit,
    };
    const duplicate = items.findIndex(
      (k) =>
        !k.edgeId &&
        k.content === item.content &&
        e.refs.some((r) => r.id === k.id) &&
        k.sourceCount === item.sourceCount,
    );
    if (duplicate >= 0) {
      const original = items.splice(duplicate, 1)[0];
      item.knowledge = {
        id: original.id,
        revision: original.revision,
        entityRefs: original.entityRefs,
        metadata: original.metadata,
        applicability: original.applicability,
        warnings: original.warnings,
      };
    }
    items.push(item);
  }
  // Reject any concurrent change of authority or temporal eligibility during inference.
  if (JSON.stringify(snapshot().rows) !== JSON.stringify(rows))
    throw new MemoryError('STORE_BUSY', 'Relationship snapshot changed');
  return { ...base, items: items.sort((a, b) => b.score - a.score) };
}
module.exports = { searchGraph, syncFacts, validate };
