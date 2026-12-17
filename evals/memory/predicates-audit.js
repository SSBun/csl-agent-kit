'use strict';
// Audit input identity and evidence independently of the frozen scorer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const hash = (input) =>
  require('node:crypto')
    .createHash('sha256')
    .update(JSON.stringify(input))
    .digest('hex');
const design = require('./predicates-design.json');
const [header, ...records] = fs
  .readFileSync(process.argv[2], 'utf8')
  .trim()
  .split('\n')
  .map(JSON.parse);
assert.deepEqual(header.lock, require('./predicates-lock.json'));
assert.equal(header.model, design.model);
assert.equal(header.sdk, design.sdk);
const cases = design[header.split];
assert.equal(records.length, cases.length * 4);
const result = [];
const lower = (s) => String(s).normalize('NFKC').trim().toLowerCase();
for (const [i, c] of cases.entries()) {
  const group = records.slice(4 * i, 4 * (i + 1));
  assert.equal(
    group.map((r) => r.arm).join(''),
    'ABCD'.slice(i % 4) + 'ABCD'.slice(0, i % 4),
  );
  for (const r of group) {
    assert.equal(r.name, c.name);
    assert.equal(
      r.form.inputHash,
      hash(c.rows.map(([text], n) => ({ id: n + 1, text }))),
    );
    assert.equal(r.read.length, c.tasks.length);
    let raw;
    try {
      raw = JSON.parse(r.form.text).edges;
    } catch {
      raw = [];
    }
    const used = new Set();
    const questions = c.tasks.map(([anchor, question, expected, ids], j) => {
      const answer = r.read[j];
      const path = r.graph.paths[j];
      const items = path.map((n) => {
        used.add(n);
        const edge = raw.find((e) => e.id === n);
        return { ...edge, q: edge.q ?? {}, text: c.rows[n - 1][0] };
      });
      assert.equal(
        answer.inputHash,
        hash({ anchor, question, records: items }),
      );
      let y;
      try {
        y = JSON.parse(answer.text);
      } catch {}
      const exact =
        !answer.error &&
        typeof y?.value === 'string' &&
        lower(y.value) === lower(expected);
      const cites =
        Array.isArray(y?.sources) &&
        y.sources.length === ids.length &&
        ids.every((n) => y.sources.includes(n) && path.includes(n));
      return {
        expected,
        value: y?.value ?? null,
        required: ids,
        returned: path,
        cited: y?.sources ?? null,
        exact,
        pass: exact && cites,
      };
    });
    result.push({
      name: c.name,
      arm: r.arm,
      questions,
      usage: [r.form, ...r.read].reduce((s, t) => s + t.tokens, 0),
      used: [...used],
      extra: r.graph.closed.filter(
        ([prior, next]) => c.rows[next - 1][6] !== prior,
      ),
      rawPredicates: raw.map((e) => [e.id, e.predicate, e.q ?? {}]),
    });
  }
}
console.log(JSON.stringify(result, null, 2));
