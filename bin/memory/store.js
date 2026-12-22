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

function execute(file, sql, readOnly) {
  const result = spawnSync('sqlite3', [...(readOnly ? ['-readonly'] : []), '-batch','-bail','-json','-cmd','.timeout 5000',file], {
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

function openStore({ readOnly = false, beforeCommit } = {}) {
  const root = path.resolve(process.env.CSL_AGENT_KIT_HOME || path.join(os.homedir(), ".csl-agent-kit"));
  const directory = path.join(root, "memory");
  const file = path.join(directory, "memory.sqlite");
  if (readOnly && !fs.existsSync(file)) return { version: 0, query: () => [], close() {} };
  if (!readOnly) {
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    try {
      fs.closeSync(fs.openSync(file, 'wx', 0o600));
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
  // Use a single connection where the runtime supplies SQLite. Older Node
  // versions retain the sqlite3 shell adapter and the same SQL contract.
  let db;
  try {
    const sqlite = process.env.CSL_MEMORY_SQLITE_CLI === '1' ? null : process.getBuiltinModule?.('node:sqlite');
    if (sqlite?.DatabaseSync) {
      db = new sqlite.DatabaseSync(file, {readOnly});
      db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
      if (!db.prepare("SELECT json_valid('{}'), sqlite_compileoption_used('ENABLE_FTS5') AS fts").get().fts) throw Error('FTS5');
    }
  } catch {
    db?.close();
    db = undefined;
  }
  let prefix = '';
  function query(sql) {
    if (!db) return execute(file, prefix + sql, readOnly);
    try {
      if (/^\s*(SELECT|WITH)\b/i.test(sql)) return db.prepare(sql).all();
      db.exec(sql);
      return [];
    } catch (error) {
      throw new MemoryError(/busy|locked/i.test(error.message) ? 'STORE_BUSY' : 'STORE_ERROR', error.message);
    }
  }
  const close = () => db?.close();
  try {
    const info = query("SELECT sqlite_version() AS version, EXISTS(SELECT 1 FROM sqlite_master WHERE name='memory_schema') AS ready;")[0];
    const [major, minor] = info.version.split('.').map(Number);
    if (major < 3 || (major === 3 && minor < 35)) throw new MemoryError('SQLITE_UNAVAILABLE', 'SQLite >=3.35 required');
    const version = info.ready ? query('SELECT version FROM memory_schema;')[0]?.version : 0;
    if (![0,1,2].includes(version)) throw new MemoryError('SCHEMA_UNSUPPORTED', 'Unsupported memory schema');
    if (!version && readOnly) return { version, query: () => [], close };
    if (version < 2) {
      if (readOnly && version === 1) {
        const temp = 'CREATE TEMP TABLE memory_attributes(memory_id TEXT PRIMARY KEY,metadata TEXT);';
        if (db) query(temp);
        else prefix = temp;
      } else {
        query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
      }
    }
    let graph=!!query("SELECT 1 FROM sqlite_master WHERE name='memory_graph_schema'")[0];
    if(graph && query('SELECT version FROM memory_graph_schema')[0]?.version!==1)throw new MemoryError('SCHEMA_UNSUPPORTED','Unsupported relationship schema');
    if(!graph && query("SELECT 1 FROM sqlite_master WHERE name='memory_edges'")[0])throw new MemoryError('SCHEMA_UNSUPPORTED','Unversioned relationship store');
    if(!readOnly && db && !graph && process.env.CSL_TEMPORAL_FORMATION!=='1' && process.env.CSL_MEMORY_GRAPH!=='0' && !query("SELECT 1 FROM sqlite_master WHERE name='fact_edges'")[0]){
      query('BEGIN IMMEDIATE;\n'+fs.readFileSync(path.join(__dirname,'graph.sql'),'utf8')+'\nCOMMIT;');
      graph=true;
    }
    let outbox=!!query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='memory_index_outbox'")[0];
    if (!readOnly && !outbox) {
      query(fs.readFileSync(path.join(__dirname,'index-outbox.sql'),'utf8'));
      outbox=true;
    }
    if (readOnly && db) db.exec('PRAGMA query_only=ON;');
    return {
      close, query, graph, outbox, native:db, file, version: version === 1 && readOnly ? 1 : 2,
      transaction(sql) {
        if ((beforeCommit || typeof sql==='function') && !db) throw new MemoryError('NATIVE_REQUIRED','Atomic updates require native SQLite');
        if (!db) return JSON.parse(query(`BEGIN IMMEDIATE;\n${sql}\nCOMMIT;`)[0].payload);
        try {
          query('BEGIN IMMEDIATE;');
          if (typeof sql==='function') sql(db);
          else query(sql);
          const payload = JSON.parse(query('SELECT payload FROM outcome;')[0].payload);
          if (beforeCommit && payload.ok) beforeCommit(db,payload.data.memory);
          query('COMMIT;');
          return payload;
        } catch (error) {
          if (db.isTransaction) db.exec('ROLLBACK');
          throw error;
        }
      },
    };
  } catch (error) { close(); throw error; }
}

module.exports = { MemoryError, text, openStore };
