'use strict';
// Replay the recorded extraction responses and exact queries against the current production CLI.
const { isolated, project } = require('./graph-runner');
const fs = require('node:fs'),
  assert = require('node:assert/strict'),
  path = require('node:path');
const { execFileSync } = require('node:child_process');
const design = require('./graph-e2e-design.json');
const raw = fs
  .readFileSync(path.join(__dirname, 'graph-e2e-results.jsonl'), 'utf8')
  .trim()
  .split('\n')
  .slice(1)
  .map(JSON.parse);
assert.equal(raw.length, 4);
for (const row of raw)
  if (row.arm === '1') row.raw = require('./graph-legacy-input')(row.raw);
isolated(async (dir) => {
  const observations = [];
  for (const r of raw) {
    const c = design.cases.find((x) => x.lang === r.lang),
      root = dir + '/' + r.lang + r.arm;
    process.env.CSL_MEMORY_GRAPH = r.arm;
    process.env.CSL_AGENT_KIT_HOME = root + '-home';
    await project(root, async ({ core, learn, sql }) => {
      const job = await learn(c.batch, {}, async () =>
        r.arm === '1'
          ? require('../../bin/memory/formation/graph-contract').normalize(
              r.raw,
            )
          : r.raw,
      );
      assert.equal(job.job.state, 'completed');
      if (process.env.CSL_MEMORY_SOCKET) {
        const index = core('reindex');
        assert.equal(index.model, design.embedding);
        if (r.arm === '1') assert.equal(index.factVectors, 2);
      }
      function cli(input, env = {}) {
        const buffer = execFileSync(
          process.execPath,
          [
            'bin/csl-agent-kit.js',
            'memory',
            'retrieve',
            '--workspace',
            root,
            '--json',
            '--input-file',
            '-',
          ],
          {
            input: JSON.stringify({ includeUser: false, ...input }),
            env: { ...process.env, NODE_NO_WARNINGS: '1', ...env },
          },
        );
        const response = JSON.parse(buffer);
        assert(response.ok);
        if (input.budget) assert(buffer.length <= input.budget.maxOutputBytes);
        return response.data;
      }
      const coverage = [];
      for (const [i, a] of r.answers.entries()) {
        const query = a.queries[0];
        const data = cli({
          query,
          includeSources: true,
          includeExcerpts: true,
          context: { harnesses: ['pi'] },
        });
        assert(
          !data.items.some(
            (x) =>
              x.content.includes(c.preference) ||
              x.content.includes(c.negative),
          ),
        );
        const covered = c.links
          .slice(i)
          .every((g) =>
            data.items.some(
              (x) =>
                g.every((k) =>
                  x.content.toLowerCase().includes(k.toLowerCase()),
                ) && x.sources.length,
            ),
          );
        if (i !== 2) coverage.push(covered);
        if (r.arm === '1') {
          assert(covered);
          if (process.env.CSL_MEMORY_SOCKET) assert(!data.fallback);
          const offline = cli(
            { query },
            { CSL_MEMORY_SOCKET: '', CSL_MEMORY_SQLITE_CLI: '1' },
          );
          assert.equal(offline.fallback, 'MODEL_DISABLED');
          if (i < 2) assert(offline.items.some((x) => x.edgeId));
        }
      }
      const small = cli({
        query: c.links[0][0],
        budget: { maxItems: 1, maxOutputBytes: 850, maxChars: 9 },
      });
      assert(small.items.length <= 1);
      if (r.arm === '1') {
        const edge = cli({ query: c.links[0][0], predicate: 'ASSOCIATED_WITH' })
          .items[0];
        assert.equal(edge.target, c.links[1][2]);
        assert.equal(
          cli({ query: c.links[0][0], customPredicate: edge.customPredicate })
            .items.length,
          1,
        );
        assert.equal(
          cli({ query: c.links[0][0], entityId: edge.sourceId }).items.length,
          2,
        );
        assert.equal(
          cli({ query: c.links[0][0], validAt: '2001-01-01T00:00:00Z' }).items
            .length,
          0,
        );
        assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(), []);
      }
      observations.push({
        lang: c.lang,
        arm: r.arm,
        coverage,
        vector: !!process.env.CSL_MEMORY_SOCKET,
      });
    });
  }
  console.log(JSON.stringify(observations));
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
