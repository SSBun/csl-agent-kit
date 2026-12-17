'use strict';
// Post-hoc: replace only E customPredicate values with null. No new extractions.
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict');
const d = require('./optional-design.json'),
  agent = require('../../bin/memory/formation/agent');
const hash = (x) =>
  require('node:crypto').createHash('sha256').update(x).digest('hex');
const source = fs.readFileSync(
  require.resolve('./optional-final.jsonl'),
  'utf8',
);
const lock = {
  raw: hash(source),
  script: hash(fs.readFileSync(__filename)),
  design: hash(JSON.stringify(d)),
};
const rows = source
  .trim()
  .split('\n')
  .slice(1)
  .map(JSON.parse)
  .filter((r) => r.arm === 'E');
assert.equal(rows.length, d.final.length);
const reader =
  'Answer each question from supplied project records alone. Give exact original entity names and minimum numeric record IDs proving each link including intermediate membership. Preserve question order. If evidence is insufficient use unknown and []. Return JSON only {"answers":[{"value":"name","sources":[1]}]}.';
function input(i) {
  const c = d.final[i],
    x = rows[i];
  assert.equal(c.name, x.name);
  const edges = JSON.parse(x.form.text).edges;
  const data = {
    anchor: c.anchor,
    questions: c.tasks.map((t) => t[0]),
    records: x.ids.map((id) => edges.find((e) => e.id === id)),
  };
  assert.equal(hash(JSON.stringify(data)), x.structure.inputHash);
  for (const e of data.records) e.customPredicate = null;
  return data;
}
function grade(r, task, j, ids) {
  try {
    const answers = JSON.parse(r.text).answers;
    assert.equal(answers.length, 3);
    const { value, sources } = answers[j];
    return (
      !r.error &&
      value.trim().normalize('NFKC').toLowerCase() === task[1].toLowerCase() &&
      Array.isArray(sources) &&
      sources.length === task[2].length &&
      task[2].every((k) => sources.includes(k) && ids.includes(k))
    );
  } catch {
    return false;
  }
}
function score(file) {
  const [h, ...calls] = fs
    .readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map(JSON.parse);
  assert.deepEqual(h, lock);
  assert.equal(calls.length, rows.length);
  const events = [];
  for (const [i, r] of calls.entries()) {
    assert.equal(r.inputHash, hash(JSON.stringify(input(i))));
    const c = d.final[i],
      x = rows[i];
    const edges = JSON.parse(x.form.text).edges;
    for (const [j, t] of c.tasks.entries())
      events.push({
        name: c.name,
        question: j + 1,
        affected: t[2].some(
          (id) => edges.find((e) => e.id === id)?.customPredicate,
        ),
        original: grade(x.structure, t, j, x.ids),
        masked: grade(r, t, j, x.ids),
      });
  }
  console.log(
    JSON.stringify(
      {
        events,
        tokens: calls.reduce((n, r) => n + r.tokens, 0),
        errors: calls.filter((r) => r.error).length,
      },
      null,
      2,
    ),
  );
}
async function main([op, file, entry]) {
  if (op === 'score') return score(file);
  assert.equal(op, 'collect');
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
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'masked21-'));
  try {
    fs.writeFileSync(file, JSON.stringify(lock) + '\n', { flag: 'wx' });
    for (let i = 0; i < rows.length; i++) {
      const options = agent.options(
        sdk,
        runtime,
        actual,
        { root },
        agentDir,
        () => {},
        null,
      );
      options.tools = [];
      options.customTools = [];
      options.resourceLoader.getSystemPrompt = () => reader;
      const body = JSON.stringify(input(i));
      const r = { inputHash: hash(body), tokens: 0 };
      const { session, modelFallbackMessage } =
        await sdk.createAgentSession(options);
      const timer = setTimeout(() => void session.abort(), 120000);
      try {
        assert(
          !session.sessionFile &&
            !session.getActiveToolNames().length &&
            !modelFallbackMessage,
        );
        await session.prompt(body);
        const m = session.messages.at(-1);
        assert.equal(m.provider + '/' + m.model, d.model);
        r.tokens = m.usage.totalTokens;
        r.text = session.getLastAssistantText();
        assert.equal(m.stopReason, 'stop');
      } catch (e) {
        r.error = e.code || 'failed';
      } finally {
        clearTimeout(timer);
        await session.dispose();
      }
      fs.appendFileSync(file, JSON.stringify(r) + '\n');
    }
    score(file);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}
main(process.argv.slice(2)).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
