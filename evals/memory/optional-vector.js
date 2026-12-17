'use strict';
const fs = require('node:fs'),
  assert = require('node:assert/strict'),
  crypto = require('node:crypto');
const { infer } = require('../../bin/memory/providers/local');
const spec = require('./optional-controls.json'),
  d = require('./optional-design.json');
const raw = fs.readFileSync(require.resolve('./optional-final.jsonl'), 'utf8');
const digest = crypto.createHash('sha256').update(raw).digest('hex');
const [header, ...all] = raw.trim().split('\n').map(JSON.parse);
assert.deepEqual(header.lock, require('./optional-lock.json'));
assert.equal(header.split, 'final');
assert.equal(all.length, d.final.length * 3);
const rows = all.filter((x) => x.arm === 'E');
function encode(op, texts) {
  if (!texts.length) return [];
  const r = infer(op, null, texts, 60000);
  assert.equal(r.model, spec.fingerprint);
  return r.values;
}
function collect() {
  const results = [];
  for (const [i, c] of d.final.entries()) {
    const x = rows[i];
    assert.equal(x.name, c.name);
    const edges = JSON.parse(x.form.text).edges;
    const qs = encode(
      'queries',
      c.tasks.map((t) => t[0]),
    );
    const docs = edges.flatMap((e) => {
      const original = c.rows[e.id - 1][0],
        base = e.predicate.replaceAll('_', ' '),
        specific = e.customPredicate?.replaceAll('_', ' ');
      const q = Object.entries(e.q)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ');
      return [
        [original],
        [base, original],
        [base, specific, original],
        [base, specific, q, original],
      ].map((parts) => parts.filter(Boolean).join('\n'));
    });
    const unique = [...new Set(docs)],
      emb = encode('documents', unique);
    const index = new Map(unique.map((v, j) => [v, emb[j]]));
    const dot = (v, w) => v.reduce((s, x, k) => s + x * w[k], 0);
    results.push({
      name: c.name,
      ids: edges.map((e) => e.id),
      docs,
      scores: qs.map((q) => docs.map((text) => dot(q, index.get(text)))),
    });
  }
  return { digest, model: spec.fingerprint, results };
}
function score(data) {
  assert.equal(data.digest, digest);
  assert.equal(data.model, spec.fingerprint);
  assert.equal(data.results.length, rows.length);
  return [0, 1, 2, 3].map((m) => {
    let need = 0,
      top1 = 0,
      top3 = 0,
      complete = 0;
    const misses = [];
    for (const [i, c] of d.final.entries()) {
      const x = data.results[i];
      assert.equal(x.name, c.name);
      assert.deepEqual(
        x.ids,
        JSON.parse(rows[i].form.text).edges.map((e) => e.id),
      );
      for (const [j, [, , gold]] of c.tasks.entries()) {
        const v = x.scores[j];
        assert.equal(v.length, 4 * x.ids.length);
        assert(v.every(Number.isFinite));
        const ranked = x.ids
          .map((id, k) => [id, v[k * 4 + m]])
          .sort((a, b) => b[1] - a[1] || a[0] - b[0])
          .map((pair) => pair[0]);
        need += gold.length;
        top1 += +gold.includes(ranked[0]);
        top3 += gold.filter((id) => ranked.slice(0, 3).includes(id)).length;
        if (gold.every((id) => ranked.slice(0, 3).includes(id))) complete++;
        else misses.push([c.name, j + 1]);
      }
    }
    return { mode: 'F' + (m + 1), need, top1, top3, complete, misses };
  });
}
const [op, file] = process.argv.slice(2);
let data;
if (op === 'collect') {
  assert(process.env.CSL_MEMORY_SOCKET);
  data = collect();
  fs.writeFileSync(file, JSON.stringify(data) + '\n', { flag: 'wx' });
} else {
  assert.equal(op, 'score');
  data = JSON.parse(fs.readFileSync(file));
}
console.log(JSON.stringify(score(data), null, 2));
