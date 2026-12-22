const { createHash, randomUUID } = require("crypto");
const { MemoryError, text, openStore } = require("./store.js");
const { initializeProject, resolveScope, registerProject } = require("./projects.js");

const { search, searchMany, pack, feedback: votes, conflict, warnings } = require('./retrieval.js');
const knowledge = require('./knowledge.js');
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
  // Single Han characters have no bigram posting. Keep other searchable terms.
  const searchable=tokens.filter(token=>!/^\p{Script=Han}$/u.test(token));
  if (!searchable.length) fail('中文查询请使用至少两个连续汉字。');
  return searchable.map((token) => {
    if (/^\p{Script=Han}+$/u.test(token)) {
      const chars = Array.from(token);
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
    'metadata',json(coalesce((SELECT metadata FROM memory_attributes WHERE memory_id=${alias}.id),'{}')),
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
  const prefix = `
    CREATE TEMP TABLE outcome(payload TEXT NOT NULL);
    INSERT INTO outcome SELECT CASE WHEN request_hash=${text(hash)} THEN
      CASE WHEN json_type(response,'$.replayRevision') IS NULL THEN response
        ELSE json_set(json_remove(response,'$.replayRevision'),'$.data.memory',json((SELECT snapshot FROM memory_revisions r
          WHERE r.memory_id=memory_requests.memory_id AND r.revision=json_extract(response,'$.replayRevision')))) END
      ELSE ${errorResult("IDEMPOTENCY_CONFLICT", "该幂等键已经用于其他请求。")} END
      FROM memory_requests WHERE ${previous};`;
  const finish = `
    ${success(data)}
    INSERT INTO memory_requests(scope_key,key,request_hash,memory_id,response)
      SELECT ${text(scopeKey)},${text(key)},${text(hash)},COALESCE(json_extract(payload,'$.data.memory.id'),${text(id)}),
        CASE WHEN json_type(payload,'$.data.memory') IS NULL OR NOT EXISTS(
          SELECT 1 FROM memory_revisions r WHERE r.memory_id=json_extract(payload,'$.data.memory.id')
          AND r.revision=json_extract(payload,'$.data.memory.revision') AND r.snapshot=json_extract(payload,'$.data.memory')) THEN payload ELSE
          json_set(json_remove(payload,'$.data.memory'),'$.replayRevision',json_extract(payload,'$.data.memory.revision')) END FROM outcome
      WHERE json_extract(payload,'$.ok')=1
      ON CONFLICT(scope_key,key) DO NOTHING;
    SELECT payload FROM outcome;`;
  if (typeof statements!=='function') return store.transaction(prefix+statements+finish);
  return store.transaction(db=>{
    db.exec(prefix);
    if (!db.prepare('SELECT 1 FROM outcome').get()) statements(db);
    db.exec(finish);
  });
}

function attributes(input) {
  const meta = {...(input.metadata || {})};
  if (input.metadata !== undefined) fields(input.metadata,['kind','subject','key','value','verifiedAt','validFrom','validUntil','needsVerification','supersedes','summary','details','appliesTo','confidence']);
  knowledge.normalizeKnowledge(meta);
  if (meta.kind !== undefined && !['fact','experience','decision','constraint','preference'].includes(meta.kind)) fail('Invalid kind');
  if (['subject','key','value'].some(k=>Object.hasOwn(meta,k))) {
    for (const key of ['subject','key','value']) string(meta[key],key,500);
  }
  if (meta.needsVerification !== undefined && typeof meta.needsVerification !== 'boolean') fail('Invalid verification flag');
  for(const k of ['verifiedAt','validFrom','validUntil']) if (meta[k] !== undefined) {
    if (!/^\d{4}-\d\d-\d\dT/.test(string(meta[k],k,40)) || !/(Z|[+-]\d\d:\d\d)$/.test(meta[k]) || !Number.isFinite(Date.parse(meta[k]))) fail('Invalid timestamp');
    meta[k]=new Date(meta[k]).toISOString();
  }
  if (meta.validUntil && meta.validFrom && meta.validUntil<=meta.validFrom) fail('Invalid validity interval');
  if (meta.supersedes !== undefined) {
    fields(meta.supersedes,['id','expectedRevision']);
    string(meta.supersedes.id,'id',100);
    integer(meta.supersedes.expectedRevision,'expectedRevision',1,2147483646);
    if (input.basis==='inferred' || meta.validFrom || meta.validUntil || input.id) fail('Replacement requires an active new memory');
  }
  return text(JSON.stringify(canonical(meta)));
}
function remember(store, scope, input) {
  fields(input, ['scope','content','applicability','basis','sources','idempotencyKey','metadata','expectedMatch']);
  let precondition = '';
  if (input.expectedMatch === null) {
    const identity = input.metadata?.key ? `OR (json_extract(a.metadata,'$.subject')=${text(input.metadata.subject)} AND json_extract(a.metadata,'$.key')=${text(input.metadata.key)})` : '';
    precondition = rejectWhen(`EXISTS(SELECT 1 FROM memories m LEFT JOIN memory_attributes a ON a.memory_id=m.id
      WHERE (${predicate(scope,'m')}) AND m.status='active' AND ((m.content=${text(input.content)} AND m.applicability IS ${text(input.applicability)}) ${identity}))`,
      'REVISION_CONFLICT','Related knowledge changed; propose again');
  } else if (input.expectedMatch !== undefined) {
    fields(input.expectedMatch,['id','expectedRevision']);
    const expected = string(input.expectedMatch.id,'expectedMatch.id',100);
    precondition = requireMemory(scope,expected,integer(input.expectedMatch.expectedRevision,'expectedRevision',1,2147483646)) +
      rejectWhen(`NOT EXISTS(SELECT 1 FROM duplicate WHERE id=${text(expected)})`,'REVISION_CONFLICT','Match changed; propose again');
  }
  const metadata=attributes(input);
  const old=input.metadata?.supersedes;
  const content = string(input.content, "content");
  const applicability = input.applicability === undefined ? null : string(input.applicability, "applicability", 2000);
  if (!bases.includes(input.basis)) fail("basis 必须是 user-stated、observed 或 inferred。");
  const sourceJson = JSON.stringify(canonical(sources(input.sources)));
  const status = input.basis === "inferred" ? "candidate" : "active";
  const id = `mem_${randomUUID()}`;
  const now = new Date().toISOString();
  const duplicate = `SELECT id FROM memories WHERE (${predicate(scope)}) AND content=${text(content)}
    AND applicability IS ${text(applicability)} AND basis=${text(input.basis)}
    AND status=${text(status)} AND coalesce((SELECT metadata FROM memory_attributes WHERE memory_id=memories.id),'{}')=${metadata} ORDER BY id LIMIT 1`;
  return write(store, "remember", scope, input, id, `
    ${old ? `${requireMemory(scope,old.id,old.expectedRevision)}
      ${rejectWhen(`EXISTS(SELECT 1 FROM memories WHERE id=${text(old.id)} AND status<>'active')`,'INVALID_INPUT','Replacement target must be active')}
      ` : ''}
    CREATE TEMP TABLE duplicate AS ${duplicate};
    ${precondition}
    CREATE TEMP TABLE merged AS SELECT m.id, (SELECT json_group_array(json(value)) FROM (
      SELECT value FROM json_each(m.sources) UNION SELECT value FROM json_each(${text(sourceJson)})
    )) AS combined FROM memories m JOIN duplicate d ON d.id=m.id WHERE ${gate}
      AND EXISTS(SELECT value FROM json_each(${text(sourceJson)}) EXCEPT SELECT value FROM json_each(m.sources));
    ${rejectWhen("EXISTS(SELECT 1 FROM merged x JOIN memories m ON x.id=m.id JOIN memory_feedback f ON f.memory_id=m.id AND f.revision=m.revision WHERE f.kind IN ('outdated','incorrect'))",'REVIEW_NEEDED','Review flagged content before merging sources')}
    ${rejectWhen('EXISTS(SELECT 1 FROM merged WHERE json_array_length(combined)>10)','SOURCE_LIMIT','Merge would exceed ten sources')}
    ${old ? `UPDATE memories SET status='superseded',revision=revision+1,updated_at=${text(now)} WHERE id=${text(old.id)} AND ${gate};
      ${snapshot(old.id)}` : ''}
    UPDATE memories SET sources=(SELECT combined FROM merged),revision=revision+1,updated_at=${text(now)}
      WHERE id=(SELECT id FROM merged) AND ${gate};
    INSERT INTO memory_revisions(memory_id,revision,snapshot) SELECT m.id,m.revision,${record()} FROM memories m
      WHERE m.id=(SELECT id FROM merged) AND ${gate};
    INSERT INTO memories(id,scope,project_id,content,search_text,applicability,basis,sources,status,revision,created_at,updated_at)
      SELECT ${text(id)},${text(scope.kind)},${text(scope.projectId)},${text(content)},
        ${text(searchText(content, applicability))},${text(applicability)},${text(input.basis)},${text(sourceJson)},
        ${text(status)},1,${text(now)},${text(now)} WHERE ${gate} AND NOT EXISTS(SELECT 1 FROM duplicate);
    INSERT INTO memory_attributes(memory_id,metadata) SELECT ${text(id)},${metadata} WHERE ${gate} AND ${metadata}<>'{}' AND NOT EXISTS(SELECT 1 FROM duplicate);
    ${snapshot(id)}
  `, `json_object('outcome',CASE WHEN EXISTS(SELECT 1 FROM merged) THEN 'merged' WHEN EXISTS(SELECT 1 FROM duplicate) THEN 'duplicate' ELSE 'created' END,
    'memory',json((SELECT ${record()} FROM memories m WHERE m.id=COALESCE((SELECT id FROM duplicate),${text(id)}))))`);
}

function revise(store, scope, input, explicit=false) {
  fields(input, ['scope','id','expectedRevision','content','applicability','basis','sources','status','idempotencyKey','metadata',...(explicit?['relationships']:[])]);
  const metadata=attributes(input);
  const id = string(input.id, "id", 100);
  const revision = integer(input.expectedRevision, "expectedRevision", 1, 2147483646);
  const content = string(input.content, "content");
  const applicability = input.applicability === undefined ? null : string(input.applicability, "applicability", 2000);
  if (!bases.includes(input.basis)) fail("必须提供有效 basis。");
  const status = input.status === undefined ? (input.basis === "inferred" ? "candidate" : "active") : input.status;
  if (!statuses.includes(status) || (input.basis === "inferred" && status === "active")) fail("推断不能直接激活，或 status 无效。");
  const sourceJson = JSON.stringify(canonical(sources(input.sources)));
  const statements = `
    ${requireMemory(scope, id, revision)}
    ${input.metadata === undefined ? '' : `INSERT OR REPLACE INTO memory_attributes(memory_id,metadata) SELECT ${text(id)},${metadata} WHERE ${gate};`}
    UPDATE memories SET content=${text(content)},search_text=${text(searchText(content, applicability))},
      applicability=${text(applicability)},basis=${text(input.basis)},sources=${text(sourceJson)},
      status=${text(status)},revision=revision+1,updated_at=${text(new Date().toISOString())}
      WHERE id=${text(id)} AND ${gate};
    ${snapshot(id)}`;
  const result = `(SELECT ${record()} FROM memories m WHERE m.id=${text(id)})`;
  if (!explicit) return write(store,'revise',scope,input,id,statements,`json_object('memory',json(${result}))`);
  return write(store,'update',scope,input,id,db=>{
    db.exec(requireMemory(scope,id,revision));
    if (db.prepare('SELECT 1 FROM outcome').get()) return;
    const current = JSON.parse(db.prepare(`SELECT ${result} AS value`).get().value);
    const desiredMeta = input.metadata===undefined ? current.metadata : JSON.parse(db.prepare(`SELECT ${metadata} AS value`).get().value);
    for (const key of ['subject','key','kind']) {
      if (current.metadata[key]!==undefined && current.metadata[key]!==desiredMeta[key]) fail('Changing knowledge identity requires replacement');
    }
    if (current.status!=='active' || status!=='active' || input.basis==='inferred') fail('Update requires active knowledge');
    const graph = require('./update-links').plan(db,store.graph,scope,current,input);
    const sourceSet = list=>JSON.stringify(list.map(s=>JSON.stringify(canonical(s))).sort());
    if (current.content===content && current.applicability===applicability && current.basis===input.basis &&
        JSON.stringify(canonical(current.metadata))===JSON.stringify(canonical(desiredMeta)) &&
        sourceSet(current.sources)===sourceSet(input.sources) && !graph.changed) {
      db.exec(success(`json_object('outcome','unchanged','memory',json(${result}))`));
      return;
    }
    db.exec(statements);
    graph.apply();
  },`json_object('outcome','updated','memory',json(${result}))`);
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
  if (/^edge:[1-9]\d*$/.test(id)) {
    fields(input,['scope','id']);
    const result=require('./graph-search').searchGraph(store,scope,{edgeId:Number(id.slice(5)),search:'fts5'},null,{items:[],truncated:false},true);
    const memory=result.items.find(x=>x.id===id);
    if(!memory)throw new MemoryError('NOT_FOUND','No current relationship in scope');
    return {ok:true,data:{memory}};
  }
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
  fields(input, ['scope','query','queries','fusion','includeUser','budget','includeSources','includeExcerpts','includeFlagged','context','search','predicate','customPredicate','qualifiers','validAt','knownAt','entityId']);
  const graph=require('./graph-search');
  const restricted=graph.validate(input);
  const questions = knowledge.questions(input.query,input.queries);
  if(input.fusion!==undefined && (!questions.length || !['coverage','rrf'].includes(input.fusion))) fail('Use coverage or rrf with queries');
  const mode = input.search === undefined ? 'hybrid' : input.search;
  if (!['fts5','vector','hybrid','rerank'].includes(mode)) fail('Invalid search mode');
  for (const k of ['includeSources','includeExcerpts','includeFlagged']) if (input[k] !== undefined && typeof input[k] !== 'boolean') fail('Invalid source option');
  if (input.includeExcerpts && !input.includeSources) fail('includeExcerpts requires includeSources');
  const context = input.context === undefined ? null : knowledge.plan(input.context,input.query);
  const queries = (context?.queries || [input.query]).map(query => ({query, exact:matchQuery(string(query,'query',1000))}));
  if (input.includeUser !== undefined && typeof input.includeUser !== "boolean") fail("includeUser 必须是布尔值。");
  const budget = input.budget === undefined ? {} : input.budget;
  fields(budget, ['maxItems','maxChars','maxOutputBytes']);
  // Scale the combined foreground budget with the fivefold increase in candidates.
  const full = mode === 'hybrid';
  const maxItems = integer(budget.maxItems ?? (full ? 15 : 3), 'maxItems', 1, 50);
  const maxChars = integer(budget.maxChars ?? (full ? 10000 : 2000), 'maxChars', 1, 100000);
  const maxBytes = integer(budget.maxOutputBytes ?? (full ? 40960 : 8192),'maxOutputBytes',1,1048576);
  const filter = scope.kind === "project" && input.includeUser !== false
    ? `((${predicate(scope, "m")}) OR m.scope='user')` : `(${predicate(scope, "m")})`;
  const generation=store.graph&&store.native?.prepare('PRAGMA data_version').get().data_version;
  const finish=result=>{
    const merged=graph.searchGraph(store,scope,{...input,search:mode},context,result,restricted);
    const plain=merged.items.filter(x=>!x.edgeId);
    if(plain.length){
      const condition=require('./retrieval').eligible(input,filter,context);
      const visible=new Map(store.query(`SELECT m.id,m.revision FROM memories m LEFT JOIN memory_attributes a ON a.memory_id=m.id WHERE m.id IN (${plain.map(x=>text(x.id)).join(',')}) AND ${condition}`).map(r=>[r.id,r.revision]));
      if(plain.some(x=>visible.get(x.id)!==x.revision))throw new MemoryError('STORE_BUSY','Knowledge eligibility changed during retrieval');
    }
    if(generation&&generation!==store.native.prepare('PRAGMA data_version').get().data_version)throw new MemoryError('STORE_BUSY','Memory changed during retrieval');
    return pack(merged,maxItems,maxChars,maxBytes);
  };
  if (questions.length>1) {
    if(mode==='rerank') fail('Use one query for reranking');
    const plans=questions.map(query=>{
      const terms=context?knowledge.plan(input.context,query).queries:[query];
      return {query,terms:terms.map(term=>({query:term,exact:matchQuery(term)}))};
    });
    return finish(searchMany(store,{...input,search:mode},plans,filter,context));
  }
  return finish(search(store,{...input,search:mode},queries,filter,context));
}

function inspect(store,scope,input) {
  fields(input,['scope','id','limit','before','maintenance','sourceDigests']);
  if (input.sourceDigests !== undefined) {
    if (!input.id || !Array.isArray(input.sourceDigests) || input.sourceDigests.length > 10) fail('Provide an id and up to ten source digests');
    for (const entry of input.sourceDigests) {
      fields(entry,['uri','digest']);
      string(entry.uri,'uri',2000);
      string(entry.digest,'digest',200);
    }
  }
  const limit=integer(input.limit ?? 20,'limit',1,100);
  if(input.maintenance !== undefined && typeof input.maintenance!=='boolean') fail('Invalid maintenance flag');
  const filter=predicate(scope,'m');
  const rows=store.query(`SELECT m.id,m.revision,m.status,a.metadata,${votes()} AS votes,${conflict()} AS conflicted
    FROM memories m LEFT JOIN memory_attributes a ON a.memory_id=m.id WHERE (${filter})
    ${input.id===undefined?'':`AND m.id=${text(string(input.id,'id',100))}`}
    ${input.before===undefined?'':`AND m.id<${text(string(input.before,'before',100))}`}
    ${input.maintenance?`AND (m.status='candidate' OR conflicted OR json_extract(a.metadata,'$.needsVerification')=1 OR EXISTS(SELECT 1 FROM memory_feedback f WHERE f.memory_id=m.id AND f.revision=m.revision AND f.kind<>'useful'))`:''}
    ORDER BY m.id DESC LIMIT ${limit+1};`);
  const items=rows.slice(0,limit).map(row=>{
    const feedback=JSON.parse(row.votes), metadata=JSON.parse(row.metadata||'{}');
    return {id:row.id,revision:row.revision,status:row.status,metadata,feedback,warnings:warnings(row,metadata,feedback)};
  });
  const data={items,nextBefore:rows.length>limit?items.at(-1).id:null,schema:store.version};
  if (!input.id) {
    data.stats=store.query(`SELECT count(*) AS records,coalesce(sum(length(CAST(m.content AS BLOB))),0) AS contentBytes,
      coalesce(sum(m.revision),0) AS revisions,coalesce(sum(m.status='active'),0) AS active,
      coalesce(sum(m.status='candidate'),0) AS candidates FROM memories m WHERE (${filter});`)[0] || {records:0,contentBytes:0,revisions:0,active:0,candidates:0};
    data.pendingIndexUpdates=store.outbox ? store.query(`SELECT count(*) AS n FROM memory_index_outbox WHERE scope_key=${text(scope.projectId ?? 'user')}`)[0].n : 0;
    data.feedbackByVersion=store.query(`SELECT f.kind,f.revision=m.revision AS current,count(*) AS total
      FROM memory_feedback f JOIN memories m ON f.memory_id=m.id WHERE (${filter}) GROUP BY f.kind,current ORDER BY f.kind,current;`);
  }
  if(input.id && items.length) data.history=store.query(`SELECT revision,kind,comment,created_at FROM memory_feedback WHERE memory_id=${text(input.id)} ORDER BY created_at DESC LIMIT ${limit};`);
  if (input.id && items.length && input.sourceDigests) {
    const source = get(store,scope,{id:input.id}).data.memory;
    if (source.revision !== items[0].revision) throw new MemoryError('REVISION_CONFLICT','Refresh the memory before checking evidence');
    data.sourceChecks=input.sourceDigests.map(({uri,digest})=>{
      const pinned=source.sources.find(s=>s.uri===uri && s.digest);
      return {uri,state:!pinned?'unknown':pinned.digest===digest?'current':'changed'};
    });
    if (data.sourceChecks.some(s=>s.state==='changed')) items[0].warnings.push('source-changed');
  }
  if(scope.kind==='project') data.locations=store.query(`SELECT path FROM project_locations WHERE project_id=${text(scope.projectId)} ORDER BY path;`).map(r=>r.path);
  return {ok:true,data};
}

function maintenance(input) {
  fields(input,['action','dryRun','allScopes']);
  if (input.allScopes !== true || !['rebuild','compact'].includes(input.action) || typeof input.dryRun !== 'boolean') {
    fail('Specify action rebuild or compact, allScopes:true and an explicit dryRun boolean');
  }
  const store = openStore({readOnly:input.dryRun});
  try {
    if (!input.dryRun) {
      if (input.action === 'rebuild') store.query(`BEGIN IMMEDIATE; INSERT INTO memory_fts(memory_fts) VALUES('rebuild'); ${store.graph ? 'DELETE FROM memory_fact_fts; INSERT INTO memory_fact_fts(rowid,fact) SELECT id,document FROM memory_fact_documents;' : ''} COMMIT;`);
      else store.query('VACUUM;');
    }
    return {ok:true,data:{action:input.action,allScopes:true,dryRun:input.dryRun,schema:store.version}};
  } finally { store.close(); }
}

// A successful full-scope reconciliation covers only work visible before it began.
// Newer events (including another revision of the same ID) keep a higher sequence.
function syncDerived(store,scope,automatic=false,initialize=false,rebuild=false) {
  const key = scope.projectId ?? 'user';
  const watermark = store.outbox && store.query(`SELECT max(sequence) AS n FROM memory_index_outbox WHERE scope_key=${text(key)}`)[0].n;
  const provider = require('./providers/local');
  const filter = predicate(scope,'m');
  const vectors = rebuild ? provider.rebuild(store,scope,filter) : provider.sync(store,scope,filter,automatic,initialize);
  const result = require('./graph-search').syncFacts(store,scope,vectors,automatic,rebuild);
  if (watermark && result?.ok && result.data && !result.data.skipped) {
    const db = new (require('node:sqlite').DatabaseSync)(store.file);
    try {
      db.exec('PRAGMA busy_timeout=500');
      db.prepare('DELETE FROM memory_index_outbox WHERE scope_key=? AND sequence<=?').run(key,watermark);
    } finally { db.close(); }
  }
  return result;
}

function runMemory(operation, input, { workspace = process.cwd(), onIndexPending, deferIndex, automaticSync = false, initializeIndex = false, beforeCommit } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) fail("请求必须是 JSON 对象。");
  if (operation === 'maintenance') return maintenance(input);
  if (operation === 'plan') {
    fields(input,['query','queries','context']);
    const questions=knowledge.questions(input.query,input.queries);
    if (input.query !== undefined) string(input.query,'query',1000);
    const data = knowledge.plan(input.context === undefined ? {} : input.context,input.query);
    data.queries.forEach(matchQuery);
    if(questions.length){questions.forEach(matchQuery);data.questions=questions;}
    return {ok:true,data};
  }
  if (['remember','revise','update','feedback','forget','entity'].includes(operation) && knowledge.sensitive(input)) fail('Remove sensitive data before storing a memory');
  const operations = { remember, retrieve, get, revise, update:(store,scope,input)=>revise(store,scope,input,true), forget, feedback, inspect,
    entity:(store,scope,input)=>{
      fields(input,['scope','action','entityId','name','knowledgeId','revision','evidenceId','dryRun']);
      return require('./graph').label(store,scope,input);
    },
    sync: (store,scope,input) => {
      fields(input,['scope']);
      return syncDerived(store,scope,automaticSync,initializeIndex) ?? {ok:true,data:null};
    },
    reindex: (store,scope,input) => {
      fields(input,['scope']);
      return syncDerived(store,scope,false,false,true);
    },
    propose: (store,scope,input) => knowledge.propose(store,scope,input,{predicate,attributes,sources,canonical,string,fields}) };
  if (operation !== 'init' && !Object.hasOwn(operations,operation)) throw new MemoryError("UNKNOWN_COMMAND", "未知记忆命令。");
  if (operation === "init") {
    fields(input, ["name"]);
    if (input.name !== undefined) string(input.name, "name", 200);
  }
  const readOnly = ['retrieve','get','inspect','propose','reindex','sync'].includes(operation) || (operation==='forget' && input.dryRun===true);
  const store = openStore({readOnly,beforeCommit});
  try {
    if (operation === 'init') {
      const project = initializeProject(workspace, input.name);
      registerProject(store, project);
      return { ok: true, data: { projectId: project.projectId, name: project.name, file: project.file, root: project.root } };
    }
    const scope = resolveScope(input, workspace, store, readOnly);
    const result = operations[operation](store, scope, input);
    if (result.ok && !readOnly && ['remember','revise','update','forget'].includes(operation)) {
      // The primary receipt is durable. A derived-index failure must not change
      // that receipt or turn a successful mutation into a failed write.
      let pending;
      try {
        if (deferIndex && !process.env.CSL_MEMORY_SOCKET) {
          deferIndex(scope);
          return result;
        }
        const sync = syncDerived(store,scope,true);
        if (sync?.data.skipped) pending = 'INDEX_STALE';
      } catch (error) {
        pending = error instanceof MemoryError ? error.code : 'INDEX_UNAVAILABLE';
      }
      if (pending && onIndexPending) {
        // Reporting must not mask a committed write.
        try { onIndexPending(pending); } catch {}
      }
    }
    return result;
  } finally { store.close(); }
}

// One scoped read per list, without fetching evidence or revision history.
function listActiveMemories(workspace, user = false) {
  const store = openStore({readOnly:true});
  try {
    const scope = resolveScope(user ? {scope:{kind:'user'}} : {}, workspace, store, true);
    return store.query(`SELECT id,content FROM memories WHERE (${predicate(scope)})
      AND status='active' ORDER BY id DESC;`);
  } finally { store.close(); }
}

// Explicit corrections may address an expired or flagged active record.
function reviewTarget(workspace, requested, targetId) {
  const store = openStore({readOnly:true});
  try {
    const scope = resolveScope({scope:requested}, workspace, store, true);
    const filter = predicate(scope, 'm');
    const where = `(${filter}) AND m.status='active' AND m.id=${text(string(targetId,'id',100))}`;
    return store.query(`SELECT m.id,m.revision,m.content,m.applicability,
      (SELECT group_concat(DISTINCT f.kind) FROM memory_feedback f WHERE f.memory_id=m.id
        AND f.revision=m.revision AND f.kind IN ('incorrect','outdated')) AS feedback,
      json_extract(a.metadata,'$.subject') AS subject,json_extract(a.metadata,'$.key') AS key,
      json_extract(a.metadata,'$.value') AS value FROM memories m
      LEFT JOIN memory_attributes a ON a.memory_id=m.id WHERE ${where};`)[0];
  } finally { store.close(); }
}

module.exports = { runMemory, listActiveMemories, reviewTarget };
