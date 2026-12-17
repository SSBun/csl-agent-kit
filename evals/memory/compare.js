const fs = require('node:fs');
const assert = require('node:assert/strict');
const files = process.argv.slice(2);
assert.equal(files.length, 2, 'Expected baseline and current JSON reports');
const [before, after] = files.map(file => JSON.parse(fs.readFileSync(file, 'utf8')));
assert.ok(before.suite && before.suite === after.suite, 'Different evaluation suites');
assert.deepEqual(before.rows.map(r => r.name), after.rows.map(r => r.name));
assert.deepEqual(Object.keys(before.metrics).sort(), Object.keys(after.metrics).sort());
const metrics = {};
for (const [key, value] of Object.entries(before.metrics)) {
  const current = after.metrics[key];
  assert.ok(Number.isFinite(value) && Number.isFinite(current));
  metrics[key] = { before: value, after: current, delta: Number((current - value).toFixed(4)) };
}
const changed = after.rows.flatMap(({ name, labels }, i) => {
  const previous = before.rows[i].labels;
  return JSON.stringify(previous) === JSON.stringify(labels) ? [] : [{ name, before: previous, after: labels }];
});
const environmentChanged = ['node', 'platform', 'sqlite'].some(key => before[key] !== after[key]);
console.log(JSON.stringify({ environmentChanged, metrics, changed }, null, 2));
