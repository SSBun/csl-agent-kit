const { createHash, randomUUID } = require("crypto");
const { MemoryError, text, openStore } = require("./store.js");
const { initializeProject, resolveScope, registerProject } = require("./projects.js");

const statuses = ["candidate", "active", "superseded", "retracted"];
const bases = ["user-stated", "observed", "inferred"];
const gate = "NOT EXISTS(SELECT 1 FROM outcome)";

function fail(message) { throw new MemoryError("INVALID_INPUT", message); }
function string(value, name, maximum = 16000) {
  if (typeof value !== "string" || !value.trim() || value.length > maximum || value.includes("\0")) {
    fail(`${name} 必须是非空字符串，最多 ${maximum} 个字符，且不能包含空字符。`);
  }
  return value;
}
function integer(value, name, minimum, maximum) {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) fail(`${name} 超出允许范围。`);
  return value;
}
function fields(input, allowed) {
  if (!input || typeof input !== "object" || Array.isArray(input)) fail("请求必须是 JSON 对象。");
  const unknown = Object.keys(input).filter((key) => !allowed.includes(key));
  if (unknown.length) fail(`未知字段：${unknown.join(", ")}。`);
}
function sources(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 10) fail("sources 必须包含 1 到 10 个来源。");
  for (const source of value) {
    fields(source, ["type", "uri", "digest", "excerpt"]);
    if (!["user", "file", "task", "session", "url"].includes(source.type)) fail("不支持此来源类型。");
    string(source.uri, "source.uri", 2000);
    if (source.digest !== undefined) string(source.digest, "source.digest", 200);
    if (source.excerpt !== undefined) string(source.excerpt, "source.excerpt", 2000);
  }
  return value;
}
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  }
  return value;
}
function searchText(content, applicability = "") {
  const normalized = `${content}\n${applicability || ""}`.normalize("NFKC");
  const tokenized = normalized.replace(/\p{Script=Han}+/gu, (run) => {
    const chars = Array.from(run);
    const pairs = chars.slice(0, -1).map((char, i) => char + chars[i + 1]);
    return ` ${pairs.join(" ")} `;
  });
  // Derived token stream, not a second Markdown body. Rebuildable from content.
  return (tokenized.match(/[\p{L}\p{N}_]+/gu) || []).join(" ").toLowerCase();
}
function matchQuery(query) {
  const normalized = query.normalize("NFKC").replace(/\p{Script=Han}+/gu, (run) => ` ${run} `);
  const tokens = normalized.match(/\p{Script=Han}+|[\p{L}\p{N}_]+/gu) || [];
  if (!tokens.length || tokens.length > 64) fail("query 必须包含 1 到 64 个可检索词项。");
  return tokens.map((token) => {
    if (/^\p{Script=Han}+$/u.test(token)) {
      const chars = Array.from(token);
      if (chars.length === 1) fail("中文查询请使用至少两个连续汉字。");
      token = chars.slice(0, -1).map((char, i) => char + chars[i + 1]).join(" ");
    }
    return `"${token.replace(/"/g, '""')}"`;
  }).join(" AND ");
}
function predicate(scope, alias = "") {
  const prefix = alias ? `${alias}.` : "";
  return scope.kind === "user"
    ? `${prefix}scope='user'`
    : `${prefix}scope='project' AND ${prefix}project_id=${text(scope.projectId)}`;
}
function record(alias = "m") {
  return `json_object('id',${alias}.id,'revision',${alias}.revision,
    'content',${alias}.content,'scope',CASE WHEN ${alias}.scope='user' THEN json_object('kind','user')
      ELSE json_object('kind','project','projectId',${alias}.project_id) END,
    'applicability',${alias}.applicability,'basis',${alias}.basis,'sources',json(${alias}.sources),
    'status',${alias}.status,'createdAt',${alias}.created_at,'updatedAt',${alias}.updated_at)`;
}
function errorResult(code, message) {
  return `json_object('ok',json('false'),'error',json_object('code',${text(code)},'message',${text(message)}))`;
}
function rejectWhen(condition, code, message) {
  return `INSERT INTO outcome SELECT ${errorResult(code, message)} WHERE ${gate} AND (${condition});`;
}
function success(data) {
  return `INSERT INTO outcome SELECT json_object('ok',json('true'),'data',${data}) WHERE ${gate};`;
}
function snapshot(id) {
  return `INSERT INTO memory_revisions(memory_id,revision,snapshot)
    SELECT m.id,m.revision,${record()} FROM memories m WHERE m.id=${text(id)} AND ${gate};`;
}
function requireMemory(scope, id, revision) {
  let sql = rejectWhen(`NOT EXISTS(SELECT 1 FROM memories WHERE id=${text(id)} AND (${predicate(scope)}))`,
    "NOT_FOUND", "当前范围内没有这条记忆。");
  if (revision !== undefined) {
    sql += rejectWhen(`EXISTS(SELECT 1 FROM memories WHERE id=${text(id)} AND revision<>${revision})`,
      "REVISION_CONFLICT", "记忆版本已变化，请重新读取后再更新。");
  }
  return sql;
}
function write(store, operation, scope, input, id, statements, data) {
  const key = string(input.idempotencyKey, "idempotencyKey", 200);
  const scopeKey = scope.kind === "user" ? "user" : scope.projectId;
  const hash = createHash("sha256").update(JSON.stringify(canonical({ operation, ...input, scope }))).digest("hex");
  const previous = `scope_key=${text(scopeKey)} AND key=${text(key)}`;
  return store.transaction(`
    CREATE TEMP TABLE outcome(payload TEXT NOT NULL);
    INSERT INTO outcome SELECT CASE WHEN request_hash=${text(hash)} THEN response
      ELSE ${errorResult("IDEMPOTENCY_CONFLICT", "该幂等键已经用于其他请求。")} END
      FROM memory_requests WHERE ${previous};
    ${statements}
    ${success(data)}
    INSERT INTO memory_requests(scope_key,key,request_hash,memory_id,response)
      SELECT ${text(scopeKey)},${text(key)},${text(hash)},COALESCE(json_extract(payload,'$.data.memory.id'),${text(id)}),payload FROM outcome
      WHERE json_extract(payload,'$.ok')=1
      ON CONFLICT(scope_key,key) DO NOTHING;
    SELECT payload FROM outcome;
  `);
}

function remember(store, scope, input) {
  fields(input, ["scope", "content", "applicability", "basis", "sources", "idempotencyKey"]);
  const content = string(input.content, "content");
  const applicability = input.applicability === undefined ? null : string(input.applicability, "applicability", 2000);
  if (!bases.includes(input.basis)) fail("basis 必须是 user-stated、observed 或 inferred。");
  const sourceJson = JSON.stringify(canonical(sources(input.sources)));
  const status = input.basis === "inferred" ? "candidate" : "active";
  const id = `mem_${randomUUID()}`;
  const now = new Date().toISOString();
  const duplicate = `SELECT id FROM memories WHERE (${predicate(scope)}) AND content=${text(content)}
    AND applicability IS ${text(applicability)} AND basis=${text(input.basis)}
    AND sources=${text(sourceJson)} AND status=${text(status)} LIMIT 1`;
  return write(store, "remember", scope, input, id, `
    CREATE TEMP TABLE duplicate AS ${duplicate};
    INSERT INTO memories(id,scope,project_id,content,search_text,applicability,basis,sources,status,revision,created_at,updated_at)
      SELECT ${text(id)},${text(scope.kind)},${text(scope.projectId)},${text(content)},
        ${text(searchText(content, applicability))},${text(applicability)},${text(input.basis)},${text(sourceJson)},
        ${text(status)},1,${text(now)},${text(now)} WHERE ${gate} AND NOT EXISTS(SELECT 1 FROM duplicate);
    ${snapshot(id)}
  `, `json_object('outcome',CASE WHEN EXISTS(SELECT 1 FROM duplicate) THEN 'duplicate' ELSE 'created' END,
    'memory',json((SELECT ${record()} FROM memories m WHERE m.id=COALESCE((SELECT id FROM duplicate),${text(id)}))))`);
}

function revise(store, scope, input) {
  fields(input, ["scope", "id", "expectedRevision", "content", "applicability", "basis", "sources", "status", "idempotencyKey"]);
  const id = string(input.id, "id", 100);
  const revision = integer(input.expectedRevision, "expectedRevision", 1, 2147483646);
  const content = string(input.content, "content");
  const applicability = input.applicability === undefined ? null : string(input.applicability, "applicability", 2000);
  if (!bases.includes(input.basis)) fail("必须提供有效 basis。");
  const status = input.status === undefined ? (input.basis === "inferred" ? "candidate" : "active") : input.status;
  if (!statuses.includes(status) || (input.basis === "inferred" && status === "active")) fail("推断不能直接激活，或 status 无效。");
  const sourceJson = JSON.stringify(canonical(sources(input.sources)));
  return write(store, "revise", scope, input, id, `
    ${requireMemory(scope, id, revision)}
    UPDATE memories SET content=${text(content)},search_text=${text(searchText(content, applicability))},
      applicability=${text(applicability)},basis=${text(input.basis)},sources=${text(sourceJson)},
      status=${text(status)},revision=revision+1,updated_at=${text(new Date().toISOString())}
      WHERE id=${text(id)} AND ${gate};
    ${snapshot(id)}
  `, `json_object('memory',json((SELECT ${record()} FROM memories m WHERE m.id=${text(id)})))`);
}

function forget(store, scope, input) {
  fields(input, ["scope", "id", "expectedRevision", "mode", "reason", "idempotencyKey", "dryRun"]);
  const id = string(input.id, "id", 100);
  const revision = integer(input.expectedRevision, "expectedRevision", 1, 2147483646);
  if (!["retract", "purge"].includes(input.mode)) fail("mode 必须是 retract 或 purge。");
  string(input.reason, "reason", 2000);
  if (input.dryRun !== undefined && typeof input.dryRun !== "boolean") fail("dryRun 必须是布尔值。");
  if (input.dryRun) {
    const current = get(store, scope, { id }).data.memory;
    if (current.revision !== revision) throw new MemoryError("REVISION_CONFLICT", "记忆版本已变化。");
    return { ok: true, data: { id, mode: input.mode, dryRun: true } };
  }
  const mutations = input.mode === "purge" ? `
    UPDATE memory_requests SET response=${errorResult("MEMORY_PURGED", "该操作关联的记忆已永久删除，不能重放。")}
      WHERE memory_id=${text(id)} AND ${gate};
    DELETE FROM memories WHERE id=${text(id)} AND ${gate};
  ` : `
    UPDATE memories SET status='retracted',revision=revision+1,updated_at=${text(new Date().toISOString())}
      WHERE id=${text(id)} AND ${gate};
    ${snapshot(id)}
  `;
  return write(store, "forget", scope, input, id, `
    ${requireMemory(scope, id, revision)}
    ${mutations}
  `, `json_object('id',${text(id)},'mode',${text(input.mode)},'reason',${text(input.reason)})`);
}

function feedback(store, scope, input) {
  fields(input, ["scope", "id", "expectedRevision", "kind", "comment", "idempotencyKey"]);
  const id = string(input.id, "id", 100);
  const revision = integer(input.expectedRevision, "expectedRevision", 1, 2147483647);
  if (!["useful", "outdated", "incorrect"].includes(input.kind)) fail("kind 必须是 useful、outdated 或 incorrect。");
  const comment = input.comment === undefined ? null : string(input.comment, "comment", 2000);
  const feedbackId = `fb_${randomUUID()}`;
  return write(store, "feedback", scope, input, id, `
    ${requireMemory(scope, id, revision)}
    INSERT INTO memory_feedback(id,memory_id,revision,kind,comment,created_at)
      SELECT ${text(feedbackId)},${text(id)},${revision},${text(input.kind)},${text(comment)},${text(new Date().toISOString())}
      WHERE ${gate};
  `, `json_object('id',${text(feedbackId)},'memoryId',${text(id)},'revision',${revision},'kind',${text(input.kind)})`);
}

function get(store, scope, input) {
  fields(input, ["scope", "id", "revision", "history", "historyLimit", "beforeRevision"]);
  const id = string(input.id, "id", 100);
  if (input.revision !== undefined) integer(input.revision, "revision", 1, 2147483647);
  if (input.history !== undefined && typeof input.history !== "boolean") fail("history 必须是布尔值。");
  const limit = integer(input.historyLimit ?? 20, "historyLimit", 1, 100);
  const before = integer(input.beforeRevision ?? 2147483647, "beforeRevision", 1, 2147483647);
  const selected = input.revision === undefined ? "NULL"
    : `(SELECT snapshot FROM memory_revisions WHERE memory_id=m.id AND revision=${input.revision})`;
  const history = input.history ? `(SELECT json_group_array(json(snapshot)) FROM (
    SELECT snapshot FROM memory_revisions WHERE memory_id=m.id AND revision<${before}
      ORDER BY revision DESC LIMIT ${limit + 1}))` : "NULL";
  const current = store.query(`SELECT ${record()} AS memory,${selected} AS selected,${history} AS history
    FROM memories m WHERE m.id=${text(id)} AND (${predicate(scope, "m")});`)[0];
  if (!current) throw new MemoryError("NOT_FOUND", "当前范围内没有这条记忆。");
  if (input.revision !== undefined && !current.selected) throw new MemoryError("NOT_FOUND", "没有指定修订版本。");
  const data = { memory: JSON.parse(input.revision === undefined ? current.memory : current.selected) };
  if (input.history) {
    const rows = JSON.parse(current.history);
    data.history = rows.slice(0, limit);
    data.nextBeforeRevision = rows.length > limit ? data.history.at(-1).revision : null;
  }
  return { ok: true, data };
}

function retrieve(store, scope, input) {
  fields(input, ["scope", "query", "includeUser", "budget"]);
  const query = matchQuery(string(input.query, "query", 1000));
  if (input.includeUser !== undefined && typeof input.includeUser !== "boolean") fail("includeUser 必须是布尔值。");
  const budget = input.budget === undefined ? {} : input.budget;
  fields(budget, ["maxItems", "maxChars"]);
  const maxItems = integer(budget.maxItems ?? 10, "maxItems", 1, 50);
  const maxChars = integer(budget.maxChars ?? 12000, "maxChars", 1, 100000);
  const filter = scope.kind === "project" && input.includeUser !== false
    ? `((${predicate(scope, "m")}) OR m.scope='user')` : `(${predicate(scope, "m")})`;
  const rows = store.query(`SELECT ${record()} AS memory,bm25(memory_fts) AS score
    FROM memory_fts JOIN memories m ON m.rowid=memory_fts.rowid
    WHERE memory_fts MATCH ${text(query)} AND m.status='active' AND ${filter}
    ORDER BY score,m.id LIMIT 201;`);
  const items = [];
  let remaining = maxChars;
  let truncated = rows.length > 200;
  for (const row of rows.slice(0, 200)) {
    if (items.length >= maxItems || remaining <= 0) { truncated = true; break; }
    const memory = JSON.parse(row.memory);
    const fullLength = memory.content.length;
    if (fullLength > remaining) {
      memory.content = memory.content.slice(0, remaining);
      // Do not leave a UTF-16 surrogate pair split at the budget boundary.
      if (/[\uD800-\uDBFF]$/.test(memory.content)) memory.content = memory.content.slice(0, -1);
      truncated = true;
    }
    remaining -= memory.content.length;
    items.push({ ...memory, contentTruncated: memory.content.length < fullLength, reason: "FTS5 词项匹配", score: row.score });
  }
  return { ok: true, data: { items, truncated, search: "fts5", budgetUnit: "content-utf16-chars" } };
}

function runMemory(operation, input, { workspace = process.cwd() } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) fail("请求必须是 JSON 对象。");
  const operations = { remember, retrieve, get, revise, forget, feedback };
  if (operation !== "init" && !operations[operation]) throw new MemoryError("UNKNOWN_COMMAND", "未知记忆命令。");
  if (operation === "init") {
    fields(input, ["name"]);
    if (input.name !== undefined) string(input.name, "name", 200);
  }
  const store = openStore();
  if (operation === "init") {
    const project = initializeProject(workspace, input.name);
    registerProject(store, project);
    return { ok: true, data: { projectId: project.projectId, name: project.name, file: project.file, root: project.root } };
  }
  const scope = resolveScope(input, workspace, store);
  return operations[operation](store, scope, input);
}

module.exports = { runMemory };
