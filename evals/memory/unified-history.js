'use strict';
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const g = require('../../bin/experimental/unified');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'u18-history-')),
  root = path.join(dir, 'store');
let store;
try {
  for (const k of Object.keys(process.env))
    if (k.startsWith('CSL_MEMORY_') || k.startsWith('GIT_'))
      delete process.env[k];
  g.init(root);
  const time = (md) => `2025-${md}T00:00:00Z`;
  let clock = Date.parse(time('01-10'));
  store = g.open(root, () => clock);
  function put(target, extra = {}) {
    const content = `Planet uses ${target}.`;
    const { memory } = store.remember({
      content,
      sources: [{ type: 'task', uri: target }],
      basis: 'observed',
      idempotencyKey: 'k' + target,
    });
    return store.put({
      source: 'Planet',
      relation: 'DEFAULT_DATABASE',
      target,
      fact: content,
      knowledgeId: memory.id,
      revision: 1,
      evidence: target,
      idempotencyKey: 'f' + target,
      ...extra,
    }).edgeId;
  }
  const replace = put('Willow');
  clock = Date.parse(time('06-10'));
  put('Creek', { replace, validFrom: time('06-01') });
  const read = (day, knownAt) =>
    store
      .retrieve({
        query: 'Planet',
        validAt: time(day),
        knownAt,
        search: 'fts5',
      })
      .items.map((r) => [r.target, r.validFrom, r.recordedAt]);
  const rows = [
    read('01-09'),
    read('01-10'),
    read('05-31'),
    read('06-01'),
    read('06-01', time('06-09')),
  ];
  console.log(JSON.stringify(rows));
  if (!process.argv.includes('--observe'))
    require('node:assert/strict').deepEqual(rows, [
      [],
      [['Willow', null, '2025-06-10T00:00:00.000Z']],
      [['Willow', null, '2025-06-10T00:00:00.000Z']],
      [['Creek', '2025-06-01T00:00:00.000Z', '2025-06-10T00:00:00.000Z']],
      [['Willow', null, '2025-01-10T00:00:00.000Z']],
    ]);
} finally {
  store?.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
