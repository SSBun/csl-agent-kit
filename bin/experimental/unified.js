'use strict';
const fs = require('node:fs'),
  path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { runMemory } = require('../memory/core');
const { infer } = require('../memory/providers/local');
const { atomic } = require('../memory/formation/queue');
const projects = require('../memory/projects');
const bt = require('./bitemporal');
function check(ok, msg = 'Invalid request') {
  if (!ok) throw Error(msg);
}
function fields(x, keys) {
  check(
    x &&
      typeof x === 'object' &&
      !Array.isArray(x) &&
      Object.keys(x).every((k) => keys.includes(k)),
  );
}
function instant(s) {
  check(
    typeof s === 'string' &&
      /^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(
        s,
      ) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s.slice(0, 10)).toISOString().startsWith(s.slice(0, 10)),
    'Invalid time',
  );
  return Date.parse(s);
}
function init(root) {
  fs.mkdirSync(root, { mode: 0o700 });
  try {
    root = fs.realpathSync(root);
    check(projects.locate(root).root === root, 'Choose a separate workspace');
    const home = (process.env.CSL_AGENT_KIT_HOME = path.join(root, 'private'));
    fs.mkdirSync(path.join(home, 'memory'), { recursive: true, mode: 0o700 });
    const file = path.join(home, 'memory/memory.sqlite');
    fs.closeSync(fs.openSync(file, 'wx', 0o600));
    const db = new DatabaseSync(file);
    try {
      for (const f of ['../memory/schema.sql', './unified.sql'])
        db.exec(fs.readFileSync(require.resolve(f), 'utf8'));
    } finally {
      db.close();
    }
    const { projectId } = runMemory('init', {}, { workspace: root }).data;
    check(projects.readProject(projects.locate(root)).projectId === projectId);
    fs.writeFileSync(
      path.join(root, 'temporal-project.json'),
      JSON.stringify({ projectId, format: 'unified_v1' }),
      { flag: 'wx' },
    );
    return { projectId };
  } catch (e) {
    fs.rmSync(root, { recursive: true, force: true });
    throw e;
  }
}
function open(root, clock = Date.now) {
  root = fs.realpathSync(root);
  const home = path.join(root, 'private'),
    file = path.join(home, 'memory/memory.sqlite');
  const { projectId: project, format } = JSON.parse(
    fs.readFileSync(path.join(root, 'temporal-project.json'), 'utf8'),
  );
  check(
    format === 'unified_v1' &&
      fs.realpathSync(file) === file &&
      projects.readProject(projects.locate(root)).projectId === project,
    'Project binding changed',
  );
  process.env.CSL_AGENT_KIT_HOME = home;
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000');
  const sql = (s) => db.prepare(s);
  if (!sql('SELECT 1 FROM projects WHERE id=?').get(project)) {
    db.close();
    throw Error('Unknown project');
  }
  function core(op, input) {
    check(
      process.env.CSL_AGENT_KIT_HOME === home && !Object.hasOwn(input, 'scope'),
    );
    const r = runMemory(op, input, { workspace: root });
    if (!r.ok) throw Error(r.error.code);
    return r.data;
  }
  function link(x) {
    fields(x, ['knowledgeId', 'revision', 'edgeId', 'evidenceId']);
    return atomic(db, () => {
      const row = sql(
        `SELECT 1 FROM fact_edges f JOIN memories m ON m.project_id=f.project JOIN memories a ON a.id=f.knowledge AND a.revision=f.revision WHERE f.project=? AND f.id=? AND f.superseded_at IS NULL AND m.id=? AND m.revision=? AND m.status='active' AND a.status='active'`,
      ).get(project, x.edgeId, x.knowledgeId, x.revision);
      check(row, 'Stale link');
      sql('INSERT OR IGNORE INTO relationship_evidence VALUES(?,?,?,?)').run(
        x.edgeId,
        x.knowledgeId,
        x.revision,
        x.evidenceId,
      );
      return { linked: true };
    });
  }
  function index() {
    const knowledge = core('reindex', {});
    const rows = sql(
      `SELECT f.id,f.fact FROM fact_edges f JOIN memories m ON m.id=f.knowledge AND m.revision=f.revision WHERE f.project=? AND m.status='active' ORDER BY f.id`,
    ).all(project);
    const vectors = [];
    let model;
    for (let i = 0; i < rows.length; i += 16) {
      const batch = rows.slice(i, i + 16),
        out = infer(
          'documents',
          undefined,
          batch.map((r) => r.fact),
          120000,
        );
      check(!model || model === out.model, 'Model changed');
      model = out.model;
      out.values.forEach((v, j) =>
        vectors.push([batch[j].id, model, Buffer.from(v.buffer)]),
      );
    }
    atomic(db, () => {
      const insert = sql(
        'INSERT OR REPLACE INTO fact_vectors SELECT id,?,? FROM fact_edges WHERE id=? AND project=?',
      );
      for (const [id, m, v] of vectors)
        check(insert.run(m, v, id, project).changes === 1, 'Stale fact');
    });
    return { knowledge, facts: rows.length, model };
  }
  const version = () => sql('PRAGMA data_version').get().data_version;
  function retrieve(q) {
    fields(q, [
      'query',
      'source',
      'depth',
      'validAt',
      'knownAt',
      'limit',
      'search',
      'harness',
      'maxBytes',
      'maxChars',
      'graph',
      'includeEvidence',
    ]);
    const {
      query,
      source,
      depth = 2,
      limit = 15,
      search = 'hybrid',
      harness = 'pi',
      maxBytes = 40960,
      maxChars = 10000,
      graph = true,
      includeEvidence = false,
    } = q;
    check(
      typeof query === 'string' &&
        query.trim() &&
        query.length <= 1000 &&
        typeof graph === 'boolean' &&
        typeof includeEvidence === 'boolean' &&
        ['hybrid', 'fts5'].includes(search) &&
        [1, 2].includes(depth) &&
        typeof harness === 'string' &&
        harness.trim() &&
        harness.length <= 80,
    );
    check(
      source === undefined || (typeof source === 'string' && source.trim()),
    );
    for (const [v, max] of [
      [limit, 50],
      [maxBytes, 1048576],
      [maxChars, 100000],
    ])
      check(Number.isSafeInteger(v) && v > 0 && v <= max);
    const terms = query.match(/[\p{L}\p{N}_]+/gu);
    check(terms && terms.length <= 64);
    const history = q.validAt !== undefined,
      stamp = version();
    const now = Math.max(
        clock(),
        sql('SELECT tick FROM fact_clock WHERE project=?').get(project)?.tick ||
          0,
      ),
      valid = history ? instant(q.validAt) : now,
      known = q.knownAt === undefined ? now : instant(q.knownAt);
    check(
      known <= now && (history || q.knownAt === undefined),
      'Expected validAt and nonfuture knownAt',
    );
    const knowledge = history
      ? { items: [] }
      : core('retrieve', {
          query,
          includeUser: false,
          search,
          context: { harnesses: [harness] },
          budget: { maxItems: 50, maxChars: 100000, maxOutputBytes: 1048576 },
        });
    const rows =
      sql(`SELECT f.id,f.source sourceId,f.target targetId,s.name source,t.name target,f.relation,f.purpose,f.fact content,f.knowledge knowledgeId,f.revision,f.valid_from validFrom,f.valid_until validUntil,f.recorded_at recordedAt,
 v.model,v.embedding FROM fact_edges f JOIN entities s ON s.id=f.source JOIN entities t ON t.id=f.target LEFT JOIN fact_vectors v ON v.edge=f.id
 JOIN memories m ON m.id=f.knowledge AND m.revision=f.revision AND m.project_id=f.project LEFT JOIN memory_attributes a ON a.memory_id=m.id
 WHERE f.project=? AND m.status='active' AND f.recorded_at<=? AND (f.superseded_at IS NULL OR ?<f.superseded_at)
 AND coalesce(f.valid_from,(
   -- Unchanged leading fragments retain the original observation floor. A new
   -- recording time is still required for each correction in system time.
   WITH RECURSIVE lineage(id,predecessor,observed) AS (
     SELECT f.id,f.predecessor,f.recorded_at
     UNION ALL
     SELECT p.id,p.predecessor,p.recorded_at FROM fact_edges p JOIN lineage l ON p.id=l.predecessor
     WHERE p.id<l.id AND p.project=f.project AND p.knowledge=f.knowledge AND p.revision=f.revision
       AND p.source=f.source AND p.target=f.target AND p.relation=f.relation AND p.purpose=f.purpose
       AND p.fact=f.fact AND p.valid_from IS NULL
   ) SELECT min(observed) FROM lineage
 ))<=? AND (f.valid_until IS NULL OR ?<f.valid_until)
 AND coalesce(a.metadata->>'validFrom','')<=? AND coalesce(a.metadata->>'validUntil','Z')>?
 AND NOT EXISTS (SELECT 1 FROM memory_feedback b WHERE b.memory_id=m.id AND b.revision=m.revision AND b.kind IN ('outdated','incorrect'))
 AND (json_type(a.metadata,'$.appliesTo.harnesses') IS NULL OR EXISTS(SELECT 1 FROM json_each(a.metadata,'$.appliesTo.harnesses') WHERE value=?)) ORDER BY f.id`).all(
        project,
        known,
        known,
        valid,
        valid,
        ...Array(2).fill(new Date(valid).toISOString()),
        harness.trim().normalize('NFKC').toLowerCase(),
      );
    const eligible = new Map(rows.map((r) => [r.id, r]));
    const lexical = sql(
      'SELECT rowid id FROM fact_fts WHERE fact_fts MATCH ? ORDER BY rank,rowid',
    )
      .all(terms.map((t) => `"${t}"`).join(' AND '))
      .map((x) => eligible.get(x.id))
      .filter(Boolean);
    let semantic = [],
      fallback = knowledge.fallback;
    if (search === 'hybrid' && rows.length) {
      try {
        const {
          model,
          values: [v],
        } = infer('query', query);
        const hits = rows.map((row) => {
          if (row.model !== model || row.embedding?.length !== v.byteLength)
            throw Error('Stale vectors');
          const d = new Float32Array(
            row.embedding.buffer,
            row.embedding.byteOffset,
            v.length,
          );
          const score = v.reduce((sum, value, i) => sum + value * d[i], 0);
          check(Number.isFinite(score));
          return { row, score };
        });
        semantic = hits
          .filter((x) => x.score >= 0.45)
          .sort((a, b) => b.score - a.score)
          .slice(0, 20)
          .map((x) => x.row);
      } catch (e) {
        fallback = e.code || 'FACT_INDEX_STALE';
      }
    }
    const outgoing = [],
      second = [];
    if (graph) {
      const names = new Set(
        (source ? [source] : terms).map((x) => x.toLowerCase()),
      );
      for (const row of rows)
        if (names.has(row.source.toLowerCase())) outgoing.push(row);
      if (depth === 2) {
        const hops = new Map(outgoing.map((x) => [x.targetId, x.id]));
        for (const row of rows)
          if (hops.has(row.sourceId) && !outgoing.includes(row)) {
            row.via = hops.get(row.sourceId);
            second.push(row);
          }
      }
    }
    const scores = new Map();
    function add(key, item, channel, i) {
      let r = scores.get(key);
      if (!r) {
        r = { item, channels: [], score: 0 };
        scores.set(key, r);
      }
      r.channels.push(channel);
      r.score += 1 / (61 + i);
    }
    for (const [channel, list] of [
      ['graph', [...outgoing, ...second]],
      ['fact_fts', lexical],
      ['fact_vector', semantic],
    ])
      list.forEach((x, i) => add('f' + x.id, x, channel, i));
    const identity = sql(
      'SELECT DISTINCT edge FROM knowledge_relationships WHERE knowledge=?',
    );
    const links = sql(
      'SELECT edge FROM knowledge_relationships WHERE knowledge=? AND revision=?',
    );
    const ke = sql(
      'SELECT evidence_id id FROM knowledge_evidence WHERE knowledge=? AND revision=? ORDER BY evidence_id',
    );
    for (const [i, k] of knowledge.items.entries()) {
      const linked = links.all(k.id, k.revision);
      const active = linked.filter((x) => eligible.has(x.edge));
      // Every assertion needs an eligible segment, including facts replaced at their original start.
      const current = sql(
        `SELECT DISTINCT f.source,f.relation,f.target,f.purpose,f.fact FROM knowledge_relationships k JOIN fact_edges f ON f.id=k.edge WHERE k.knowledge=? AND k.revision=?`,
      ).all(k.id, k.revision);
      if (!linked.length && identity.get(k.id)) continue;
      if (
        linked.length &&
        (!active.length ||
          current.some(
            (f) =>
              !active.some((x) => {
                const r = eligible.get(x.edge);
                return (
                  r.sourceId === f.source &&
                  r.targetId === f.target &&
                  r.relation === f.relation &&
                  r.purpose === f.purpose &&
                  r.content === f.fact
                );
              }),
          ))
      )
        continue;
      // Promote matching assertions from a Knowledge hit even when their standalone text misses the query.
      for (const { edge } of active) {
        const fact = eligible.get(edge);
        if (!scores.has('f' + edge)) add('f' + edge, fact, 'linked', i);
      }
      if (
        active.length === 1 &&
        eligible.get(active[0].edge).content === k.content &&
        eligible.get(active[0].edge).knowledgeId === k.id &&
        !k.applicability
      ) {
        add('f' + active[0].edge, eligible.get(active[0].edge), 'knowledge', i);
        continue;
      }
      add(
        'k' + k.id,
        {
          type: 'knowledge',
          id: k.id,
          content: k.content,
          revision: k.revision,
          applicability: k.applicability,
          temporalMatch: linked.length ? 'current' : 'unlinked',
          evidenceIds: ke.all(k.id, k.revision).map((x) => x.id),
        },
        'knowledge',
        i,
      );
    }
    const evidence =
      sql(`SELECT DISTINCT r.evidence_id id FROM relationship_evidence r JOIN memories m ON m.id=r.knowledge AND m.revision=r.revision LEFT JOIN memory_attributes a ON a.memory_id=m.id
 WHERE r.edge=? AND m.project_id=? AND m.status='active' AND (?=0 OR r.knowledge=?)
 AND coalesce(a.metadata->>'validFrom','')<=? AND coalesce(a.metadata->>'validUntil','Z')>?
 AND NOT EXISTS (SELECT 1 FROM memory_feedback b WHERE b.memory_id=m.id AND b.revision=m.revision AND b.kind IN ('outdated','incorrect'))
 AND (json_type(a.metadata,'$.appliesTo.harnesses') IS NULL OR EXISTS(SELECT 1 FROM json_each(a.metadata,'$.appliesTo.harnesses') WHERE value=?)) ORDER BY id`);
    const ranked = [...scores.values()].sort((a, b) => b.score - a.score);
    const items = ranked.map(({ item, channels }) => {
      if (item.type) return { ...item, channels };
      const { model, embedding, ...fact } = item;
      for (const k of ['validFrom', 'validUntil', 'recordedAt'])
        if (fact[k] != null) fact[k] = new Date(fact[k]).toISOString();
      return {
        type: 'relationship',
        ...fact,
        channels,
        evidenceIds: evidence
          .all(
            item.id,
            project,
            +history,
            item.knowledgeId,
            ...Array(2).fill(new Date(valid).toISOString()),
            harness.trim().normalize('NFKC').toLowerCase(),
          )
          .map((x) => x.id),
      };
    });
    if (includeEvidence) {
      const get = sql(
        'SELECT id,kind,uri,digest,excerpt FROM evidence WHERE project=? AND id=?',
      );
      for (const item of items)
        item.evidence = item.evidenceIds.map((id) => get.get(project, id));
    }
    check(stamp === version(), 'Concurrent change, retry');
    return require('../memory/retrieval').pack(
      {
        items,
        search: history ? 'temporal-facts' : 'unified',
        fallback,
        truncated: !!knowledge.truncated,
      },
      limit,
      maxChars,
      maxBytes,
    ).data;
  }
  return {
    retrieve,
    index,
    link,
    remember: (x) => core('remember', x),
    put: (x) => ({
      edgeId: atomic(db, () => bt.bind(db, project, clock).put(x)),
    }),
    close: () => db.close(),
  };
}
module.exports = { init, open };
