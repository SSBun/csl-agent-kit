"use strict";

const fs = require("node:fs");
const path = require("node:path");
const TARGET = ".csl-agent-kit/tasks";

function safeFile(workspace, relative) {
  if (typeof relative !== "string" || !relative || path.isAbsolute(relative) || /[\\\x00-\x1f]/.test(relative) || relative.split("/").some(p => !p || p === "." || p === "..")) throw new Error("unsafe storage path");
  let file = fs.realpathSync(workspace);
  for (const part of relative.split("/")) {
    file = path.join(file, part);
    try { if (fs.lstatSync(file).isSymbolicLink()) throw new Error(`storage symlink is not allowed: ${file}`); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  return file;
}

function taskPath(workspace, tail = "") {
  return safeFile(workspace, TARGET + (tail ? `/${tail}` : ""));
}
module.exports = { taskPath };
