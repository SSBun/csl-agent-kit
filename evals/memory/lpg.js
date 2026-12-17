'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const old = require('../../bin/experimental/memory-graph'),
  lpg = require('../../bin/experimental/sqlite-lpg');
const groups = require('./graph-cases'),
  design = require('./graph-design.json');
const { search } = require('../../bin/memory/retrieval'),
  { plan } = require('../../bin/memory/knowledge');
const { rebuild } = require('../../bin/memory/providers/local');
const hash = (f) =>
  require('node:crypto')
    .createHash('sha256')
    .update(fs.readFileSync(path.resolve(__dirname, f)))
    .digest('hex');
const lock = Object.fromEntries(
  [
    ...new Set([
      ...Object.keys(require('./graph-release.json')),
      '../../bin/experimental/memory-graph.js',
      '../../bin/experimental/sqlite-lpg.sql',
      '../../bin/experimental/sqlite-lpg.js',
      'lpg.js',
      'lpg-design.json',
      'lpg-lifecycle.js',
    ]),
  ].map((f) => [f, hash(f)]),
);
assert.equal(lock['graph-cases.js'], design.cases);
const time = (fn) => {
  const start = performance.now(),
    data = fn();
  return { data, ms: performance.now() - start };
};
function setup(root, g, arm) {
  const file = path.join(root, arm + '.sqlite');
  if (arm === 'B') lpg.create(file);
  const db = new DatabaseSync(file);
  if (arm === 'A')
    db.exec(
      fs.readFileSync(require.resolve('../../bin/memory/schema.sql'), 'utf8'),
    );
  const store = { version: 2, query: (sql) => db.prepare(sql).all() };
  const insert = db.prepare(
    `INSERT INTO memories(id,scope,project_id,content,search_text,basis,sources,status,revision,created_at,updated_at) VALUES(?,'project',?,?,?,'observed','[]','active',1,'2026-01-01','2026-01-01')`,
  );
  const attr = db.prepare(
    'INSERT INTO memory_attributes(memory_id,metadata) VALUES(?,?)',
  );
  const write = time(() => {
    db.exec('BEGIN IMMEDIATE');
    db.prepare("INSERT INTO projects VALUES(?,?,'2026-01-01')").run(
      g.name,
      g.name,
    );
    g.docs.forEach(({ content, metadata }, i) => {
      const id = 'mem_' + String(i).padStart(4, '0');
      insert.run(
        id,
        g.name,
        content,
        content
          .toLowerCase()
          .match(/[a-z0-9_]+/g)
          .join(' '),
      );
      attr.run(id, JSON.stringify(metadata));
    });
    db.exec('COMMIT');
  });
  const rows = () =>
    store.query(
      'SELECT id,scope,revision,project_id,metadata FROM memories JOIN memory_attributes ON id=memory_id ORDER BY id',
    );
  const fileGraph = file + '.json';
  const preparation = time(() => {
    if (arm === 'A') {
      const snapshot = old.build(rows(), 'mixed', g.name);
      fs.writeFileSync(fileGraph, snapshot);
      return old.open(snapshot, g.name);
    }
  });
  assert.deepEqual(
    rows().map((r) => JSON.parse(r.metadata)),
    g.docs.map((d) => d.metadata),
  );
  if (arm === 'B') {
    assert.equal(
      db
        .prepare(
          "SELECT type FROM sqlite_master WHERE name='memory_attributes'",
        )
        .get().type,
      'view',
    );
    assert.equal(
      db
        .prepare(
          "SELECT count(*) n FROM memories WHERE properties IS NULL OR properties LIKE '%harnesses%'",
        )
        .get().n,
      0,
    );
  }
  db.exec('VACUUM');
  const bytes = fs.statSync(file).size,
    sidecar = arm === 'A' ? fs.statSync(fileGraph).size : 0;
  const scan = Array.from(
    { length: 15 },
    () => time(() => rows().map((r) => JSON.parse(r.metadata))).ms,
  );
  const record = {
    bytes,
    sidecar,
    scan,
    write: write.ms,
    prepare: arm === 'A' ? preparation.ms : 0,
  };
  function run(query) {
    const input = { query, search: 'hybrid' },
      context = plan({ harnesses: ['pi'] }, query),
      terms = [
        {
          query,
          exact: query
            .split(' ')
            .map((k) => `"${k}"`)
            .join(' AND '),
        },
      ];
    const start = performance.now();
    db.exec('BEGIN');
    try {
      const seed = time(() =>
        search(
          store,
          input,
          terms,
          `m.scope='project' AND m.project_id='${g.name}'`,
          context,
        ),
      );
      assert.equal(seed.data.search, 'hybrid', seed.data.fallback);
      const expanded = time(() =>
        arm === 'A'
          ? preparation.data.expand(seed.data, store, input, context, 2)
          : lpg.expand(db, g.name, seed.data, input, context, 2),
      );
      db.exec('COMMIT');
      const total = performance.now() - start;
      const ids = expanded.data.data.items.map((x) => Number(x.id.slice(4)));
      assert(
        ids.length <= 15 &&
          ids.every(
            (i) =>
              Number.isInteger(i) && i >= 0 && i < g.docs.length && i % 7 < 5,
          ) &&
          new Set(ids).size === ids.length,
      );
      return { ids, seed: seed.ms, expand: expanded.ms, total };
    } finally {
      if (db.isTransaction) db.exec('ROLLBACK');
    }
  }
  return { db, run, record, store };
}
function collect(g, emit) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lpg-pair-'));
  process.env.CSL_AGENT_KIT_HOME = root;
  const arms = {};
  try {
    const offset = groups.indexOf(g) % 2;
    for (const arm of offset ? 'BA' : 'AB') arms[arm] = setup(root, g, arm);
    const index = rebuild(
      arms.A.store,
      { kind: 'project', projectId: g.name },
      `m.project_id='${g.name}'`,
    ).data;
    assert.equal(index.model, design.model);
    assert.equal(index.count, g.docs.length);
    emit({
      name: g.name,
      A: arms.A.record,
      B: arms.B.record,
      model: index.model,
    });
    for (const [i, t] of g.tasks.entries()) {
      const order = (i + offset) % 2 ? 'BA' : 'AB',
        row = { name: g.name, i, order };
      for (const arm of order) row[arm] = arms[arm].run(t.query);
      emit(row);
    }
  } finally {
    for (const arm of Object.values(arms)) arm.db.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
}
function quantiles(values) {
  values.sort((a, b) => a - b);
  return [0.5, 0.95].map((q) =>
    Number(values[Math.ceil(q * values.length) - 1].toFixed(3)),
  );
}
function score(file) {
  const [header, ...lines] = fs
    .readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map(JSON.parse);
  assert.deepEqual(header.lock, lock);
  const expected = groups.filter((g) => g.split === header.split),
    cases = lines.filter((r) => r.order),
    stats = lines.filter((r) => !r.order);
  assert.deepEqual(
    stats.map((x) => x.name),
    expected.map((g) => g.name),
  );
  assert.deepEqual(
    cases.map((x) => [x.name, x.i]),
    expected.flatMap((g) => g.tasks.map((_, i) => [g.name, i])),
  );
  console.log(
    'identical',
    cases.filter((x) => x.A.ids.join() === x.B.ids.join()).length,
    '/',
    cases.length,
  );
  for (const arm of 'AB') {
    const quality = { hits: 0, required: 0, complete: 0, unknown: 0 };
    for (const r of cases) {
      const { need } = expected.find((g) => g.name === r.name).tasks[r.i],
        ids = r[arm].ids;
      quality.required += need.length;
      quality.hits += need.filter((i) => ids.includes(i)).length;
      if (!need.length) quality.unknown += ids.length;
      else quality.complete += Number(need.every((i) => ids.includes(i)));
    }
    const times = Object.fromEntries(
      ['seed', 'expand', 'total'].map((k) => [
        k,
        quantiles(cases.map((r) => r[arm][k])),
      ]),
    );
    const metrics = stats.map((r) => r[arm]);
    console.log(
      arm,
      JSON.stringify({
        quality,
        times,
        scan: quantiles(metrics.flatMap((x) => x.scan)),
        write: quantiles(metrics.map((x) => x.write)),
        ready: quantiles(metrics.map((x) => x.write + x.prepare)),
        bytes: metrics.reduce((s, x) => s + x.bytes, 0),
        sidecar: metrics.reduce((s, x) => s + x.sidecar, 0),
      }),
    );
  }
}
const [mode, file] = process.argv.slice(2);
if (mode === 'score') score(file);
else {
  assert(['dev', 'holdout'].includes(mode) && process.env.CSL_MEMORY_SOCKET);
  if (mode === 'holdout') assert.deepEqual(require('./lpg-release.json'), lock);
  fs.writeFileSync(
    file,
    JSON.stringify({ split: mode, lock, node: process.version }) + '\n',
    { flag: 'wx' },
  );
  for (const g of groups.filter((x) => x.split === mode))
    collect(g, (r) => fs.appendFileSync(file, JSON.stringify(r) + '\n'));
  score(file);
  if (mode === 'dev')
    fs.writeFileSync(
      path.join(__dirname, 'lpg-release.json'),
      JSON.stringify(lock, null, 2) + '\n',
      { flag: 'wx' },
    );
}
