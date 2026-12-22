"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { check, id, version, record, graph, digest, encode, text, checkpoint } = require("./model.js");

function stat(file) {
  const info = fs.lstatSync(file, { throwIfNoEntry: false });
  check(!info || info.isDirectory() || (info.isFile() && info.nlink === 1), `Unsafe storage entry: ${file}`);
  return info;
}
function read(file) {
  check(stat(file)?.isFile(), `Missing file: ${file}`);
  return fs.readFileSync(file, "utf8");
}
function directory(dir) {
  if (!stat(dir)) {
    fs.mkdirSync(dir, { mode: 0o700 });
    flush(path.dirname(dir));
  }
  check(stat(dir).isDirectory(), `Expected directory: ${dir}`);
}
function flush(dir) {
  if (process.platform === "win32") return;
  const fd = fs.openSync(dir, "r");
  try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
}
function replace(file, value) {
  const tmp = file + "." + randomUUID() + ".tmp";
  const fd = fs.openSync(tmp, "wx", 0o600);
  try {
    try { fs.writeFileSync(fd, value); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, file);
    flush(path.dirname(file));
  } finally { fs.rmSync(tmp, { force: true }); }
}
function folder(root, kind, key) {
  check(kind === "task" || kind === "proposal" || kind === "topic", "Unknown record type");
  const base = path.join(root, kind + "s");
  check(stat(base)?.isDirectory(), "Missing record collection");
  const dir = path.join(base, id(key));
  stat(dir);
  return dir;
}
function open(workspace, init, optional = false) {
  const base = fs.realpathSync(workspace);
  const home = path.join(base, ".csl-agent-kit");
  stat(home);
  // The marker selects structured records. Never open Markdown indexes or legacy pointers.
  const root = path.join(home, "tasks");
  const marker = path.join(root, "format.json");
  stat(root);
  if (init && !stat(marker)) {
    directory(home);
    directory(root);
    for (const name of ["tasks", "topics"]) directory(path.join(root, name));
    replace(marker, encode({ schema: "task-storage/v2" }));
  }
  if (optional && !stat(marker)) return null;
  check(stat(root)?.isDirectory() && JSON.parse(read(marker)).schema === "task-storage/v2", "Initialize the workspace first");
  if (init) directory(path.join(root, "proposals"));
  return root;
}

// Task content revisions exclude proposal ownership. The log still sequences every commit.
const eventVersion = record => record.version + (record.ownership?.revision ?? 0);
function eventTime(record) {
  const { ownership } = record;
  return ownership && ownership.taskVersion === record.version ? ownership.at : record.updatedAt;
}
const checkpointVersion = event => event.change?.taskVersion ?? event.version;
const ownershipEvent = type => type === "task.assign" || type === "task.unassign";

// Validate the committed prefix in bounded memory. Normal context reads never scan it.
function history(file, offset, kind, key, expected, expectedOwnership, lastAt, visit) {
  check(Number.isSafeInteger(offset) && offset >= 0, "Invalid event offset");
  if (!offset) {
    check(expected === 0 && expectedOwnership === 0, "Missing event log");
    return digest("");
  }
  check(stat(file)?.isFile(), "Missing event log");
  const fd = fs.openSync(file, "r");
  const hash = require("node:crypto").createHash("sha256");
  const buffer = Buffer.alloc(65536);
  const allowed = kind === "proposal" ? ["proposal.revised"] : kind === "topic" ? ["spec.revised", "topic.archive", "topic.restore"] : ["plan.revised", "execution.linked", "task.assign", "task.unassign", "task.feedback", "task.checkpoint", ...require("./lifecycle.js").actions.map(action => `task.${action}`)];
  let seq = 0, ownershipRevision = 0, carry = "", at;
  try {
    for (let pos = 0; pos < offset;) {
      const n = fs.readSync(fd, buffer, 0, Math.min(buffer.length, offset - pos), pos);
      check(n > 0, "Truncated event log");
      pos += n;
      hash.update(buffer.subarray(0, n));
      const lines = (carry + buffer.toString("latin1", 0, n)).split("\n");
      carry = lines.pop();
      check(carry.length <= 1024, "Invalid event length");
      for (const line of lines) {
        const event = JSON.parse(line);
        const typeValid = seq === 0 ? event.type === `${kind}.created` : allowed.includes(event.type);
        seq++;
        const change = event.change;
        if (change !== undefined) {
          check(change && typeof change === "object" && !Array.isArray(change), "Invalid change");
          if (change.nodeId !== undefined) id(change.nodeId);
          if (change.targetId !== undefined) id(change.targetId);
          const binding = ownershipEvent(event.type) && Object.hasOwn(change, "ownershipRevision");
          if (binding) {
            check(change.ownershipRevision === ++ownershipRevision, "Invalid ownership event revision");
            if (event.type === "task.assign") {
              id(change.proposalId);
              check(change.previousProposalId === null, "Invalid previous proposal owner");
            } else {
              id(change.previousProposalId);
              check(change.proposalId === null, "Invalid unassigned proposal owner");
            }
          }
          const progressKeys = ["checkpointId", "generation", "checkpointHash", "completed", "total", "taskVersion"];
          if (event.type === "task.checkpoint") {
            check(checkpointVersion(event) === seq - ownershipRevision, "Invalid checkpoint task version");
            id(change.nodeId); id(change.checkpointId);
            version(change.generation);
            check(/^[a-f0-9]{64}$/.test(change.checkpointHash), "Invalid checkpoint event digest");
            for (const n of [change.completed, change.total]) check(n === undefined || (Number.isSafeInteger(n) && n >= 0), "Invalid checkpoint event quantity");
          }
          check(Object.keys(change).every(k => ["status", "planRevision", "nodeId", "nodeStatus", "targetId"].includes(k) ||
            (event.type === "task.checkpoint" && progressKeys.includes(k)) ||
            (binding && ["ownershipRevision", "proposalId", "previousProposalId"].includes(k))), "Invalid change field");
        }
        check(typeValid && event.id === key && event.version === seq &&
          typeof event.at === "string" && new Date(event.at).toISOString() === event.at &&
          line === JSON.stringify({ id: key, version: seq, type: event.type, at: event.at, change }), "Invalid event history");
        at = event.at;
        if (visit) visit(JSON.parse(Buffer.from(line, "latin1").toString("utf8")));
      }
    }
    check(!carry && seq === expected && ownershipRevision === expectedOwnership && (!lastAt || at === lastAt), "Event history does not match current record");
    return hash.digest("hex");
  } finally { fs.closeSync(fd); }
}

// An event is the last write of a transaction. A partial tail can only be
// completed when its exact bytes match the journal's event prefix.
function appendEvent(dir, bytes, written) {
  const file = path.join(dir, "events.jsonl");
  const fd = fs.openSync(file, "a", 0o600);
  try {
    fs.writeFileSync(fd, bytes.subarray(written));
    fs.fsyncSync(fd);
  } finally { fs.closeSync(fd); }
  flush(dir);
}
function readRound(dir, index, ref) {
  if (!ref.archiveHash) return ref;
  const folder = path.join(dir, "reviews");
  check(stat(folder)?.isDirectory(), "Missing review archive");
  const raw = read(path.join(folder, `round-${index + 1}.json`));
  check(digest(raw) === ref.archiveHash, "Review archive changed");
  const report = JSON.parse(raw);
  check(["snapshot", "outcome", "runId"].every(k => ref[k] === report[k]), "Review archive identity mismatch");
  return report;
}
function checkpointFile(dir, ref) {
  const key = digest(encode([ref.planRevision, ref.generation, ref.nodeId, ref.checkpointId]));
  const archive = path.join(dir, "checkpoints");
  if (stat(archive)) check(stat(archive).isDirectory(), "Invalid checkpoint directory");
  return path.join(archive, `${key}.json`);
}
function readCheckpoint(dir, ref) {
  const file = checkpointFile(dir, ref);
  if (!stat(file)) return;
  const raw = read(file);
  const value = JSON.parse(raw);
  checkpoint.checkpoint(value);
  check(raw === encode(value) && ["planRevision", "generation", "nodeId", "checkpointId"].every(key => ref[key] === value[key]), "Checkpoint identity mismatch");
  if (ref.checkpointHash !== undefined) check(digest(raw) === ref.checkpointHash, "Checkpoint archive changed");
  return value;
}
function apply(root, tx) {
  const { kind, current, priorHash, content, previous, offset, event } = tx;
  const dir = folder(root, kind, current.id);
  record(kind, current.id, current);
  const file = path.join(dir, `${kind}.json`);
  const old = stat(file) ? read(file) : null;
  const next = encode(current);
  check(old === next || (old === null ? priorHash === null : digest(old) === priorHash), "Recovery conflict");
  const topic = kind === "topic";
  const proposal = kind === "proposal";
  const aux = path.join(dir, proposal ? "proposal.md" : topic ? "spec.md" : "graph.json");
  if (content !== undefined) {
    text(content);
    check(digest(content) === (proposal ? current.bodyHash : topic ? current.specHash : current.graphHash), "Invalid transaction content");
    if (kind === "task") graph(JSON.parse(content));
  }
  check(event.version === eventVersion(current) && event.id === current.id && event.at === eventTime(current), "Invalid event identity");
  const ownershipRevision = current.ownership?.revision ?? 0;
  const binding = event.change?.ownershipRevision;
  if (binding !== undefined) {
    check(kind === "task" && ownershipEvent(event.type) && binding === ownershipRevision && current.ownership.taskVersion === current.version &&
      event.change.proposalId === (current.proposalId ?? null), "Invalid ownership transaction");
  }
  const log = path.join(dir, "events.jsonl");
  check(history(log, offset, kind, current.id, event.version - 1, ownershipRevision - Number(binding !== undefined)) === tx.historyHash,
    "Event history changed during recovery");
  const bytes = Buffer.from(JSON.stringify(event) + "\n");
  const size = stat(log)?.size ?? 0;
  if (size > offset) {
    check(size <= offset + bytes.length, "Unexpected event offset");
    const fd = fs.openSync(log, "r");
    try {
      const tail = Buffer.alloc(size - offset);
      fs.readSync(fd, tail, 0, tail.length, offset);
      check(tail.equals(bytes.subarray(0, tail.length)), "Unexpected event data");
    } finally { fs.closeSync(fd); }
  }
  directory(dir);
  if (previous) {
    const revisions = path.join(dir, "revisions");
    directory(revisions);
    version(previous.revision);
    text(previous.content);
    const archive = path.join(revisions, kind === "proposal" ? `proposal-${previous.revision}.json` : topic ? `spec-${previous.revision}.md` : `plan-${previous.revision}.json`);
    if (stat(archive)) check(read(archive) === previous.content, "Revision conflict");
    else replace(archive, previous.content);
  }
  if (tx.round !== undefined) {
    const reviews = path.join(dir, "reviews");
    directory(reviews);
    const dest = path.join(reviews, `round-${current.reports.length}.json`);
    check(digest(tx.round) === current.reports.at(-1).archiveHash, "Invalid review transaction");
    if (stat(dest)) check(read(dest) === tx.round, "Review conflict");
    else replace(dest, tx.round);
  }
  if (event.type === "task.checkpoint") {
    const { change } = event;
    const item = current.checkpoints?.[change.nodeId];
    check(item && item.version === checkpointVersion(event) && item.version === current.version && item.checkpointId === change.checkpointId && item.generation === change.generation &&
      item.at === event.at && item.planRevision === change.planRevision && item.progress.completed === change.completed && item.progress.total === change.total,
    "Invalid checkpoint transaction");
    const raw = encode(item);
    check(digest(raw) === change.checkpointHash, "Invalid checkpoint digest");
    const file = checkpointFile(dir, item);
    directory(path.dirname(file));
    if (stat(file)) check(read(file) === raw, "Checkpoint archive conflict");
    else replace(file, raw);
  }
  if (content !== undefined) replace(aux, content);
  else if (previous && kind === "task" && !current.graphHash && stat(aux)) fs.unlinkSync(aux);
  replace(file, next);
  appendEvent(dir, bytes, size - offset);
  fs.unlinkSync(path.join(root, ".pending.json"));
  flush(root);
  return current;
}
function commit(root, kind, current, type, prior, content, previous, change = {}) {
  const dir = folder(root, kind, current.id);
  if (previous) {
    const archive = path.join(dir, "revisions");
    if (stat(archive)) {
      check(stat(archive).isDirectory(), "Invalid revisions directory");
      const name = kind === "proposal" ? `proposal-${previous.revision}.json` : kind === "topic" ? `spec-${previous.revision}.md` : `plan-${previous.revision}.json`;
      check(!stat(path.join(archive, name)), "Revision already exists");
    }
  }
  const log = path.join(dir, "events.jsonl");
  const logInfo = stat(log);
  check(!prior || (logInfo?.isFile() && logInfo.size > 0), "Missing event log");
  const offset = logInfo?.size ?? 0;
  const seq = eventVersion(current);
  const event = { id: current.id, version: seq, type, at: eventTime(current),
    change: { status: current.status, planRevision: current.planRevision, ...change,
      ...(type === "task.checkpoint" && seq !== current.version ? { taskVersion: current.version } : {}) } };
  const historyHash = history(log, offset, kind, current.id, prior ? eventVersion(prior) : 0, prior?.ownership?.revision ?? 0, prior && eventTime(prior));
  let round;
  if (kind === "task" && current.reports?.length > (prior?.reports?.length ?? 0)) {
    const reviews = path.join(dir, "reviews");
    if (stat(reviews)) check(stat(reviews).isDirectory() && !stat(path.join(reviews, `round-${current.reports.length}.json`)), "Review path occupied");
    const report = current.reports.at(-1);
    round = encode(report);
    const { runId, snapshot, outcome } = report;
    current.reports[current.reports.length - 1] = { runId, snapshot, outcome, archiveHash: digest(round) };
  }
  const tx = { kind, current, round, priorHash: prior ? digest(encode(prior)) : null, content, previous, offset, event, historyHash };
  record(kind, current.id, current);
  const pending = path.join(root, ".pending.json");
  replace(pending, encode({ hash: digest(encode(tx)), tx }));
  return apply(root, tx);
}
// Serialize stale-lock inspection as well as the removal. Never displace a live,
// foreign or unidentifiable owner. Normal commands only use exclusive creation.
function recoverLock(root, lock) {
  const lockInfo = fs.lstatSync(lock, { throwIfNoEntry: false });
  if (lockInfo) check(lockInfo.isFile(), "Invalid lock file");
  if (!lockInfo) return;
  const guard = path.join(root, ".recovering");
  const fd = fs.openSync(guard, "wx", 0o600);
  try {
    const owner = fs.readFileSync(lock, "utf8");
    const { pid, host } = JSON.parse(owner);
    check(host === require("node:os").hostname() && Number.isSafeInteger(pid) && pid > 0, "Cannot identify lock owner");
    try { process.kill(pid, 0); }
    catch (error) {
      if (error.code !== "ESRCH") throw error;
      check(fs.readFileSync(lock, "utf8") === owner, "Lock changed during recovery");
      fs.unlinkSync(lock);
      return;
    }
    throw new Error("Task store is busy");
  } finally { fs.closeSync(fd); fs.unlinkSync(guard); }
}
const lockWait = new Int32Array(new SharedArrayBuffer(4));
function locked(root, recover, action, interactive = false) {
  const lock = path.join(root, ".lock");
  if (recover) recoverLock(root, lock);
  const candidate = path.join(root, `.owner-${randomUUID()}`);
  replace(candidate, encode({ pid: process.pid, host: require("node:os").hostname(), nonce: randomUUID() }));
  // Retry only exclusive acquisition. Never replay an action or remove another owner's lock.
  try {
    // Limit synchronous stalls on the Pi UI thread. CLI writers can wait through a burst.
    const deadline = performance.now() + (interactive ? 250 : 10000);
    let delay = 2;
    for (;;) {
      try { fs.linkSync(candidate, lock); break; }
      catch (error) {
        if (error.code !== "EEXIST") throw error;
        const remaining = deadline - performance.now();
        if (remaining <= 0) throw new Error("Task store is busy", { cause: error });
        Atomics.wait(lockWait, 0, 0, Math.min(delay, remaining));
        delay = Math.min(delay * 2, 25);
      }
    }
  } finally { fs.unlinkSync(candidate); }
  try {
    const pending = path.join(root, ".pending.json");
    if (stat(pending)) {
      check(recover, "Pending transaction. Run recover first.");
      const { hash, tx } = JSON.parse(read(pending));
      check(hash === digest(encode(tx)), "Damaged transaction journal");
      return apply(root, tx);
    }
    return recover ? { recovered: false } : action();
  } finally { fs.unlinkSync(lock); }
}
function scanEvents(root, kind, record, visit) {
  const file = path.join(folder(root, kind, record.id), "events.jsonl");
  history(file, stat(file)?.size, kind, record.id, eventVersion(record), record.ownership?.revision ?? 0, eventTime(record), visit);
}
function events(root, kind, record) {
  const file = path.join(folder(root, kind, record.id), "events.jsonl");
  history(file, stat(file)?.size, kind, record.id, eventVersion(record), record.ownership?.revision ?? 0, eventTime(record));
  return read(file).trimEnd().split("\n").map(line => JSON.parse(line));
}
module.exports = { readRound, readCheckpoint, checkpointVersion, open, locked, commit, stat, folder, read, events, scanEvents, replace, directory, flush };
