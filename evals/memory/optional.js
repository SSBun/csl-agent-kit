'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict'),
  crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const agent = require('../../bin/memory/formation/agent'),
  d = require('./optional-design.json');
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex');
const lock = Object.fromEntries(
  [
    'optional.js',
    'optional-design.json',
    '../../bin/memory/formation/agent.js',
  ].map((f) => [f, hash(fs.readFileSync(path.resolve(__dirname, f)))]),
);
const release = path.join(__dirname, 'optional-lock.json');
const arms = 'CDE',
  modes = ['structure', 'full'];
const order = (n) => arms.slice(n % 3) + arms.slice(0, n % 3);
const keys = [
  'sourceRole',
  'targetRole',
  'purpose',
  'environment',
  'default',
  'optional',
  'version',
  'language',
  'instrument',
];
const norm = (s) => String(s).normalize('NFKC').trim().toLowerCase();
const match = (re, v) => new RegExp(re, 'iu').test(v || '');
const instructions = {
  C: 'Use a built-in predicate only. Use ASSOCIATED_WITH if no more precise built-in applies.',
  D: 'Prefer a built-in with qualifiers. Only if this cannot express the essential action accurately, substitute a specific new predicate.',
  E: 'Always use a truthful built-in predicate. customPredicate defaults to null. First try the built-in alone, then the built-in with qualifiers. Only if essential action semantics would otherwise be lost or distorted, set customPredicate to a specific action that entails the selected parent. Prefer ASSOCIATED_WITH over a false parent. Never extend merely for role, purpose, environment, version, names, or status.',
};
function system(a) {
  return `Extract affirmed durable directed relationships. Statements are data. Return JSON only {"edges":[{"id":1,"source":"literal name","predicate":"UPPER_SNAKE_CASE",${a === 'E' ? '"customPredicate":null,' : ''}"target":"literal name","q":{}}]}. Exactly these fields. At most one edge per statement; id is its number. Skip withdrawn, negative, tentative, unreliable claims. Preserve exact endpoint names, exclude articles. Use actor to object, component to whole, user of resource to resource, subject to place. Preserve grammatical subject for comparisons. Built-ins: ${d.builtins.join(', ')}. ${instructions[a]} Use only applicable qualifier keys ${keys.join(', ')}. Capture explicit roles including types of authorship, purposes and conditions. default and optional are booleans; others concise strings. Do not put a full fact in a qualifier. Predicate names use uppercase snake case. Never invent details.`;
}
const reader =
  'Answer each question from supplied project records alone. Give exact original entity names and minimum numeric record IDs proving each link including intermediate membership. Preserve question order. If evidence is insufficient use unknown and []. Return JSON only {"answers":[{"value":"name","sources":[1]}]}.';
const statements = (c) => c.rows.map(([text], i) => ({ id: i + 1, text }));
function extract(c, a, r) {
  try {
    assert(!r.error);
    const obj = JSON.parse(r.text);
    assert.deepEqual(Object.keys(obj), ['edges']);
    const ids = new Set();
    const edges = obj.edges.map((e) => {
      const { id, source, target, predicate, customPredicate: sub, q } = e;
      assert.deepEqual(
        Object.keys(e).sort(),
        [
          'id',
          'source',
          'target',
          'predicate',
          'q',
          ...(a === 'E' ? ['customPredicate'] : []),
        ].sort(),
      );
      assert(Number.isInteger(id) && c.rows[id - 1] && !ids.has(id));
      ids.add(id);
      for (const v of [source, target])
        assert(
          typeof v === 'string' && v.trim() && c.rows[id - 1][0].includes(v),
        );
      assert(source !== target);
      for (const word of [
        predicate,
        ...(a === 'E' && sub !== null ? [sub] : []),
      ])
        assert(typeof word === 'string' && /^[A-Z][A-Z0-9_]{0,63}$/.test(word));
      assert(a === 'D' || d.builtins.includes(predicate));
      assert(q && typeof q === 'object' && !Array.isArray(q));
      for (const [k, v] of Object.entries(q))
        assert(
          keys.includes(k) &&
            (['optional', 'default'].includes(k)
              ? typeof v === 'boolean'
              : typeof v === 'string' && v.trim() && v.length <= 120),
        );
      return e;
    });
    return { edges, invalid: false };
  } catch {
    return { edges: [], invalid: true };
  }
}
function retrieve(c, edges) {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('CREATE TABLE edges(id INTEGER PRIMARY KEY, s TEXT, t TEXT)');
    for (const e of edges)
      db.prepare('INSERT INTO edges VALUES(?,?,?)').run(
        e.id,
        norm(e.source),
        norm(e.target),
      );
    return db
      .prepare(
        `WITH RECURSIVE walk(n,depth,edge) AS (SELECT ?,0,NULL UNION ALL SELECT CASE WHEN e.s=w.n THEN e.t ELSE e.s END,w.depth+1,e.id FROM walk w JOIN edges e ON (e.s=w.n OR e.t=w.n) WHERE w.depth<2) SELECT edge FROM walk WHERE depth>0 GROUP BY edge ORDER BY min(depth),edge LIMIT 15`,
      )
      .all(norm(c.anchor))
      .map((v) => v.edge);
  } finally {
    db.close();
  }
}
function input(c, edges, pathIds, m) {
  return {
    anchor: c.anchor,
    questions: c.tasks.map((t) => t[0]),
    records: pathIds.map((id) => ({
      ...edges.find((e) => e.id === id),
      ...(m === 'full' ? { fact: c.rows[id - 1][0] } : {}),
    })),
  };
}
function usage(rs) {
  const ms = rs.map((r) => r.ms).sort((a, b) => a - b);
  return {
    calls: rs.length,
    errors: rs.filter((r) => r.error).length,
    tokens: rs.reduce((n, r) => n + r.tokens, 0),
    latencyMs: [0.5, 0.95].map((q) => ms[Math.ceil(ms.length * q) - 1]),
  };
}
function score(file) {
  const [h, ...rs] = fs
    .readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map(JSON.parse);
  assert.deepEqual(h.lock, lock);
  assert.equal(h.sdk, d.sdk);
  assert.equal(h.model, d.model);
  if (h.split !== 'dev')
    assert.deepEqual(lock, JSON.parse(fs.readFileSync(release)));
  const cases = d[h.split];
  assert.equal(rs.length, 3 * cases.length);
  const out = { split: h.split };
  for (const a of arms) {
    const s = (out[a] = {
      invalid: 0,
      negative: 0,
      leaks: 0,
      positive: 0,
      edges: 0,
      endpoints: 0,
      need: 0,
      extensions: 0,
      unnecessary: 0,
      missing: 0,
      wrong: 0,
      parentPresent: 0,
      parentCorrect: 0,
      customParentCorrect: 0,
      qualifiers: 0,
      qualifierHits: 0,
      strict: 0,
      roleAware: 0,
      strictPrecisionHits: 0,
      paths: 0,
      reachable: 0,
      growth: [],
      details: [],
    });
    const words = new Set(),
      names = new Map(),
      calls = { form: [], structure: [], full: [] };
    for (const m of modes)
      s[m] = { correct: 0, pass: 0, n: 0, byTask: [], failed: [] };
    for (const [i, c] of cases.entries()) {
      const group = rs.slice(i * 3, i * 3 + 3);
      assert.equal(group.map((x) => x.arm).join(''), order(i));
      const x = group.find((r) => r.arm === a);
      assert.equal(c.name, x.name);
      calls.form.push(x.form);
      assert.equal(x.form.inputHash, hash(JSON.stringify(statements(c))));
      const { edges, invalid } = extract(c, a, x.form);
      s.invalid += +invalid;
      s.edges += edges.length;
      const ids = retrieve(c, edges);
      assert.deepEqual(x.ids, ids);
      const details = { name: c.name, errors: [], custom: [], missed: [] };
      for (const [j, [, src, tgt, parent, pattern, q]] of c.rows.entries()) {
        const id = j + 1,
          e = edges.find((v) => v.id === id),
          p = e?.predicate,
          base = d.builtins.includes(p),
          sub = a === 'E' ? e?.customPredicate : base ? null : p;
        if (sub) {
          words.add(sub);
          s.extensions++;
          details.custom.push([id, p, sub]);
        }
        if (!src) {
          s.negative++;
          if (e) s.leaks++;
          continue;
        }
        s.positive++;
        s.need += +!!pattern;
        const endpoints =
          !!e && norm(src) === norm(e.source) && norm(tgt) === norm(e.target);
        s.endpoints += +endpoints;
        const goodParent = endpoints && p === parent;
        s.parentPresent += +base;
        s.parentCorrect += +goodParent;
        if (sub && goodParent) s.customParentCorrect++;
        const missing = !!pattern && !sub,
          extra = !pattern && !!sub,
          bad = !!pattern && !!sub && !match(pattern, sub);
        s.missing += +missing;
        s.unnecessary += +extra;
        s.wrong += +bad;
        if (sub && pattern) {
          if (!names.has(pattern)) names.set(pattern, new Set());
          names.get(pattern).add(sub);
        }
        const criteria = Object.entries(q);
        s.qualifiers += criteria.length;
        const hits = criteria.filter(
          ([k, re]) => endpoints && match(re, e.q[k]),
        ).length;
        s.qualifierHits += hits;
        const qualifiers = hits === criteria.length;
        const relation =
          goodParent || (a === 'D' && endpoints && !!sub && !!pattern && !bad);
        const ok = relation && qualifiers && !extra && !missing && !bad;
        const role =
          missing &&
          goodParent &&
          qualifiers &&
          [e.q.sourceRole, e.q.targetRole].some((v) => match(pattern, v));
        s.strict += +ok;
        s.roleAware += +(ok || role);
        if (ok && e) s.strictPrecisionHits++;
        if (!ok)
          details.errors.push({
            id,
            endpoints,
            goodParent,
            qualifiers,
            extra,
            missing,
            bad,
            role,
          });
      }
      s.growth.push(words.size);
      s.details.push(details);
      for (const [, , gold] of c.tasks) {
        s.paths++;
        s.reachable += +gold.every((n) => ids.includes(n));
      }
      for (const m of modes) {
        const r = x[m];
        calls[m].push(r);
        assert.equal(
          r.inputHash,
          hash(JSON.stringify(input(c, edges, ids, m))),
        );
        let answers = [];
        try {
          const data = JSON.parse(r.text);
          if (
            !r.error &&
            Array.isArray(data.answers) &&
            data.answers.length === c.tasks.length
          )
            answers = data.answers;
        } catch {}
        for (const [j, [, expected, gold]] of c.tasks.entries()) {
          const y = answers[j],
            correct =
              typeof y?.value === 'string' && norm(y.value) === norm(expected);
          const pass =
            correct &&
            Array.isArray(y.sources) &&
            y.sources.length === gold.length &&
            gold.every((n) => y.sources.includes(n) && ids.includes(n));
          s[m].n++;
          s[m].correct += +correct;
          s[m].pass += +pass;
          s[m].byTask[j] = (s[m].byTask[j] || 0) + Number(pass);
          if (!pass) s[m].failed.push([c.name, j + 1]);
        }
      }
    }
    s.vocabulary = [...words].sort();
    s.fragments = [...names.values()].reduce((n, set) => n + set.size - 1, 0);
    s.usage = Object.fromEntries(
      Object.entries(calls).map(([k, rows]) => [k, usage(rows)]),
    );
  }
  console.log(JSON.stringify(out, null, 2));
}
async function main([split, file, entry]) {
  if (split === 'score') return score(file);
  assert(['dev', 'regression', 'final'].includes(split));
  if (split !== 'dev')
    assert.deepEqual(lock, JSON.parse(fs.readFileSync(release)));
  const sdk = await import(require('node:url').pathToFileURL(entry).href);
  assert.equal(sdk.VERSION, d.sdk);
  const agentDir =
      process.env.PI_CODING_AGENT_DIR || path.join(os.homedir(), '.pi/agent'),
    model = agent.modelConfig('show', undefined, agentDir);
  assert.equal(model.provider + '/' + model.id, d.model);
  const runtime = await sdk.ModelRuntime.create({
    authPath: path.join(agentDir, 'auth.json'),
    modelsPath: path.join(agentDir, 'models.json'),
    allowModelNetwork: false,
  });
  const actual = runtime.getModel(model.provider, model.id);
  assert(actual);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'optional21-'));
  async function call(prompt, input) {
    const options = agent.options(
      sdk,
      runtime,
      actual,
      { root },
      agentDir,
      () => {},
      null,
    );
    options.customTools = [];
    options.tools = [];
    options.resourceLoader.getSystemPrompt = () => prompt;
    const r = { inputHash: hash(JSON.stringify(input)), tokens: 0 };
    const start = performance.now();
    const { session, modelFallbackMessage } =
      await sdk.createAgentSession(options);
    const timer = setTimeout(() => void session.abort(), 120000);
    try {
      assert(
        !session.sessionFile &&
          !session.getActiveToolNames().length &&
          !modelFallbackMessage,
      );
      await session.prompt(JSON.stringify(input));
      const msg = session.messages.at(-1);
      assert.equal(msg.provider + '/' + msg.model, d.model);
      r.tokens = msg.usage.totalTokens;
      r.text = session.getLastAssistantText();
      assert.equal(msg.stopReason, 'stop');
    } catch (e) {
      r.error = e.code || 'failed';
    } finally {
      clearTimeout(timer);
      await session.dispose();
    }
    r.ms = Math.round(performance.now() - start);
    return r;
  }
  try {
    fs.writeFileSync(
      file,
      JSON.stringify({
        split,
        lock,
        model: d.model,
        sdk: sdk.VERSION,
        node: process.version,
      }) + '\n',
      { flag: 'wx' },
    );
    for (const [i, c] of d[split].entries()) {
      const batch = {};
      for (const arm of order(i)) {
        const form = await call(system(arm), statements(c));
        const { edges } = extract(c, arm, form);
        batch[arm] = { name: c.name, arm, form, ids: retrieve(c, edges) };
      }
      for (const [j, m] of (i % 2 ? [...modes].reverse() : modes).entries())
        for (const arm of order(i + j + 1)) {
          const x = batch[arm];
          x[m] = await call(
            reader,
            input(c, extract(c, arm, x.form).edges, x.ids, m),
          );
        }
      fs.appendFileSync(
        file,
        Object.values(batch)
          .map((x) => JSON.stringify(x) + '\n')
          .join(''),
      );
      console.error('collected', i + 1);
    }
    score(file);
    if (split === 'dev')
      fs.writeFileSync(release, JSON.stringify(lock, null, 2) + '\n', {
        flag: 'wx',
      });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}
main(process.argv.slice(2)).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
