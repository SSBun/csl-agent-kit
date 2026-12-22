'use strict';
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const { locate } = require('../projects');
const { runMemory } = require('../core');
const { openStore, text } = require('../store');
const { project, open, toggle, state } = require('./queue');
const weights = require('../providers/llama-install');

function registered(p) {
  const info = runMemory('inspect', { limit: 1 }, { workspace: p.root }).data;
  return info.schema === 2 && info.locations.includes(p.root);
}
function prepare(cwd) {
  if (!process.getBuiltinModule?.('node:sqlite')) return;
  const { root, file } = locate(cwd);
  // Never turn a user's home or a filesystem root into a parent memory scope.
  if (root === path.parse(root).root || root === fs.realpathSync(os.homedir()))
    return;
  if (!fs.existsSync(file)) {
    const markerDir = fs.lstatSync(path.dirname(file), {
      throwIfNoEntry: false,
    });
    if (markerDir && !markerDir.isDirectory()) return;
    const store = openStore({ readOnly: true });
    try {
      if (
        store.version &&
        (store.version !== 2 ||
          store.query(
            `SELECT 1 FROM project_locations WHERE path=${text(root)}`,
          ).length)
      )
        return;
    } finally {
      store.close();
    }
    runMemory('init', {}, { workspace: root });
  }
  const p = project(root);
  if (!registered(p)) return;
  const db = open(p, true);
  try {
    const result = toggle(db, true, true);
    if (result.enabled) weights.start([p.root, p.projectId]);
    return result;
  } finally {
    db.close();
  }
}
function index(root, id) {
  const p = project(root);
  if (p.root !== root || p.projectId !== id || !registered(p)) return;
  const db = open(p);
  if (!db) return;
  try {
    if (!state(db).enabled) return;
  } finally {
    db.close();
  }
  if (!weights.selected() || !weights.installed()) return;
  // Repair each scope independently, including records predating vector support.
  const errors = [];
  for (const scope of [{ kind: 'project', projectId: id }, { kind: 'user' }]) {
    try {
      runMemory('sync', { scope }, { workspace: root, initializeIndex: true });
    } catch (error) { errors.push(error); }
  }
  if (errors.length) throw new AggregateError(errors, 'Memory index synchronization failed');
}
module.exports = { prepare, index };
