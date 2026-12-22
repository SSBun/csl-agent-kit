'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const {
  normalize,
  attach,
  schema,
} = require('../../bin/experimental/formation-contract');
const { setup } = require('./auto-fact');
const { processOne } = require('../../bin/memory/formation/worker');
const original = fs
  .readFileSync(path.join(__dirname, 'contract-dev.jsonl'), 'utf8')
  .trim()
  .split('\n')
  .slice(1)
  .map(JSON.parse)
  .find((x) => x.arm === 'B' && x.index === 0).raw;
const mutations = {
  version: (c, f, r) => (r.version = 'formation_v2'),
  unknown: (c) => (c.approved = true),
  extraDate: (c) => (c.candidate.metadata.effectiveAt = '2025-01-01T00:00:00Z'),
  receipt: (c, f) => (f.recordedAt = '2025-01-01T00:00:00Z'),
  revision: (c, f) => (f.replace = 7),
  missing: (c) => delete c.assessment.verified,
  stringBool: (c) => (c.assessment.verified = 'true'),
  numeric: (c) => (c.candidate.metadata.value = 5),
  partial: (c) =>
    Object.assign(c.candidate.metadata, {
      subject: 'Ember',
      key: 'backend',
      value: null,
    }),
  overflow: (c, f) => (c.facts = Array(5).fill(f)),
  verb: (c, f) => (f.relation = 'BUILT_WITH'),
  scope: (c) => (c.scope = 'user'),
  exact: (c, f) => (f.time = 'exact'),
  guess: (c, f) => (f.validFrom = '2025-05-02T12:00:00Z'),
  badDate: (c, f) => {
    f.time = 'exact';
    f.validFrom = '2025-02-30T00:00:00Z';
    c.candidate.content = c.quote += ' ' + f.validFrom;
  },
  endpoint: (c, f) => (f.source = 'Marigold'),
  stale: (c) =>
    (c.target = { id: 'old', action: 'revise', expectedRevision: 1 }),
  supporting: (c) => (c.supporting = [{ entry: 'u1', quote: 'missing' }]),
  citation: (c) => (c.entry = 'nonexistent'),
  inserted: (c) => (c.candidate.content = c.quote += ' extra claim'),
};
async function main() {
  const results = {};
  for (const api of ['openai-responses', 'openai-completions', 'other']) {
    const agent = { onPayload: async (body) => ({ ...body, preserved: true }) };
    const mode = attach(agent, api);
    const body = await agent.onPayload({ text: { verbosity: 'low' } });
    assert(body.preserved);
    assert.equal(body.text.verbosity, 'low');
    if (api === 'other') {
      assert.equal(mode, 'local');
      assert(!body.text.format && !body.response_format);
      continue;
    }
    const format = body.text.format || body.response_format.json_schema;
    assert.equal(format.strict, true);
    assert.deepEqual(format.schema, schema);
  }
  for (const [key, mutate] of Object.entries(mutations)) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-boundary-'));
    let env, db;
    try {
      env = setup(root, 'B');
      const raw = structuredClone(original),
        c = raw.candidates[0];
      c.entry = 'u1';
      env.capture(c.quote);
      mutate(c, c.facts[0], raw);
      await processOne({
        ...env,
        host: {
          agentDir:
            process.env.PI_CODING_AGENT_DIR ||
            path.join(os.homedir(), '.pi/agent'),
        },
        signal: AbortSignal.timeout(5000),
        reviewer: require('./fixture-review'),
        extractor: async () => normalize(raw),
      });
      const { error } = env.db.prepare('SELECT error FROM jobs').get();
      assert.equal(
        error,
        ['citation', 'supporting', 'inserted'].includes(key)
          ? 'EVIDENCE_MISMATCH'
          : 'INVALID_RESPONSE',
        key,
      );
      assert.equal(env.db.prepare('SELECT count(*) n FROM changes').get().n, 0);
      db = new DatabaseSync(env.file, { readOnly: true });
      for (const table of ['memories', 'fact_edges', 'fact_nodes'])
        assert.equal(db.prepare(`SELECT count(*) n FROM ${table}`).get().n, 0);
      results[key] = error;
    } finally {
      db?.close();
      env?.db.close();
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
  const swapped = structuredClone(original),
    f = swapped.candidates[0].facts[0];
  [f.source, f.target] = [f.target, f.source];
  normalize(swapped);
  console.log(
    JSON.stringify(
      {
        rejected: results,
        transportShapes: ['openai-responses', 'openai-completions', 'local'],
        reversedRelationPassesLocalValidation: true,
      },
      null,
      2,
    ),
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
