'use strict';
// Post-hoc sensitivity check on the archived predictions only. No model calls.
const assert = require('node:assert/strict');
const design = require('./predicates-design.json');
const scores = require('./predicates-score.json');
const audit = require('./predicates-audit.json');
const rows = require('node:fs')
  .readFileSync(require.resolve('./predicates-final.jsonl'), 'utf8')
  .trim()
  .split('\n')
  .slice(1)
  .map(JSON.parse);
const result = {};
for (const arm of 'ABCD') {
  const s = scores[arm];
  const group = audit.filter((r) => r.arm === arm);
  assert.equal(s.invalid, 0);
  assert.equal(group.length, design.final.length);
  assert.equal(
    group.reduce((sum, r) => sum + r.usage, 0),
    s.form.tokens + s.read.tokens,
  );
  const questions = group.flatMap((r) => r.questions);
  assert.equal(questions.filter((q) => q.pass).length, s.answered);
  const roleMatches = [],
    signatures = new Set(),
    claims = [];
  for (const c of design.final) {
    const r = rows.find((x) => x.name === c.name && x.arm === arm);
    const missing = s.diagnostics.find((x) => x.name === c.name).missingFacts;
    for (const e of JSON.parse(r.form.text).edges) {
      const [text, source, target, , pattern, qs = [], prior] =
        c.rows[e.id - 1];
      const q = e.q ?? {};
      signatures.add(JSON.stringify([e.predicate, Object.entries(q).sort()]));
      const match = (re, v) => new RegExp(re, 'iu').test(v);
      const normalize = (v) => v.normalize('NFKC').trim().toLowerCase();
      if (
        !source ||
        normalize(source) !== normalize(e.source) ||
        normalize(target) !== normalize(e.target)
      )
        continue;
      const qualifiers = qs.every((item) => {
        const [k, re] = item.split(':');
        return (
          match(re, e.predicate) ||
          (k === 'default' ? q.default === true : match(re, q[k] || ''))
        );
      });
      const aligned =
        qualifiers &&
        e.replaces === (prior || null) &&
        e.since ===
          (text.match(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ/)?.[0] || null);
      assert.equal(
        aligned && match(pattern, e.predicate),
        !missing.includes(e.id),
      );
      if (aligned && missing.includes(e.id) && match(pattern, q.role || ''))
        roleMatches.push([c.name, e.id, e.predicate, q.role]);
      if (e.replaces !== null) claims.push([c.name, e.replaces, e.id]);
    }
  }
  result[arm] = {
    roleMatches,
    withRole: s.faithful + roleMatches.length,
    distinctPredicateAndQualifierValues: signatures.size,
    explicitReplacementClaims: claims,
    wrongClosures: group.flatMap((x) => x.extra),
    returned: questions.reduce((sum, q) => sum + q.returned.length, 0),
    twoHopPass: questions.filter((q) => q.required.length === 2 && q.pass)
      .length,
  };
}
console.log(JSON.stringify(result, null, 2));
