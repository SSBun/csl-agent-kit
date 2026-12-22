'use strict';
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const { runMemory } = require('../../bin/memory/core'),
  q = require('../../bin/memory/formation/queue'),
  worker = require('../../bin/memory/formation/worker'),
  agent = require('../../bin/memory/formation/agent');
const { decide } = require('../../bin/memory/formation/decisions');
const { DatabaseSync } = require('node:sqlite');
async function project(root, work) {
  fs.mkdirSync(root);
  const core = (op, input = {}) => {
    const r = runMemory(op, input, { workspace: root });
    assert(r.ok, r.error?.message);
    return r.data;
  };
  const info = core('init'),
    p = q.project(root),
    db = q.open(p, true),
    owner = 'synthetic';
  const sql = new DatabaseSync(
    path.join(process.env.CSL_AGENT_KIT_HOME, 'memory/memory.sqlite'),
    { readOnly: true },
  );
  let n = 0;
  try {
    q.toggle(db, true);
    const { epoch } = q.state(db);
    assert(worker.claim(db, epoch, owner));
    async function learn(texts, host, extractor) {
      const session = 'batch-' + ++n;
      q.baseline(db, epoch, session, []);
      const entries = texts.map((content, i) => ({
        id: 'u' + i,
        type: 'message',
        message:
          typeof content === 'string' ? { role: 'user', content } : content,
      }));
      if (!q.capture(db, epoch, session, session, entries))
        return { skipped: true };
      const result = { usage: [], requests: [] },
        start = performance.now();
      await worker.processOne({
        db,
        p,
        epoch,
        owner,
        host,
        signal: AbortSignal.timeout(120000),
        reviewer: extractor ? require('./fixture-review') : agent.extract,
        extractor:
          extractor ||
          ((args) =>
            agent.extract({
              ...args,
              onUsage: (u) => (result.usage = u.map((x) => x.totalTokens)),
              onResponse: (r) => (result.raw = r),
              onContract: (a) => result.requests.push(a),
            })),
      });
      result.ms = Math.round(performance.now() - start);
      result.job = db
        .prepare('SELECT state,error,attempts,model FROM jobs WHERE session=?')
        .get(session);
      result.changes = db
        .prepare(
          'SELECT c.id,c.state,c.error,c.proposal,c.result FROM changes c JOIN jobs j ON c.job=j.id WHERE j.session=?',
        )
        .all(session)
        .map((c) => ({
          ...c,
          proposal: JSON.parse(c.proposal),
          result: JSON.parse(c.result),
        }));
      return result;
    }
    await work({
      info,
      core,
      sql,
      learn,
      approve: (id, yes = true) => decide(db, p, id, yes, epoch),
      db,
    });
  } finally {
    sql.close();
    q.toggle(db, false);
    db.close();
  }
}
async function isolated(work) {
  for (const k of Object.keys(process.env))
    if (
      k.startsWith('GIT_') ||
      [
        'CSL_TEMPORAL_FORMATION',
        'CSL_FORMATION_CONTRACT',
        'CSL_MEMORY_SQLITE_CLI',
        'CSL_MEMORY_EMBEDDING_DIR',
      ].includes(k)
    )
      delete process.env[k];
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'm22-'));
  process.env.CSL_AGENT_KIT_HOME = dir + '/home';
  try {
    await work(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
module.exports = { isolated, project };
