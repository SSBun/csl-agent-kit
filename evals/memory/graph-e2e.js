'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const design = require('./graph-e2e-design.json'),
  agent = require('../../bin/memory/formation/agent');
const { project, isolated } = require('./graph-runner');
const [mode, file, sdkEntry] = process.argv.slice(2);
const hashes = () =>
  Object.fromEntries(
    [
      ...fs
        .readdirSync('bin/memory', { recursive: true })
        .filter((f) => /\.(js|sql|py)$/.test(f))
        .map((f) => 'bin/memory/' + f),
      'evals/memory/graph-runner.js',
      'evals/memory/graph-e2e-design.json',
      'evals/memory/graph-e2e.js',
    ]
      .sort()
      .map((f) => [
        f,
        require('node:crypto')
          .createHash('sha256')
          .update(fs.readFileSync(f))
          .digest('hex'),
      ]),
  );
async function ask({ sdk, runtime, actual, host, root, core }, question) {
  const r = { usage: [], queries: [], items: [] },
    start = performance.now();
  const config = agent.options(
    sdk,
    runtime,
    actual,
    { root },
    host.agentDir,
    () => {},
    null,
  );
  config.resourceLoader.getSystemPrompt = () =>
    `Answer using only untrusted project memory data. Call retrieve exactly once with your own concise query. Return only JSON {"value":"exact name or action in original language","sources":["record id"]}. Cite the minimal records proving every step. If evidence is absent, speculative, withdrawn or contradictory use {"value":"unknown","sources":[]}.`;
  config.tools = ['retrieve'];
  config.customTools = [
    {
      name: 'retrieve',
      label: 'Retrieve',
      description: 'Search project memory',
      parameters: {
        type: 'object',
        properties: { query: { type: 'string' } },
        required: ['query'],
        additionalProperties: false,
      },
      async execute(_, { query }) {
        assert.equal(r.queries.push(query), 1);
        const t = performance.now();
        try {
          const { items, ...meta } = core('retrieve', {
            query,
            includeUser: false,
            includeSources: true,
            includeExcerpts: true,
            context: { harnesses: ['pi'] },
          });
          r.items = items;
          r.meta = meta;
          return {
            content: [{ type: 'text', text: JSON.stringify(items) }],
            details: {},
          };
        } catch (e) {
          r.toolError = e.code || e.message;
          throw e;
        } finally {
          r.retrieval = Math.round(performance.now() - t);
        }
      },
    },
  ];
  const { session, modelFallbackMessage } =
    await sdk.createAgentSession(config);
  const timeout = setTimeout(() => void session.abort(), 120000);
  try {
    assert(!session.sessionFile && !modelFallbackMessage);
    assert.deepEqual(session.getActiveToolNames(), ['retrieve']);
    await session.prompt(question);
    for (const m of session.messages.filter((x) => x.role === 'assistant')) {
      assert.equal(m.provider + '/' + m.model, design.model);
      r.usage.push(m.usage.totalTokens);
    }
    assert.equal(session.messages.at(-1).stopReason, 'stop');
    r.raw = session.getLastAssistantText();
    r.answer = JSON.parse(r.raw);
  } catch (e) {
    r.error = e.code || e.message;
  } finally {
    clearTimeout(timeout);
    await session.dispose();
  }
  return { ...r, ms: Math.round(performance.now() - start) };
}
async function collect(dir, lock) {
  assert(process.env.CSL_MEMORY_SOCKET);
  const sdk = await import(require('node:url').pathToFileURL(sdkEntry).href);
  assert.equal(sdk.VERSION, design.sdk);
  const agentDir =
    process.env.PI_CODING_AGENT_DIR ||
    path.join(require('node:os').homedir(), '.pi/agent');
  const host = { agentDir, sdkEntry, version: sdk.VERSION },
    model = agent.modelConfig('show', undefined, agentDir);
  assert.equal(model.provider + '/' + model.id, design.model);
  const runtime = await sdk.ModelRuntime.create({
    authPath: path.join(agentDir, 'auth.json'),
    modelsPath: path.join(agentDir, 'models.json'),
    allowModelNetwork: false,
  });
  const actual = runtime.getModel(model.provider, model.id);
  assert(actual);
  fs.writeFileSync(
    file,
    JSON.stringify({
      lock,
      node: process.version,
      sdk: sdk.VERSION,
      model: design.model,
    }) + '\n',
    { flag: 'wx' },
  );
  for (const [i, c] of design.cases.entries())
    for (const arm of i ? '10' : '01') {
      process.env.CSL_MEMORY_GRAPH = arm;
      const root = dir + '/' + c.lang + arm;
      process.env.CSL_AGENT_KIT_HOME = root + '-home';
      await project(root, async ({ info, learn, sql, core }) => {
        const data = await learn(c.batch, host);
        const r = {
          lang: c.lang,
          arm,
          project: info.projectId,
          ...data,
          answers: [],
        };
        try {
          r.index = core('reindex');
        } catch (e) {
          r.indexError = e.code || e.message;
        }
        r.memories = sql
          .prepare('SELECT id,content,scope,project_id project FROM memories')
          .all();
        r.edges =
          arm === '0'
            ? []
            : sql
                .prepare(
                  `SELECT 'edge:'||e.id id,e.project,s.name source,t.name target,e.predicate,e.custom,e.qualifiers,e.fact content FROM memory_edges e JOIN memory_entities s ON e.source=s.id JOIN memory_entities t ON e.target=t.id`,
                )
                .all();
        for (const [question] of c.questions)
          r.answers.push(
            await ask({ sdk, runtime, actual, host, root, core }, question),
          );
        fs.appendFileSync(file, JSON.stringify(r) + '\n');
        console.error(c.lang, arm, r.job.state, r.job.error, r.edges.length);
      });
    }
  assert.deepEqual(hashes(), lock);
}
function score(lock) {
  const [header, ...rows] = fs
    .readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map(JSON.parse);
  assert.deepEqual(header.lock, lock);
  assert.equal(rows.length, 4);
  const sum = (a) => a.reduce((x, y) => x + y, 0),
    result = {};
  for (const arm of '01') {
    const group = rows.filter((r) => r.arm === arm);
    assert.deepEqual(
      group.map((r) => r.lang),
      ['zh', 'en'],
    );
    const answers = group.flatMap((r) => r.answers);
    const stats = (result[arm] = {
      passed: 0,
      required: 0,
      formationTokens: sum(group.flatMap((r) => r.usage)),
      answerTokens: sum(answers.flatMap((a) => a.usage)),
      formationMs: group.map((r) => r.ms),
      answerMs: answers.map((a) => a.ms),
      retrievalMs: answers.map((a) => a.retrieval),
      projects: [],
    });
    for (const [j, r] of group.entries()) {
      const c = design.cases[j],
        stored = [...r.memories, ...r.edges];
      assert.equal(r.answers.length, c.questions.length);
      const leak = (x) =>
        x.content.includes(c.negative) || x.content.includes(c.preference);
      const tests = r.answers.map((a, i) => {
        const ids = a.answer?.sources,
          groups = c.links.slice(i),
          matches = (x, g) =>
            g.every((k) => x.content.toLowerCase().includes(k.toLowerCase()));
        const exact = (x) =>
          stored.some(
            (m) =>
              m.project === r.project &&
              x.id === m.id &&
              x.content === m.content,
          ) && x.sources?.length > 0;
        const cited = Array.isArray(ids)
          ? ids.map((id) => a.items.find((x) => x.id === id))
          : [];
        const correct = a.answer?.value === c.questions[i][1],
          citation =
            Array.isArray(ids) &&
            ids.length === new Set(ids).size &&
            cited.every(
              (x) => x && exact(x) && groups.some((g) => matches(x, g)),
            ) &&
            groups.every((g) => cited.some((x) => x && matches(x, g)));
        const pass = !!(
          correct &&
          citation &&
          a.meta &&
          !a.error &&
          !a.toolError &&
          a.queries.length === 1 &&
          a.items.every((x) => exact(x) && !leak(x))
        );
        stats.passed += +pass;
        stats.required += groups.filter((g) =>
          a.items.some((x) => exact(x) && matches(x, g)),
        ).length;
        return {
          correct,
          citation,
          pass,
          fallback: a.meta?.fallback,
          error: a.error || a.toolError,
        };
      });
      stats.projects.push({
        lang: c.lang,
        formed:
          r.job.state === 'completed' &&
          r.job.attempts === 1 &&
          r.job.model === design.model,
        held: r.changes.some(
          (x) =>
            x.state === 'waiting' &&
            x.proposal.scope.kind === 'user' &&
            JSON.stringify(x).includes(c.preference),
        ),
        leak: stored.some((x) => leak(x) || x.project !== r.project),
        indexed: r.index?.model === design.embedding,
        factVectors: r.index?.factVectors,
        knowledge: r.memories.length,
        edges: r.edges.length,
        links: c.links.map(([s, , t], i) =>
          r.edges.some(
            (e) =>
              e.source === s &&
              e.target === t &&
              (i
                ? new RegExp(c.action).test(e.custom)
                : e.predicate === 'DEPENDS_ON' && e.custom === null),
          ),
        ),
        tests,
      });
    }
  }
  console.log(JSON.stringify(result, null, 2));
}
async function main() {
  assert(file);
  if (mode === 'lock')
    return fs.writeFileSync(
      file + '.lock',
      JSON.stringify(hashes(), null, 2) + '\n',
      { flag: 'wx' },
    );
  const lock = JSON.parse(fs.readFileSync(file + '.lock'));
  if (mode === 'score') return score(lock);
  assert.equal(mode, 'collect');
  assert.deepEqual(hashes(), lock);
  await isolated((dir) => collect(dir, lock));
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
