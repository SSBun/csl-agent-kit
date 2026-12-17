'use strict';
// Synthetic host events, real detached Worker, saved Pi model and separate CLI processes.
const { isolated } = require('./graph-runner');
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { bind } = require('../../bin/memory/formation/bridge');
const { setTimeout: wait } = require('node:timers/promises');
const { modelConfig } = require('../../bin/memory/formation/agent');
isolated(async (dir) => {
  delete process.env.CSL_MEMORY_GRAPH;
  const cwd = dir + '/demo';
  fs.mkdirSync(cwd);
  const cli = (...args) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        [
          'bin/csl-agent-kit.js',
          'memory',
          ...args,
          '--workspace',
          cwd,
          '--json',
        ],
        { env: { ...process.env, NODE_NO_WARNINGS: '1' } },
      ),
    ).data;
  const events = {},
    entries = [];
  const ctx = {
    cwd,
    hasUI: false,
    sessionManager: {
      getSessionId: () => 'synthetic',
      getBranch: () => entries,
    },
  };
  const agentDir =
    process.env.PI_CODING_AGENT_DIR || path.join(os.homedir(), '.pi/agent');
  const sdkEntry = path.resolve(process.argv[2]),
    sdk = await import(require('node:url').pathToFileURL(sdkEntry).href);
  const model = modelConfig('show', undefined, agentDir);
  assert.equal(
    model.provider + '/' + model.id,
    require('./graph-e2e-design.json').model,
  );
  const id = cli('init').projectId;
  cli('agent', 'enable', id);
  try {
    bind(
      {
        on: (k, h) => {
          events[k] = h;
        },
      },
      { sdkEntry, version: sdk.VERSION, agentDir },
    );
    events.session_start({}, ctx);
    entries.push(
      {
        id: 'u',
        type: 'message',
        message: {
          role: 'user',
          content:
            'Permanent project decision: Vesper uses Lark as its default production database.',
        },
      },
      {
        id: 'a',
        type: 'message',
        message: {
          role: 'assistant',
          content: 'Acknowledged.',
          stopReason: 'stop',
        },
      },
    );
    events.agent_settled({ aborted: false }, ctx);
    events.agent_settled({ aborted: false }, ctx);
    let job;
    for (let i = 0; i < 150; i++) {
      await wait(1000);
      const status = cli('agent', 'status');
      assert.equal(status.jobs.length, 1);
      job = status.jobs[0];
      if (job.error || job.state === 'completed' || job.state === 'failed')
        break;
    }
    assert.equal(job.state, 'completed', JSON.stringify(job));
    assert.equal(job.attempts, 1);
    const index = cli('reindex', '--scope', 'project');
    const data = cli('retrieve', '--query', 'Vesper');
    console.log(
      JSON.stringify({
        job,
        index,
        items: data.items,
        fallback: data.fallback,
      }),
    );
    assert(
      data.items.some(
        (x) =>
          x.source === 'Vesper' &&
          x.target === 'Lark' &&
          x.predicate === 'USES' &&
          x.customPredicate === null &&
          x.qualifiers.default === true &&
          x.qualifiers.environment === 'production' &&
          x.qualifiers.targetRole === 'database' &&
          x.channels.includes('vector'),
      ),
    );
  } finally {
    events.session_shutdown?.();
    cli('agent', 'disable');
    assert.equal(cli('agent', 'status').enabled, false);
    await wait(1500);
  }
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
