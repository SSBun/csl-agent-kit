#!/usr/bin/env node
'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const q = require('../memory/formation/queue');
const { control } = require('../memory/formation/control');
const { wake } = require('../memory/formation/bridge');
function main([action, directory, value, ...extra]) {
  if (action === '--help')
    return {
      usage:
        'node bin/experimental/temporal-form.js enable|enqueue|status|show|approve|reject|retry|disable DIRECTORY [ID]. Set PI_SDK_ENTRY for enqueue and retry. Supply a JSON array of visible messages to enqueue.',
    };
  if (!directory || extra.length) throw Error('See --help');
  const root = fs.realpathSync(directory);
  process.env.CSL_AGENT_KIT_HOME = path.join(root, 'private');
  process.env.CSL_TEMPORAL_FORMATION = '1';
  for (const k of Object.keys(process.env))
    if (k.startsWith('GIT_')) delete process.env[k];
  const p = q.project(root);
  if (p.root !== root || !require('./auto-facts').enabled(p))
    throw Error('Use a temporal-cli experimental project');
  if (!['enqueue', 'retry'].includes(action))
    return control('agent', value ? [action, value] : [action], root);
  const sdkEntry = process.env.PI_SDK_ENTRY;
  if (
    !sdkEntry ||
    !path.isAbsolute(sdkEntry) ||
    !fs.statSync(sdkEntry).isFile()
  )
    throw Error('Set PI_SDK_ENTRY to the trusted absolute Pi SDK entry');
  const host = {
    sdkEntry,
    version: JSON.parse(
      fs.readFileSync(
        path.resolve(path.dirname(sdkEntry), '../package.json'),
        'utf8',
      ),
    ).version,
    agentDir:
      process.env.PI_CODING_AGENT_DIR ||
      path.join(os.homedir(), '.pi', 'agent'),
  };
  const db = q.open(p);
  if (!db) throw Error('Enable the experimental queue first');
  try {
    const { enabled, epoch } = q.state(db);
    if (!enabled) throw Error('Queue disabled');
    let result;
    if (action === 'retry') result = control('agent', [action, value], root);
    else {
      if (value) throw Error('Unexpected ID');
      const messages = JSON.parse(fs.readFileSync(0, 'utf8'));
      if (
        !Array.isArray(messages) ||
        !messages.length ||
        messages.some(
          (m) =>
            !['user', 'assistant'].includes(m.role) ||
            typeof m.text !== 'string' ||
            !m.text.trim(),
        ) ||
        Buffer.byteLength(JSON.stringify(messages)) > 48000
      )
        throw Error(
          'Expected visible messages with role and text (48 KB maximum)',
        );
      const session = q.hash(messages),
        entries = messages.map(({ role, text }, i) => ({
          id: `e${i}`,
          type: 'message',
          message: { role, content: text, stopReason: 'stop' },
        }));
      q.baseline(db, epoch, session, []);
      const count = q.capture(db, epoch, session, session, entries);
      result = {
        count,
        jobs: db
          .prepare('SELECT id,state FROM jobs WHERE session=?')
          .all(session),
      };
    }
    wake(db, p, host);
    return result;
  } finally {
    db.close();
  }
}
try {
  console.log(JSON.stringify(main(process.argv.slice(2))));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
