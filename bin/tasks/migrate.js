"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { check, id, digest, encode } = require("./model.js");
const { open, locked, stat, read, replace, directory, flush, events } = require("./files.js");
const { load, keys, detail } = require("./store.js");
const { inventory, inventoryHash, convert } = require("./legacy.js");
const { withLocks } = require("../../skills/meta/task-core-lib/shared/lib/topic-core.js");

function target(root, name) {
  const match = /^(tasks|topics)\/([a-z0-9-]+)\/(task\.json|topic\.json|spec\.md|graph\.json|events\.jsonl|original\.md)$/.exec(name);
  check(match, `Invalid target: ${name}`);
  const dir = path.join(root, match[1]);
  check(stat(dir)?.isDirectory(), "Invalid collection");
  stat(path.join(dir, id(match[2])));
  return path.join(root, name);
}
function copySources(root, dest, files) {
  directory(dest);
  for (const [name, info] of Object.entries(files)) {
    const dst = path.join(dest, name);
    fs.mkdirSync(path.dirname(dst), { recursive: true, mode: 0o700 });
    const src = path.join(root, name);
    fs.copyFileSync(src, dst, fs.constants.COPYFILE_EXCL);
    fs.chmodSync(dst, info.mode);
    check(digest(fs.readFileSync(dst)) === info.sha256 && (stat(dst).mode & 0o777) === info.mode, `Backup mismatch: ${name}`);
  }
}
function verify(root, manifest) {
  let count = 0;
  for (const [name, hash] of Object.entries(manifest.outputs)) {
    const file = target(root, name);
    check(digest(read(file)) === hash && (stat(file).mode & 0o777) === 0o600, `Modified import: ${name}`);
    const [collection, key, base] = name.split('/');
    const kind = collection.slice(0, -1);
    if (base !== `${kind}.json`) continue;
    const value = load(root, kind, key);
    check(value.origin?.migrationId === manifest.id, `Wrong migration: ${key}`);
    detail(root, kind, value);
    events(root, kind, value);
    count++;
  }
  check(count === manifest.summary.tasks + manifest.summary.topics, 'Import count mismatch');
  return count;
}
function withSource(cwd, root, action) {
  const source = path.join(cwd, 'tasks');
  if (stat(path.join(root, '..', 'task-storage.json')) || !stat(source)?.isDirectory() || !stat(path.join(source, 'tasks.md'))?.isFile()) {
    return withLocks([cwd], () => action(root, false));
  }
  check(!stat(path.join(root, 'tasks.md')) && !stat(path.join(root, 'topics.md')), 'Competing Markdown sources');
  const lock = path.join(source, '.topic-write.lock');
  fs.mkdirSync(lock, { mode: 0o700 });
  const owner = path.join(lock, 'owner.json');
  try {
    fs.writeFileSync(owner, JSON.stringify({ pid: process.pid, started: new Date().toISOString() }), { flag: 'wx', mode: 0o600 });
    return action(source, true);
  } finally {
    fs.rmSync(owner, { force: true });
    fs.rmdirSync(lock);
  }
}
function migrate(workspace, action, key, hash) {
  const cwd = fs.realpathSync(workspace), root = open(cwd, false);
  const preview = ["preview", "scan"].includes(action);
  check(preview || ["apply", "status", "resume", "verify", "rollback"].includes(action), "Unknown migration action");
  if (preview) check(!key, "Preview takes no ID"); else id(key);
  check(action === "apply" ? /^[a-f0-9]{64}$/.test(hash ?? '') : hash === undefined, "Use the preview hash with apply only");
  const base = path.join(root, "..", "migrations");
  stat(base);
  const dir = path.join(base, key ?? 'preview');
  const marker = path.join(root, '.import.json');
  const manifestFile = path.join(dir, 'manifest.json'), stateFile = path.join(dir, 'state.json');
  const stage = path.join(dir, 'staging');
  const staged = name => path.join(stage, digest(name));
  return locked(root, false, () => withSource(cwd, root, (source, project) => {
    const transactions = path.join(source, 'topic-transactions');
    check(!stat(transactions) || !fs.readdirSync(transactions).length, 'Pending legacy topic transaction');
    const pending = stat(marker) && JSON.parse(read(marker));
    check(!pending || pending.id === key, 'Another import is incomplete');
    check(!pending || stat(dir)?.isDirectory(), 'Missing migration recovery directory');
    const now = new Date().toISOString();
    let manifest, state;
    if (preview || (action === 'apply' && !stat(dir))) {
      const data = convert(source, key ?? 'preview', now, project);
      const conflicts = [...data.outputs.keys()].filter(name => stat(target(root, name)));
      if (preview) return { ...data.summary, hash: data.hash, conflicts: conflicts.length, examples: conflicts.slice(0, 8) };
      check(!conflicts.length, `Occupied import paths: ${conflicts.slice(0, 5)}`);
      check(data.hash === hash, 'Source changed. Preview again.');
      directory(base);
      const temp = fs.mkdtempSync(path.join(base, '.prepare-'));
      copySources(source, path.join(temp, 'backup'), data.files);
      directory(path.join(temp, 'staging'));
      const outputs = {};
      for (const [name, bytes] of data.outputs) {
        outputs[name] = digest(bytes);
        const file = path.join(temp, 'staging', digest(name));
        fs.writeFileSync(file, bytes, { flag: 'wx', mode: 0o600 });
        check(digest(read(file)) === outputs[name], `Staging mismatch: ${name}`);
      }
      manifest = { schema: 'history-import/v1', sourceRoot: project ? 'tasks' : '.csl-agent-kit/tasks', id: key, createdAt: now, hash, summary: data.summary, files: data.files, outputs,
        说明: '仅导入历史记录与规范。原件保留，备份按相对路径保存。暂存文件名为目标相对路径的 SHA-256。' };
      state = { status: 'prepared', manifest: digest(encode(manifest)) };
      replace(path.join(temp, 'manifest.json'), encode(manifest));
      replace(path.join(temp, 'state.json'), encode(state));
      replace(path.join(temp, '.gitignore'), '/backup/\n/staging/\n/publishing\n');
      fs.mkdirSync(dir, { mode: 0o700 });
      for (const file of ['.gitignore','backup','staging','manifest.json','state.json']) fs.renameSync(path.join(temp,file), path.join(dir,file));
      fs.rmdirSync(temp); flush(dir); flush(base);
    } else {
      check(stat(dir)?.isDirectory(), 'Unknown migration');
      state = JSON.parse(read(stateFile));
      const bytes = read(manifestFile);
      check(state.manifest === digest(bytes), 'Damaged migration manifest');
      manifest = JSON.parse(bytes);
      check(manifest.schema === 'history-import/v1' && manifest.id === key && (!hash || manifest.hash === hash), 'Wrong import identity');
      check(!pending || pending.manifest === state.manifest, 'Import marker mismatch');
    }
    check((manifest.sourceRoot ?? '.csl-agent-kit/tasks') === (project ? 'tasks' : '.csl-agent-kit/tasks'), 'Migration source root changed');
    const unchanged = () => {
      const excluded = [];
      return inventoryHash(inventory(source, project, excluded), project, excluded) === manifest.hash;
    };
    const names = Object.keys(manifest.outputs);
    const result = () => ({ id: key, status: state.status, hash: manifest.hash, ...manifest.summary });
    if (action === 'status') return result();
    if (action === 'verify' || (state.status === 'completed' && action !== 'rollback' && !pending)) {
      check(state.status === 'completed' && !pending, 'Import is incomplete');
      const records = verify(root, manifest);
      return { ...result(), records, sourceUnchanged: unchanged() };
    }
    if (state.status === 'rolled-back' && pending && ['rollback','resume'].includes(action)) {
      check(names.every(name => !stat(target(root, name))), 'Rollback interrupted with remaining files');
      fs.unlinkSync(marker); flush(root); return result();
    }
    check(state.status !== 'rolled-back', 'This import was rolled back');
    const rollback = action === 'rollback' || state.status === 'rolling-back';
    check(stat(stage)?.isDirectory(), 'Missing staging area');
    if (!rollback) check(unchanged(), 'Source changed. Roll back the partial import and preview again.');
    const scratch = path.join(dir, 'publishing');
    if (fs.lstatSync(scratch, { throwIfNoEntry: false })) {
      const info = fs.lstatSync(scratch);
      check(pending && info.isFile() && info.nlink <= 2, 'Unexpected publication scratch file');
      fs.unlinkSync(scratch);
    }
    if (rollback) {
      check(state.status !== 'prepared' || pending, 'No files published');
      const topics = new Set(names.filter(n => n.endsWith('/topic.json')).map(n => n.split('/')[1]));
      for (const proposal of keys(root, 'proposal')) {
        const value = load(root, 'proposal', proposal);
        check(!topics.has(value.sourceTopic?.id), `Topic retained by migrated proposal ${proposal}`);
      }
      for (const task of keys(root,'task')) {
        if (Object.hasOwn(manifest.outputs,`tasks/${task}/task.json`)) continue;
        const value = load(root,'task',task);
        check(!topics.has(value.topic?.id), `Topic in use by ${task}`);
      }
    }
    for (const name of names) {
      const file = target(root, name);
      check(digest(read(staged(name))) === manifest.outputs[name], `Changed staging: ${name}`);
      if (name.endsWith('/task.json') || name.endsWith('/topic.json')) {
        const entry = JSON.parse(read(staged(name)));
        check(entry.origin?.migrationId === key && entry.origin.format === 'markdown' &&
          name === `${entry.schema === 'topic/v2' ? 'topics' : 'tasks'}/${id(entry.id)}/${entry.schema.split('/')[0]}.json`, 'Wrong staged identity');
      }
      const [collection, owner] = name.split('/');
      check(Object.hasOwn(manifest.outputs, `${collection}/${owner}/${collection.slice(0,-1)}.json`), 'Missing owner identity');
      if (stat(file)) {
        if (name.endsWith('/task.json') || name.endsWith('/topic.json')) {
          const owner = JSON.parse(read(file));
          check(owner.origin?.migrationId === key && owner.version === 1, `Foreign or revised record: ${name}`);
        }
        check((pending || state.status === 'completed') && digest(read(file)) === manifest.outputs[name] && (stat(file).mode & 0o777) === 0o600, `Occupied or changed: ${name}`);
      } else check(state.status !== 'completed' || pending, `Missing imported file: ${name}`);
    }
    if (!pending) replace(marker, encode({ id: key, manifest: state.manifest }));
    state.status = rollback ? 'rolling-back' : 'applying';
    replace(stateFile, encode(state));
    for (const name of rollback ? names.reverse() : names) {
      const file = target(root, name);
      if (rollback) {
        if (stat(file)) {
          check(digest(read(file)) === manifest.outputs[name], `Rollback conflict: ${name}`);
          fs.unlinkSync(file);
        }
      } else if (!stat(file)) {
        directory(path.dirname(file));
        fs.copyFileSync(staged(name), scratch, fs.constants.COPYFILE_EXCL);
        fs.linkSync(scratch, file);
        fs.unlinkSync(scratch);
      }
    }
    if (!rollback) {
      verify(root, manifest);
      check(unchanged(), 'Source changed during publication');
    }
    state.status = rollback ? 'rolled-back' : 'completed';
    replace(stateFile, encode(state));
    fs.unlinkSync(marker); flush(root);
    return result();
  }));
}
module.exports = { migrate };
