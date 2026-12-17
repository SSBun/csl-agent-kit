'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const lpg = require('../../bin/experimental/sqlite-lpg'),
  bt = require('../../bin/experimental/bitemporal'),
  { runMemory } = require('../../bin/memory/core');
const hash = (f) =>
  require('node:crypto')
    .createHash('sha256')
    .update(fs.readFileSync(path.resolve(__dirname, f)))
    .digest('hex');
const lock = Object.fromEntries(
  [
    'temporal-graph.js',
    'temporal-graph-design.json',
    '../../bin/experimental/bitemporal.js',
    '../../bin/experimental/bitemporal.sql',
    '../../bin/experimental/temporal-cli.js',
    ...Object.keys(require('./lpg-release.json')).filter((x) =>
      x.startsWith('../../bin/'),
    ),
  ].map((f) => [f, hash(f)]),
);
const jan = '2026-01-01T00:00:00.000Z',
  change = '2026-06-01T00:00:00.000Z',
  before = '2026-05-31T23:59:59.999Z',
  late = '2026-06-10T00:00:00.000Z',
  mid = '2026-06-05T00:00:00.000Z',
  now = '2026-07-01T00:00:00.000Z';
const measure = (fn) => {
  const t = performance.now(),
    value = fn();
  return { value, ms: performance.now() - t };
};
function setup(root, arm) {
  const workspace = path.join(root, arm),
    home = path.join(workspace, 'private'),
    file = path.join(home, 'memory/memory.sqlite');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  (arm === 'B1' ? lpg : bt).create(file);
  const call = (op, input = {}) => {
    process.env.CSL_AGENT_KIT_HOME = home;
    const res = runMemory(op, input, { workspace });
    assert(res.ok, JSON.stringify(res.error));
    return res.data;
  };
  const project = call('init').projectId,
    db = new DatabaseSync(file);
  let clock = Date.parse(jan);
  const graph = arm === 'BT' ? bt.open(file, project, () => clock) : null;
  const base = db.prepare(
    `SELECT json_extract(a.metadata,'$.value') target FROM memories m JOIN memory_attributes a ON a.memory_id=m.id WHERE m.scope='project' AND m.project_id=? AND m.status='active' AND json_extract(a.metadata,'$.subject')=? AND json_extract(a.metadata,'$.key')='DEFAULT_DATABASE' AND json_extract(a.metadata,'$.validFrom')<=? AND coalesce(json_extract(a.metadata,'$.validUntil'),'Z')>? AND NOT EXISTS(SELECT 1 FROM memory_feedback WHERE memory_id=m.id AND revision=m.revision AND kind IN ('incorrect','outdated'))`,
  );
  function add(source, target, from, until, relation = 'DEFAULT_DATABASE') {
    const fact = `${source} ${relation} ${target}`,
      key = fact + '-' + from;
    const metadata = {
      kind: 'fact',
      subject: source,
      key: relation,
      value: target,
      ...(from ? { validFrom: from } : {}),
      ...(until ? { validUntil: until } : {}),
    };
    const memory = call('remember', {
      content: fact,
      metadata,
      basis: 'observed',
      sources: [{ type: 'task', uri: key }],
      idempotencyKey: key,
    }).memory;
    return {
      source,
      target,
      relation,
      fact,
      knowledgeId: memory.id,
      revision: 1,
      evidence: key,
      idempotencyKey: key,
      validFrom: from,
      validUntil: until,
    };
  }
  return {
    arm,
    project,
    graph,
    db,
    file,
    add,
    call,
    set: (t) => (clock = Date.parse(t)),
    read: (source, at) =>
      base.all(project, source, at, at).map((r) => r.target),
    close() {
      graph?.close();
      db.close();
    },
  };
}
function boundaries(s) {
  const { graph: g, add, project, file, call, db } = s;
  const src = 'Canary';
  const input = add(src, 'Alpha', jan);
  const edge = g.put(input);
  assert.equal(g.put(input), edge);
  const alt = add(src, 'Beta', change);
  assert.throws(() => g.put(alt), /replacement/);
  assert.throws(() => g.put({ ...alt, evidence: 'forged' }), /evidence/);
  assert.throws(() => g.put({ ...alt, revision: 2 }), /evidence/);
  assert.throws(() => g.put({ ...alt, validFrom: '2026-02-30T00:00:00Z' }));
  assert.throws(() => g.put({ ...alt, replace: edge, purpose: 'other' }));
  const until = '2026-06-20T00:00:00Z';
  const fix = { ...alt, replace: edge, validUntil: until };
  db.exec(
    "CREATE TRIGGER injected BEFORE INSERT ON fact_edges BEGIN SELECT RAISE(ABORT,'fault'); END",
  );
  assert.throws(() => g.put(fix), /fault/);
  db.exec('DROP TRIGGER injected');
  assert.equal(g.read({ source: src, mode: 'timeline' }).items.length, 1);
  g.put(fix);
  assert.throws(() => g.put({ ...fix, idempotencyKey: 'stale' }), /Stale/);
  const hist = { mode: 'historical', source: src, validAt: mid };
  assert.equal(g.read(hist).items[0].target, 'Beta');
  assert.equal(g.read({ ...hist, validAt: until }).items[0].target, 'Alpha');
  const b = add('Beta', 'Gamma', change, null, 'USES');
  g.put(b);
  assert.deepEqual(
    g.read({ ...hist, depth: 2 }).items.map((x) => x.target),
    ['Beta', 'Gamma'],
  );
  assert.deepEqual(
    g.read({ source: src, depth: 2 }).items.map((x) => x.target),
    ['Alpha'],
  );
  const multi = add('Beta', 'Delta', jan, null, 'USES');
  g.put(multi);
  assert.equal(g.read({ source: 'Beta' }).items.length, 2);
  const future = add('Next', 'Future', '2027-01-01T00:00:00Z');
  g.put(future);
  assert(!g.read({ source: 'Next' }).items.length);
  const unknown = add('Undated', 'Unknown', null);
  g.put(unknown);
  assert(!g.read({ ...hist, source: 'Undated' }).items.length);
  const foreign = bt.open(file, 'other');
  try {
    assert(!foreign.read({ mode: 'timeline' }).items.length);
    assert.throws(() => foreign.put(input));
  } finally {
    foreign.close();
  }
  const modes = {};
  for (const search of ['fts5', 'vector', 'hybrid']) {
    const result = g.read({ ...hist, query: alt.fact, search });
    assert(!result.fallback, result.fallback);
    assert.deepEqual(
      result.items.map((x) => x.target),
      ['Beta'],
    );
    modes[search] = result.items[0].target;
  }
  const socket = process.env.CSL_MEMORY_SOCKET;
  process.env.CSL_MEMORY_SOCKET = path.join(path.dirname(file), 'absent.sock');
  const degraded = g.read({ ...hist, query: alt.fact, search: 'hybrid' });
  process.env.CSL_MEMORY_SOCKET = socket;
  assert(degraded.fallback);
  assert.equal(degraded.items[0].target, 'Beta');
  call('forget', {
    id: alt.knowledgeId,
    mode: 'retract',
    reason: 'fixture',
    expectedRevision: 1,
    idempotencyKey: 'retire',
  });
  assert(!g.read(hist).items.length);
  call('forget', {
    id: alt.knowledgeId,
    mode: 'purge',
    reason: 'fixture',
    expectedRevision: 2,
    idempotencyKey: 'purge',
  });
  assert.equal(
    db
      .prepare('SELECT count(*) n FROM fact_edges WHERE knowledge=?')
      .get(alt.knowledgeId).n,
    0,
  );
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  return { modes, fallback: degraded.fallback, checks: 'passed' };
}
function collect(n, emit) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'temporal-graph-')),
    stores = [];
  try {
    for (const arm of ['B1', 'BT']) stores.push(setup(root, arm));
    const [base, s] = stores,
      g = s.graph,
      objects = Array.from({ length: n }, (_, i) => `Tenant${i}`),
      edges = [];
    const writes = {};
    for (const t of stores) {
      writes[t.arm] = objects.map(
        (name) =>
          measure(() => {
            const old = t.add(name, 'SQLite', jan, t.graph ? null : change),
              next = t.add(name, 'PostgreSQL', change);
            if (t.graph) edges.push([g.put(old), next]);
          }).ms,
      );
    }
    s.set(late);
    writes.correct = edges.map(
      ([replace, item]) => measure(() => g.put({ ...item, replace })).ms,
    );
    s.set(now);
    const bytes = {};
    for (const t of stores) {
      t.db.exec('VACUUM');
      bytes[t.arm] = fs.statSync(t.file).size;
    }
    emit({ writes, bytes });
    for (const source of objects.slice(0, 4)) {
      base.read(source, now);
      g.read({ source });
    }
    for (const [i, source] of objects.entries()) {
      const row = { source };
      for (const arm of i % 2 ? ['BT', 'B1'] : ['B1', 'BT'])
        row[arm] = measure(() =>
          arm === 'BT'
            ? g
                .read({ source, relation: 'DEFAULT_DATABASE' })
                .items.map((x) => x.target)
            : base.read(source, now),
        );
      row.before = measure(() =>
        g
          .read({ source, mode: 'historical', validAt: before })
          .items.map((x) => x.target),
      );
      row.change = measure(() =>
        g
          .read({ source, mode: 'historical', validAt: change })
          .items.map((x) => x.target),
      );
      row.known = measure(() =>
        g
          .read({ source, mode: 'as-known-at', validAt: mid, knownAt: mid })
          .items.map((x) => [x.target, x.supersededAt]),
      );
      row.learned = measure(() =>
        g
          .read({
            source,
            mode: 'as-known-at',
            validAt: mid,
            knownAt: new Date(Date.parse(late) + i).toISOString(),
          })
          .items.map((x) => x.target),
      );
      row.timeline = measure(() =>
        g
          .read({ source, mode: 'timeline' })
          .items.map((x) => [x.target, x.validUntil, x.supersededAt]),
      );
      row.singleAxis = base.read(source, mid);
      emit(row);
    }
    emit({ boundaries: boundaries(s) });
  } finally {
    stores.forEach((s) => s.close());
    fs.rmSync(root, { recursive: true, force: true });
  }
}
function qs(a) {
  a = [...a].sort((x, y) => x - y);
  return [0.5, 0.95].map((q) => +a[Math.ceil(a.length * q) - 1].toFixed(4));
}
function score(file) {
  const [head, stats, ...rows] = fs
    .readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map(JSON.parse);
  assert.deepEqual(head.lock, lock);
  const end = rows.pop();
  assert.equal(end.boundaries.checks, 'passed');
  assert.equal(rows.length, head.n);
  const out = {};
  for (const k of [
    'B1',
    'BT',
    'before',
    'change',
    'known',
    'learned',
    'timeline',
  ]) {
    let success = 0;
    rows.forEach((row, i) => {
      assert.equal(row.source, `Tenant${i}`);
      const tick = new Date(Date.parse(late) + i).toISOString();
      const wanted =
        k === 'before'
          ? ['SQLite']
          : k === 'known'
            ? [['SQLite', null]]
            : k === 'timeline'
              ? [
                  ['SQLite', null, tick],
                  ['SQLite', change, null],
                  ['PostgreSQL', null, null],
                ]
              : ['PostgreSQL'];
      success += Number(
        JSON.stringify(row[k].value) === JSON.stringify(wanted),
      );
    });
    out[k] = { success, ms: qs(rows.map((r) => r[k].ms)) };
  }
  console.log(
    JSON.stringify({
      n: head.n,
      out,
      bytes: stats.bytes,
      writes: Object.fromEntries(
        Object.entries(stats.writes).map(([k, a]) => [k, qs(a)]),
      ),
      singleAxisWrong: rows.filter((r) => r.singleAxis.join() !== 'SQLite')
        .length,
      ...end,
    }),
  );
}
const [mode, file] = process.argv.slice(2);
if (mode === 'score') score(file);
else {
  assert(['dev', 'final'].includes(mode) && process.env.CSL_MEMORY_SOCKET);
  for (const key of Object.keys(process.env))
    if (key.startsWith('GIT_')) delete process.env[key];
  const n = mode === 'dev' ? 4 : 128;
  if (mode === 'final')
    assert.deepEqual(require('./temporal-graph-release.json'), lock);
  fs.writeFileSync(
    file,
    JSON.stringify({ lock, n, node: process.version }) + '\n',
    { flag: 'wx' },
  );
  collect(n, (row) => fs.appendFileSync(file, JSON.stringify(row) + '\n'));
  score(file);
  if (mode === 'dev')
    fs.writeFileSync(
      path.join(__dirname, 'temporal-graph-release.json'),
      JSON.stringify(lock, null, 2) + '\n',
      { flag: 'wx' },
    );
}
