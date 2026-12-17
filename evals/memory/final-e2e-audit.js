'use strict';
// Descriptive diagnostics only. The frozen runner owns scoring and gates.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const design = require('./final-e2e-design.json');
const [header, ...rows] = fs
  .readFileSync(process.argv[2], 'utf8')
  .trim()
  .split('\n')
  .map(JSON.parse);
assert.equal(header.split, 'final');
assert.deepEqual(header.lock, require('./final-e2e-lock.json'));
assert.equal(rows.length, 36);
const norm = (x) => String(x).trim().normalize('NFKC').toLowerCase();
const summary = [];
for (const [p, project] of design.final.entries()) {
  for (const arm of 'AB') {
    const [data, ...answers] = rows.filter((r) => r.arm === arm && r.p === p);
    assert.equal(data.i, -1);
    assert.equal(answers.length, project.tasks.length);
    const contains = (text, terms) =>
      terms.every((t) => norm(text).includes(norm(t)));
    const persisted = data.memories.map((m) => m.content);
    const actions = data.jobs.map((j) => ({
      state: j.state,
      error: j.error,
      changes: j.actions.map((a) => [a.scope, a.action, a.state]),
    }));
    const tasks = answers.map((r) => {
      const [task, , expected, groups] = project.tasks[r.i];
      const coverage = (list) =>
        groups.length
          ? groups.every((g) => list.some((text) => contains(text, g)))
          : null;
      const ids = r.answer?.sources;
      const cited = Array.isArray(ids)
        ? ids.map((id) => r.items[id - 1]?.text ?? '')
        : [];
      const offScope = r.items.filter(
        (x) =>
          !data.memories.some(
            (m) => m.id === x.source && m.revision === x.revision,
          ),
      );
      const userFacts = project.forbid.filter((t) =>
        r.items.some((x) => norm(JSON.stringify(x)).includes(norm(t))),
      );
      return {
        task,
        query: r.queries,
        count: r.items.length,
        stored: coverage(persisted),
        retrieved: coverage(r.items.map((x) => x.text)),
        cited: coverage(cited),
        expected,
        answer: r.answer,
        offScope: offScope.length,
        forbidden: userFacts,
        error: r.error || r.toolError || null,
      };
    });
    summary.push({
      p,
      arm,
      actions,
      edges: data.edges.map((e) => [
        e.source,
        e.relation,
        e.target,
        e.start === null ? null : new Date(e.start).toISOString(),
      ]),
      indexMs: Math.round(data.indexMs),
      tasks,
    });
  }
}
console.log(JSON.stringify(summary, null, 2));
