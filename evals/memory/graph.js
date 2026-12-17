'use strict';
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const hash = (file) =>
  require('node:crypto')
    .createHash('sha256')
    .update(fs.readFileSync(file))
    .digest('hex');
const graph = require('../../bin/experimental/memory-graph'),
  { runMemory } = require('../../bin/memory/core'),
  { search, pack } = require('../../bin/memory/retrieval'),
  { plan } = require('../../bin/memory/knowledge');
const design = require('./graph-design.json'),
  groups = require('./graph-cases');
const modes = ['sql', 'properties', 'nodes', 'mixed', 'one', 'two'];
const seal = () =>
  Object.fromEntries(
    [
      __filename,
      'graph-design.json',
      'graph-cases.js',
      '../../bin/experimental/memory-graph.js',
      ...[
        'core.js',
        'schema.sql',
        'retrieval.js',
        'knowledge.js',
        'providers/local.js',
        'providers/qwen_local.py',
      ].map((f) => '../../bin/memory/' + f),
    ].map((f) => {
      const p = path.resolve(__dirname, f);
      return [path.relative(__dirname, p), hash(p)];
    }),
  );
function measure(fn) {
  const t = performance.now(),
    value = fn();
  return { value, ms: performance.now() - t };
}
function run(group, root, emit) {
  process.env.CSL_AGENT_KIT_HOME = path.join(root, 'private');
  const call = (op, input = {}) =>
    runMemory(op, input, { workspace: root }).data;
  call('init');
  const file = path.join(
      process.env.CSL_AGENT_KIT_HOME,
      'memory/memory.sqlite',
    ),
    db = new DatabaseSync(file);
  const project = db.prepare('SELECT id FROM projects').get().id;
  const insert = db.prepare(
      `INSERT INTO memories VALUES(NULL,?,'project',?,?,?,NULL,'observed','[]','active',1,'2026-01-01','2026-01-01')`,
    ),
    attr = db.prepare('INSERT INTO memory_attributes VALUES(?,?)');
  db.exec('BEGIN');
  group.docs.forEach(({ content, metadata }, i) => {
    const id = 'mem_' + String(i).padStart(4, '0');
    insert.run(
      id,
      project,
      content,
      content
        .toLowerCase()
        .match(/[a-z0-9_]+/g)
        .join(' '),
    );
    attr.run(id, JSON.stringify(metadata));
  });
  db.exec('COMMIT');
  const index = call('reindex');
  assert.equal(index.model, design.model);
  const rows = db
    .prepare(
      'SELECT id,revision,scope,project_id,metadata FROM memories JOIN memory_attributes ON id=memory_id ORDER BY id',
    )
    .all();
  const select =
    'SELECT memory_id,metadata FROM memory_attributes ORDER BY memory_id';
  const base = db.prepare(select).all();
  const stores = {},
    info = {};
  const copy = path.join(root, 'no-attributes.sqlite');
  db.exec(`VACUUM INTO '${copy.replaceAll("'", "''")}'`);
  const empty = new DatabaseSync(copy);
  empty.exec('DROP TABLE memory_attributes; VACUUM');
  empty.close();
  for (const mode of modes.slice(0, 4)) {
    const source =
      mode === 'sql' ? db : new DatabaseSync(copy, { readOnly: true });
    let g;
    const stat = (info[mode] = {
      bytes: Buffer.byteLength(JSON.stringify(base)),
      buildMs: 0,
      openMs: 0,
    });
    if (mode !== 'sql') {
      assert.equal(
        source
          .prepare(
            "SELECT count(*) n FROM main.sqlite_master WHERE name='memory_attributes'",
          )
          .get().n,
        0,
      );
      const built = measure(() => graph.build(rows, mode, project));
      stat.buildMs = built.ms;
      stat.bytes = Buffer.byteLength(built.value);
      const snapshot = path.join(root, mode + '.json');
      fs.writeFileSync(snapshot, built.value, { mode: 0o600 });
      const opened = measure(() =>
        graph.open(fs.readFileSync(snapshot, 'utf8'), project),
      );
      g = opened.value;
      stat.openMs = opened.ms;
      assert.throws(() => graph.open(built.value, 'other'));
      assert.throws(() => g.metadata(rows[0].id, 2));
      assert.throws(() => g.metadata('missing', 1));
      g.mount(source);
    }
    const statement = source.prepare(select);
    const read = () =>
      statement.all().map((x) => [x.memory_id, JSON.parse(x.metadata)]);
    assert.deepEqual(
      read(),
      base.map((x) => [x.memory_id, JSON.parse(x.metadata)]),
    );
    stat.scanMs = Array.from({ length: 15 }, () => measure(read).ms);
    stores[mode] = { g, source, query: (sql) => source.prepare(sql).all() };
  }
  emit({ name: group.name, info, count: rows.length, model: index.model });
  for (const [i, t] of group.tasks.entries()) {
    const input = { query: t.query, search: 'hybrid' },
      context = plan({ harnesses: ['pi'] }, input.query);
    const queries = [
      {
        query: t.query,
        exact: t.query
          .split(' ')
          .map((k) => `"${k}"`)
          .join(' AND '),
      },
    ];
    const order = modes.map(
        (_, j) => modes[(j + i + groups.indexOf(group)) % modes.length],
      ),
      out = {};
    for (const mode of order) {
      const store = stores[mode] || stores.mixed;
      const sample = measure(() => {
        const result = search(
          store,
          input,
          queries,
          `m.scope='project' AND m.project_id='${project}'`,
          context,
        );
        assert.equal(result.search, 'hybrid', result.fallback);
        return stores[mode]
          ? pack(result, 15, 10000, 40960)
          : store.g.expand(
              result,
              store,
              input,
              context,
              mode === 'one' ? 1 : 2,
            );
      });
      const ids = sample.value.data.items.map((x) => Number(x.id.slice(4)));
      assert(
        ids.length <= 15 &&
          ids.every(
            (id) =>
              Number.isInteger(id) && id >= 0 && id < rows.length && id % 7 < 5,
          ) &&
          new Set(ids).size === ids.length,
      );
      out[mode] = { ms: sample.ms, ids };
    }
    emit({ name: group.name, i, out });
  }
  for (const { source } of Object.values(stores)) source.close();
}
function percentile(values, q) {
  return [...values].sort((a, b) => a - b)[Math.ceil(values.length * q) - 1];
}
function score(file) {
  const [header, ...lines] = fs
    .readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map((x) => JSON.parse(x));
  assert.deepEqual(header.seal, seal());
  const expected = groups.filter((g) => g.split === header.split),
    stats = lines.filter((x) => x.info),
    cases = lines.filter((x) => x.out);
  assert.equal(lines.length, expected.length * 21);
  assert.equal(stats.length, expected.length);
  for (const group of expected) {
    assert.deepEqual(
      cases.filter((r) => r.name === group.name).map((r) => r.i),
      group.tasks.map((_, i) => i),
    );
  }
  for (const mode of modes) {
    const quality = {},
      ms = [];
    let changed = 0;
    for (const { name, i, out } of cases) {
      const { type, need } = expected.find((g) => g.name === name).tasks[i];
      const { ids, ms: time } = out[mode];
      ms.push(time);
      changed += Number(ids.join() !== out.sql.ids.join());
      const q = (quality[type] ??= {
        hits: 0,
        required: 0,
        complete: 0,
        extra: 0,
      });
      const n = need.filter((x) => ids.includes(x)).length;
      q.hits += n;
      q.required += need.length;
      q.complete += Number(need.length > 0 && n === need.length);
      q.extra += ids.length - n;
    }
    const info = stats.map((x) => x.info[mode]).filter(Boolean);
    console.log(
      JSON.stringify({
        mode,
        quality,
        changed,
        p50: percentile(ms, 0.5),
        p95: percentile(ms, 0.95),
        bytes: info.reduce((s, x) => s + x.bytes, 0),
        scan: percentile(
          info.flatMap((x) => x.scanMs),
          0.5,
        ),
        build: percentile(
          info.map((x) => x.buildMs),
          0.5,
        ),
      }),
    );
  }
}
const [split, file] = process.argv.slice(2);
if (split === 'score') score(file);
else {
  assert(['dev', 'holdout'].includes(split));
  assert.equal(hash(path.join(__dirname, 'graph-cases.js')), design.cases);
  assert.equal(
    hash(require.resolve('../../bin/memory/retrieval')),
    design.baseline,
  );
  assert(process.env.CSL_MEMORY_SOCKET);
  for (const k of Object.keys(process.env))
    if (k.startsWith('GIT_')) delete process.env[k];
  const lock = seal();
  if (split === 'holdout')
    assert.deepEqual(require('./graph-release.json'), lock);
  fs.writeFileSync(
    file,
    JSON.stringify({ split, seal: lock, node: process.version }) + '\n',
    { flag: 'wx' },
  );
  for (const group of groups.filter((x) => x.split === split)) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'graph-eval-'));
    try {
      run(group, root, (x) =>
        fs.appendFileSync(file, JSON.stringify(x) + '\n'),
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
  score(file);
  if (split === 'dev')
    fs.writeFileSync(
      path.join(__dirname, 'graph-release.json'),
      JSON.stringify(lock, null, 2) + '\n',
      { flag: 'wx' },
    );
}
