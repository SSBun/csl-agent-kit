"use strict";

// Shared by the Pi reader and the final review gates. Never interpret paths as Git revisions.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");

function resolveEntry(root, name, directory = false) {
  if (directory && name === ".") return root;
  if (typeof name !== "string" || /[\\:\x00-\x1f\x7f]/.test(name)) throw new Error("Invalid workspace path");
  let target = root;
  let stat;
  for (const part of name.split("/")) {
    if (!part || part === "." || part === ".." || /^\.git$/i.test(part) || /[. ]$/.test(part)) throw new Error("Invalid workspace path");
    target = path.join(target, part);
    stat = fs.lstatSync(target);
    if (stat.isSymbolicLink()) throw new Error("Symbolic links are not allowed");
  }
  if (directory ? !stat.isDirectory() : !stat.isFile()) throw new Error("Invalid workspace entry type");
  if (fs.realpathSync(target) !== target) throw new Error("Non-canonical workspace path");
  return target;
}

function digestFile(file) {
  const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
  try {
    if (!fs.fstatSync(fd).isFile()) throw new Error("Expected a regular file");
    const hash = createHash("sha256");
    const buffer = Buffer.allocUnsafe(65536);
    let count;
    while ((count = fs.readSync(fd, buffer, 0, buffer.length, null))) hash.update(buffer.subarray(0, count));
    return hash.digest("hex");
  } finally { fs.closeSync(fd); }
}

function git(root, args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));
  return execFileSync("git", ["--no-pager", "--no-optional-locks", "--literal-pathspecs", "-c", "core.fsmonitor=false", ...args], {
    cwd: root, env: { ...env, GIT_NO_LAZY_FETCH: "1", GIT_TERMINAL_PROMPT: "0" },
    stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", timeout: 5000,
  });
}

function gitIdentity(root, name) {
  resolveEntry(root, name);
  const index = git(root, ["ls-files", "--stage", "-z", "--", name]);
  let head = "";
  try { head = git(root, ["ls-tree", "-z", "HEAD", "--", name]); }
  catch (error) {
    if (error.status !== 128 || !/Not a valid object name HEAD/.test(String(error.stderr))) throw error;
  }
  return createHash("sha256").update(JSON.stringify([head, index])).digest("hex");
}

function verifyAccess(workspace, entries) {
  const root = fs.realpathSync(workspace);
  if (!Array.isArray(entries)) throw new Error("Invalid workspace evidence");
  for (const item of entries) {
    const file = resolveEntry(root, item.file);
    if (digestFile(file) !== item.sha256 || (item.git !== undefined && gitIdentity(root, item.file) !== item.git)) {
      throw new Error(`Workspace evidence changed: ${item.file}`);
    }
  }
}

module.exports = { resolveEntry, digestFile, gitIdentity, verifyAccess };
