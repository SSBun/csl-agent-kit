'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict'),
  crypto = require('node:crypto');
const g = require('../../bin/experimental/unified'),
  { runMemory } = require('../../bin/memory/core'),
  design = require('./unified-design.json');
const lock = Object.fromEntries(
  [
    'unified.js',
    'unified-design.json',
    ...[
      'experimental/unified.sql',
      'experimental/unified.js',
      'experimental/bitemporal.js',
      'memory/schema.sql',
      'memory/core.js',
      'memory/knowledge.js',
      'memory/retrieval.js',
      'memory/store.js',
      'memory/providers/local.js',
      'memory/providers/qwen_local.py',
    ].map((x) => '../../bin/' + x),
  ].map((x) => [
    x,
    crypto
      .createHash('sha256')
      .update(fs.readFileSync(path.resolve(__dirname, x)))
      .digest('hex'),
  ]),
);
const names = [
  'Orchard',
  'Beacon',
  'Glacier',
  'Meadow',
  'Thimble',
  'Anchor',
  'Neon',
  'Current',
  'Fern',
  'Opal',
  'Strand',
];
const peers = [
  'Fence',
  'Puma',
  'Haven',
  'Tulip',
  'Kite',
  'Monsoon',
  'Loft',
  'Bronze',
  'Waffle',
  'Garden',
  'Frost',
];
const reasons = [
  'seasonal traffic',
  'ticket validation',
  'urgent dispatch',
  'camera calibration',
  'archival checksums',
  'delayed billing',
  'barcode generation',
  'audio compression',
  'overnight replication',
  'image export',
  'warehouse coordination',
];
const day = (d) => `2024-${d}T00:00:00Z`;
function collect(split, file) {
  assert(process.env.CSL_MEMORY_SOCKET);
  if (split === 'final')
    assert.deepEqual(lock, require('./unified-release.json'));
  for (const k of Object.keys(process.env))
    if (
      k.startsWith('GIT_') ||
      (k.startsWith('CSL_MEMORY_') && k !== 'CSL_MEMORY_SOCKET')
    )
      delete process.env[k];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'unified-eval-')),
    root = path.join(tmp, 'project');
  let s;
  try {
    const { projectId } = g.init(root);
    let clock = Date.parse(day('01-01'));
    s = g.open(root, () => clock);
    const ids = new Map(),
      tasks = [],
      times = [];
    function add(key, content, edge) {
      const { memory: m } = s.remember({
        content,
        basis: 'observed',
        sources: [{ type: 'task', uri: key, excerpt: content }],
        idempotencyKey: key,
      });
      ids.set(m.id, key);
      if (edge)
        return s.put({
          ...edge,
          knowledgeId: m.id,
          revision: 1,
          evidence: key,
          idempotencyKey: 'fact-' + key,
        }).edgeId;
    }
    for (const i of split === 'dev'
      ? [0]
      : names.slice(1).map((_, i) => i + 1)) {
      const a = names[i],
        b = peers[i],
        c = 'Spool' + String.fromCharCode(65 + i),
        key = (t) => i + '-' + t;
      add(key('route'), `${a} relies on ${b} for handoff.`, {
        source: a,
        target: b,
        relation: 'DEPENDS_ON',
        fact: `${a} relies on ${b} for handoff.`,
      });
      add(key('sink'), `${b} archives into ${c}.`, {
        source: b,
        target: c,
        relation: 'STORED_IN',
        fact: `${b} archives into ${c}.`,
      });
      const base = { source: a, relation: 'DEFAULT_DATABASE' };
      const old = add(key('old'), `${a} default database is Flint.`, {
        ...base,
        target: 'Flint',
        fact: `${a} default database is Flint.`,
        validFrom: day('01-01'),
      });
      add(key('reason'), `The ${a} rollout was requested for ${reasons[i]}.`);
      for (const term of [
        'retention',
        'handoff',
        'database audit',
        'rollout',
        'routing',
        'archive',
      ])
        add(
          key(term),
          `${a} ${term} documentation references a separate planning worksheet.`,
        );
      times.push({ a, key, old, base, i });
    }
    const before = clock + 5000;
    clock = Date.parse(day('06-10'));
    for (const { a, key, old, base, i } of times) {
      add(key('new'), `${a} default database is Jasper.`, {
        ...base,
        target: 'Jasper',
        fact: `${a} default database is Jasper.`,
        validFrom: day('06-01'),
        replace: old,
      });
      tasks.push(
        [a + ' default database', ['new'], key],
        [a + ' archive destination', ['route', 'sink'], key],
        [a + ' rollout motivation', ['reason'], key],
        [a + ' database rollout', ['new', 'reason'], key],
      );
    }
    clock = Date.parse(day('07-01'));
    const start = performance.now(),
      index = s.index();
    assert.equal(index.model, design.model);
    fs.writeFileSync(
      file,
      JSON.stringify({
        split,
        lock,
        model: index.model,
        indexMs: performance.now() - start,
        knowledge: index.knowledge.count,
        edges: index.facts,
      }) + '\n',
      { flag: 'wx' },
    );
    const log = (x) => fs.appendFileSync(file, JSON.stringify(x) + '\n');
    for (const [j, [query, want, key]] of tasks.entries())
      for (const arm of ['ABC', 'BCA', 'CAB'][j % 3]) {
        const t = performance.now();
        const r =
          arm === 'A'
            ? runMemory(
                'retrieve',
                { query, includeUser: false, context: { harnesses: ['pi'] } },
                { workspace: root },
              ).data
            : s.retrieve({ query, graph: arm === 'C' });
        const ms = performance.now() - t;
        assert(!r.fallback && r.items.every((x) => !x.contentTruncated));
        if (arm === 'A') assert.equal(r.search, 'hybrid');
        log({
          j,
          arm,
          query,
          want: want.map(key),
          old: key('old'),
          ms,
          items: r.items.map((x) => [
            x.type === 'relationship' ? 'F' : 'K',
            ids.get(x.knowledgeId ?? x.id),
          ]),
        });
      }
    for (const { a } of times)
      for (const [validAt, knownAt, want] of [
        [day('05-31'), undefined, 'Flint'],
        [day('06-01'), undefined, 'Jasper'],
        [day('06-01'), new Date(before).toISOString(), 'Flint'],
      ]) {
        const r = s.retrieve({ query: a, validAt, knownAt, search: 'fts5' });
        log({
          arm: 'T',
          a,
          validAt,
          knownAt,
          want,
          types: r.items.map((x) => x.type),
          targets: r.items
            .filter((x) => x.source === a && x.relation === 'DEFAULT_DATABASE')
            .map((x) => x.target),
        });
      }
    score(file);
    if (split === 'dev')
      fs.writeFileSync(
        path.join(__dirname, 'unified-release.json'),
        JSON.stringify(lock, null, 2) + '\n',
        { flag: 'wx' },
      );
  } finally {
    s?.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
function score(file) {
  const [header, ...rows] = fs
    .readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map(JSON.parse);
  assert.deepEqual(header.lock, lock);
  assert.equal(header.model, design.model);
  const n = header.split === 'dev' ? 1 : 10;
  assert.equal(rows.length, n * 15);
  for (const arm of 'ABC') {
    const r = rows.filter((x) => x.arm === arm);
    assert.deepEqual(
      r.map((x) => x.j),
      Array.from({ length: n * 4 }, (_, i) => i),
    );
    let got = 0,
      all = 0,
      complete = 0,
      top3 = 0,
      stale = 0;
    const by = [0, 0, 0, 0];
    for (const x of r) {
      const ids = x.items.map((i) => i[1]);
      assert(ids.every(Boolean) && ids.length <= 15);
      const found = x.want.filter((w) => ids.includes(w)).length;
      got += found;
      all += x.want.length;
      if (found === x.want.length) {
        complete++;
        by[x.j % 4]++;
      }
      top3 += +x.want.every((w) => ids.slice(0, 3).includes(w));
      stale += +ids.includes(x.old);
    }
    const ms = r.map((x) => x.ms).sort((a, b) => a - b);
    console.log({
      arm,
      got,
      all,
      complete,
      by,
      top3,
      stale,
      ms: [0.5, 0.95].map((q) => ms[Math.ceil(ms.length * q) - 1]),
    });
  }
  const temporal = rows.filter((x) => x.arm === 'T');
  assert.equal(temporal.length, n * 3);
  console.log(
    'temporal',
    temporal.filter(
      (x) =>
        x.types.every((t) => t === 'relationship') &&
        x.targets.length === 1 &&
        x.targets[0] === x.want,
    ).length,
    temporal.length,
  );
}
const [op, file] = process.argv.slice(2);
if (op === 'score') score(file);
else {
  assert(['dev', 'final'].includes(op));
  collect(op, file);
}
