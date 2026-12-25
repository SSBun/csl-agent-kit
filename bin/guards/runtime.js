"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const ID = /^[a-f0-9]{20}$/;

function fail(code, message) { throw Object.assign(new Error(message), { code }); }
function hash(value) { return crypto.createHash("sha256").update(value).digest("hex").slice(0, 20); }
function id() { return crypto.randomBytes(10).toString("hex"); }
function root() { return path.resolve(process.env.CSL_AGENT_KIT_HOME || path.join(os.homedir(), ".csl-agent-kit"), "guards"); }
function privateDir(dir) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const stat = fs.lstatSync(dir);
  if (!stat.isDirectory() || stat.isSymbolicLink() || typeof process.getuid === "function" && stat.uid !== process.getuid()) fail("UNSAFE_PATH", `Not a private directory: ${dir}`);
  fs.chmodSync(dir, 0o700);
  return dir;
}
function location(targetId, guardId) {
  if (!ID.test(targetId) || guardId !== undefined && !ID.test(guardId)) fail("INVALID_ID", "Invalid Guard or target identity");
  const base = path.join(root(), "targets", targetId);
  return guardId ? path.join(base, "guards", guardId) : base;
}
function read(file) {
  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 2 * 1024 * 1024 || typeof process.getuid === "function" && stat.uid !== process.getuid()) fail("UNSAFE_PATH", `Unsafe Guard file: ${file}`);
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) { if (error.code === "ENOENT") return null; throw error; }
}
function write(file, value) {
  privateDir(path.dirname(file));
  const temporary = `${file}.${id()}.tmp`;
  const fd = fs.openSync(temporary, "wx", 0o600);
  try { fs.writeFileSync(fd, `${JSON.stringify(value, null, 2)}\n`); fs.fsyncSync(fd); }
  finally { fs.closeSync(fd); }
  try { fs.renameSync(temporary, file); } finally { if (fs.existsSync(temporary)) fs.unlinkSync(temporary); }
}
function processIdentity(pid = process.pid) {
  if (!Number.isSafeInteger(pid) || pid < 1) return null;
  try {
    process.kill(pid, 0);
    const started = execFileSync("ps", ["-p", String(pid), "-o", "lstart="], { encoding: "utf8", timeout: 2000 }).trim();
    return started ? { pid, started } : null;
  } catch { return null; }
}
function alive(owner) {
  if (!Number.isSafeInteger(owner?.pid) || owner.pid < 1 || !owner.started) return null;
  try { process.kill(owner.pid, 0); } catch (error) { return error.code === "ESRCH" ? false : null; }
  const current = processIdentity(owner.pid);
  return current === null ? null : current.started === owner.started;
}
function acquire(file, owner) {
  privateDir(path.dirname(file));
  const bytes = `${JSON.stringify(owner)}\n`;
  // Publish a complete identity atomically, including for recovery claims.
  const candidate = `${file}.${id()}.candidate`;
  write(candidate, owner);
  const claims = [];
  try {
    try { fs.linkSync(candidate, file); } catch (error) {
      if (error.code !== "EEXIST") throw error;
      const existing = read(file);
      if (alive(existing) !== false) fail("LOCKED", "This target or Guard already has a live or unverifiable owner");
      // Keep the first fence at the legacy path. If a reaper died, claim its
      // generation without unlinking a concurrent winner's fence.
      let fence = `${file}.reaper`;
      for (;;) {
        try { fs.linkSync(candidate, fence); break; } catch (claimError) {
          if (claimError.code !== "EEXIST") throw claimError;
          const prior = read(fence);
          if (alive(prior) !== false) fail("LOCKED", "Guard recovery already in progress or unverifiable");
          claims.push([fence, prior]);
          fence = `${file}.reaper.${hash(JSON.stringify(prior))}`;
          if (claims.some(([name]) => name === fence)) fail("LOCKED", "Invalid recovery chain");
        }
      }
      try {
        const unchanged = (name, expected) => JSON.stringify(read(name)) === JSON.stringify(expected);
        if (!unchanged(file, existing) || !claims.every(([name, prior]) => unchanged(name, prior)))
          fail("LOCKED", "Guard lock owner changed during recovery");
        fs.renameSync(candidate, file);
        for (const [name] of claims.reverse()) fs.unlinkSync(name);
      } finally { fs.unlinkSync(fence); }
    }
  } finally { if (fs.existsSync(candidate)) fs.unlinkSync(candidate); }
  return () => { if (fs.existsSync(file) && JSON.stringify(read(file)) === bytes.trim()) fs.unlinkSync(file); };
}
function list(targetId) {
  const dir = path.join(location(targetId), "guards");
  try { return fs.readdirSync(dir).filter(name => ID.test(name)).map(name => read(path.join(dir, name, "config.json"))).filter(Boolean); }
  catch (error) { if (error.code === "ENOENT") return []; throw error; }
}

module.exports = { fail, hash, id, location, read, write, processIdentity, acquire, list };
