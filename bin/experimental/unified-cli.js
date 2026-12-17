#!/usr/bin/env node
'use strict';
const graph = require('./unified');
function main([op, dir, ...extra]) {
  if (op === '--help')
    return {
      usage:
        'unified-cli.js init|remember|put|link|index|retrieve DIRECTORY (JSON via stdin except init and index)',
    };
  if (
    !dir ||
    extra.length ||
    !['init', 'remember', 'put', 'link', 'index', 'retrieve'].includes(op)
  )
    throw Error('Invalid arguments. See --help');
  for (const key of Object.keys(process.env))
    if (key.startsWith('GIT_')) delete process.env[key];
  if (op === 'init') return graph.init(dir);
  const store = graph.open(dir);
  try {
    return store[op](
      op === 'index'
        ? undefined
        : JSON.parse(require('node:fs').readFileSync(0, 'utf8')),
    );
  } finally {
    store.close();
  }
}
try {
  console.log(JSON.stringify(main(process.argv.slice(2))));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
