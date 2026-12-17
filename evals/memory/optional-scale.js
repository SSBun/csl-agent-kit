'use strict';
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const spec = require('./optional-controls.json');
const plans = 'CDE';
function run(file, n, arm, round) {
  const db = new DatabaseSync(file);
  const extended = arm === 'E';
  try {
    db.exec(
      `PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; CREATE TABLE edges(id INTEGER PRIMARY KEY,s INTEGER,t INTEGER,p TEXT,q TEXT${extended ? ',sub TEXT' : ''});CREATE INDEX base ON edges(s,p);${extended ? 'CREATE INDEX custom ON edges(s,sub) WHERE sub IS NOT NULL;' : ''}`,
    );
    const insert = db.prepare(
      `INSERT INTO edges VALUES(?,?,?,?,?${extended ? ',?' : ''})`,
    );
    function put(id) {
      const s = Math.floor(id / 100),
        j = id % 100,
        kind = j % 5,
        special = kind === 2 && j >= 75;
      const p =
        special && arm === 'D'
          ? 'COMPOSES'
          : ['USES', 'PART_OF', 'CREATES', 'DEPENDS_ON', 'LOCATED_IN'][kind];
      const q = special && arm === 'C' ? '{"sourceRole":"composer"}' : '{}';
      insert.run(
        id,
        s,
        (s + 1 + Math.floor(j / 5)) % (n / 100),
        p,
        q,
        ...(extended ? [special ? 'COMPOSES' : null] : []),
      );
    }
    const start = performance.now();
    db.exec('BEGIN');
    for (let i = 0; i < n; i++) put(i);
    db.exec('COMMIT');
    const batchMs = performance.now() - start;
    const bytes = fs.statSync(file).size,
      indexBytes = {};
    try {
      for (const r of db
        .prepare('SELECT name,sum(pgsize) AS size FROM dbstat GROUP BY name')
        .all())
        indexBytes[r.name] = r.size;
    } catch (e) {
      if (!e.message.includes('no such table')) throw e;
    }
    const action = extended ? "sub='COMPOSES'" : "p='COMPOSES'";
    const equivalent =
      arm === 'C'
        ? `p='CREATES' AND json_extract(q,'$.sourceRole')='composer'`
        : action;
    const broad = arm === 'D' ? "p IN ('CREATES','COMPOSES')" : "p='CREATES'";
    const filters = {
      plain: '1',
      parent: "p='CREATES'",
      specific: action,
      ranked: '1',
      equivalent,
      broad,
    };
    const statements = Object.fromEntries(
      Object.entries(filters).map(([k, v]) => [
        k,
        db.prepare(
          `SELECT id FROM edges WHERE s=? AND (${v}) ORDER BY ${k === 'ranked' ? `CASE WHEN ${action} THEN 0 WHEN p='CREATES' THEN 1 ELSE 2 END,` : ''} id LIMIT 15`,
        ),
      ]),
    );
    statements.traverse = db.prepare(
      `WITH RECURSIVE walk(x,d) AS (SELECT ?,0 UNION ALL SELECT t,d+1 FROM walk JOIN edges ON s=x WHERE d<2 AND (${broad})) SELECT count(*) AS n FROM walk WHERE d>0`,
    );
    const kinds = Object.keys(statements),
      latency = {},
      quality = {};
    for (const k of kinds) latency[k] = [];
    for (let i = -spec.warmups; i < spec.samples; i++) {
      const src = ((i + spec.warmups) * 37 + round * 11) % (n / 100);
      for (let j = 0; j < kinds.length; j++) {
        const k = kinds[(j + i + spec.warmups) % kinds.length];
        const t = performance.now();
        const results = statements[k].all(src);
        const us = (performance.now() - t) * 1000;
        if (i < 0) continue;
        latency[k].push(+us.toFixed(3));
        if (k === 'traverse') {
          assert.equal(results[0].n, 420);
          continue;
        }
        const ids = results.map((x) => x.id % 100);
        const stats = {
          returned: ids.length,
          coarse: ids.filter((t) => t % 5 === 2).length,
          fine: ids.filter((t) => t % 5 === 2 && t >= 75).length,
        };
        if (quality[k]) assert.deepEqual(stats, quality[k]);
        else quality[k] = stats;
      }
    }
    const singleUs = [];
    for (let j = 0; j < 20; j++) {
      const t = performance.now();
      put(n + j + 80);
      singleUs.push(Math.round((performance.now() - t) * 1000));
    }
    assert.equal(db.prepare('SELECT count(*) n FROM edges').get().n, n + 20);
    return {
      arm,
      n,
      round,
      bytes,
      indexBytes,
      batchMs,
      quality,
      latency,
      singleUs,
    };
  } finally {
    db.close();
  }
}
function percentile(values, p) {
  return [...values].sort((a, b) => a - b)[Math.ceil(p * values.length) - 1];
}
function score(data) {
  assert.equal(data.runs.length, spec.scale.length * 9);
  const output = [];
  for (const n of spec.scale)
    for (const arm of plans) {
      const runs = data.runs.filter((r) => r.arm === arm && r.n === n);
      assert.deepEqual(
        runs.map((r) => r.round),
        [0, 1, 2],
      );
      const base = runs[0];
      const summary = {
        arm,
        n,
        bytes: base.bytes,
        indexBytes: base.indexBytes,
        quality: base.quality,
        batchMs: percentile(
          runs.map((r) => r.batchMs),
          0.5,
        ),
        singleUs: percentile(
          runs.flatMap((r) => r.singleUs),
          0.5,
        ),
        us: {},
      };
      for (const k of Object.keys(base.latency)) {
        const values = runs.flatMap((r) => r.latency[k]);
        assert.equal(values.length, spec.samples * 3);
        summary.us[k] = [0.5, 0.95].map((p) => percentile(values, p));
      }
      output.push(summary);
    }
  return output;
}
const [op, file] = process.argv.slice(2);
let data;
if (op === 'collect') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'p21scale-'));
  data = { node: process.version, runs: [] };
  try {
    for (const n of spec.scale)
      for (let r = 0; r < 3; r++)
        for (let a = 0; a < 3; a++)
          data.runs.push(
            run(path.join(root, `${n}-${r}-${a}.db`), n, plans[(a + r) % 3], r),
          );
    fs.writeFileSync(file, JSON.stringify(data) + '\n', { flag: 'wx' });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
} else {
  assert.equal(op, 'score');
  data = JSON.parse(fs.readFileSync(file));
}
console.log(JSON.stringify(score(data), null, 2));
