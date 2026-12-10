const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

class MemoryError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

// Hex literals keep arbitrary text out of both SQL syntax and sqlite shell commands.
function text(value) {
  return value === null || value === undefined
    ? "NULL"
    : `CAST(X'${Buffer.from(String(value), "utf8").toString("hex")}' AS TEXT)`;
}

function execute(file, sql) {
  const result = spawnSync("sqlite3", ["-batch", "-bail", "-json", "-cmd", ".timeout 5000", file], {
    input: `PRAGMA foreign_keys=ON;\n${sql}\n`,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    timeout: 15000,
    windowsHide: true,
  });
  if (result.error?.code === "ENOENT") {
    throw new MemoryError("SQLITE_UNAVAILABLE", "需要安装支持 FTS5 和 JSON 的 sqlite3 命令（SQLite >=3.35）。");
  }
  if (result.error) throw new MemoryError("STORE_UNAVAILABLE", result.error.message);
  if (result.status !== 0) {
    const message = result.stderr.trim();
    const code = /locked|busy/i.test(message) ? "STORE_BUSY"
      : /no such module: fts5|no such function: json/i.test(message) ? "SQLITE_UNAVAILABLE"
        : "STORE_ERROR";
    throw new MemoryError(code, message || "SQLite 操作失败。");
  }
  try {
    return result.stdout.trim() ? JSON.parse(result.stdout) : [];
  } catch {
    throw new MemoryError("STORE_ERROR", "SQLite 返回了无法解析的结果。");
  }
}

function openStore() {
  const root = path.resolve(process.env.CSL_AGENT_KIT_HOME || path.join(os.homedir(), ".csl-agent-kit"));
  const directory = path.join(root, "memory");
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const file = path.join(directory, "memory.sqlite");
  try {
    fs.closeSync(fs.openSync(file, "wx", 0o600));
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  const version = execute(file, "SELECT sqlite_version() AS version;")[0].version.split(".").map(Number);
  if (version[0] < 3 || (version[0] === 3 && version[1] < 35)) {
    throw new MemoryError("SQLITE_UNAVAILABLE", "需要 SQLite >=3.35，并启用 FTS5 和 JSON。");
  }
  const existing = execute(file, "SELECT name FROM sqlite_master WHERE type='table' AND name='memory_schema';");
  if (existing.length && execute(file, "SELECT version FROM memory_schema;")[0]?.version !== 1) {
    throw new MemoryError("SCHEMA_UNSUPPORTED", "不支持此记忆数据库版本，未执行迁移。");
  }
  execute(file, fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
  return {
    query(sql) { return execute(file, sql); },
    transaction(sql) {
      const rows = execute(file, `BEGIN IMMEDIATE;\n${sql}\nCOMMIT;`);
      return JSON.parse(rows[0].payload);
    },
  };
}

module.exports = { MemoryError, text, openStore };
