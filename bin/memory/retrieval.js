const { MemoryError, text } = require('./store.js');

const split = value => value.normalize('NFKC').replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase();
function tokens(value) {
  return split(value).replace(/\p{Script=Han}+/gu, run => ` ${run} `).match(/[\p{L}\p{N}]+/gu) || [];
}
// Engineering terminology only. Require complete segmentation and keep each
// concept mandatory. Unknown words stay literal, including identifiers.
const concepts = [
  ['request','requests','请求'],['timeout','timeouts','deadline','超时','时限'],
  ['connection','connections','连接'],['size','大小','容量'],
  ['connection pool','连接池'],['retry','retries','重试'],['latency','延迟'],
  ['package manager','dependency installation','依赖安装','安装依赖','包管理器'],
  ['deployment','deploy','deploying','部署'],['build','builds','构建'],
  ['configuration','config','配置'],['dependency','dependencies','依赖'],
  ['database','databases','数据库'],['query','queries','查询'],['slow query','slow queries','慢查询'],
  ['cache','caching','缓存'],['index','indexes','indices','索引'],['transaction','transactions','事务'],
  ['read','reads','读取'],['write','writes','写入'],['concurrency','concurrent','并发'],
  ['locking','lock','locks','加锁'],['process','processes','进程'],['thread','threads','线程'],
  ['queue','queues','队列'],['worker','workers','工作进程'],['limit','limits','限制'],
  ['log','logs','日志'],['error','errors','错误'],['warning','warnings','警告'],
  ['authentication','认证'],['authorization','授权'],['permission','permissions','权限'],
  ['session','sessions','会话'],['token','tokens','令牌'],['password','passwords','密码'],
  ['certificate','certificates','证书'],['signature','signatures','签名'],
  ['storage','存储'],['file','files','文件'],['directory','directories','目录'],
  ['server','servers','服务器'],['client','clients','客户端'],['service','services','服务'],
  ['backup','backups','备份'],['restore','restoration','恢复'],['migration','migrations','迁移'],
  ['compression','压缩'],['serialization','序列化'],['encoding','编码'],['format','格式'],
  ['version','versions','版本'],['release','releases','发布'],['pipeline','pipelines','流水线']
];
const aliases=new Map();
for (const group of concepts) for (const phrase of group) aliases.set(phrase,group);
function phraseMatch(phrase) {
  return phrase.split(' ').map(word=>{
    if (!/^\p{Script=Han}+$/u.test(word)) return `"${word}"`;
    const chars=Array.from(word);
    return `"${chars.slice(1).map((c,i)=>chars[i]+c).join(' ')}"`;
  }).join(' AND ');
}
function expansion(query) {
  if (query.length>120 || /[^\p{L}\p{N}\s]/u.test(query) || /[a-z][A-Z]/.test(query)) return;
  const input=tokens(query), groups=[];
  if (!input.length || input.length>8) return;
  for (let i=0;i<input.length;i++) {
    const word=input[i];
    const pair=aliases.get(`${word} ${input[i+1]}`);
    if (pair) {groups.push(pair);i++;continue;}
    if (!/^\p{Script=Han}+$/u.test(word)) {groups.push(aliases.get(word)||[word]);continue;}
    for(let start=0;start<word.length;) {
      let end=Math.min(start+8,word.length);
      while(end>=start+2 && !aliases.has(word.slice(start,end))) end--;
      if(end<start+2)return;
      groups.push(aliases.get(word.slice(start,end)));start=end;
    }
  }
  if(groups.length>8 || !groups.some(g=>g.length>1))return;
  return groups.map(g=>'('+g.map(phraseMatch).join(' OR ')+')').join(' AND ');
}
// Match simple declarative labels without erasing order, numbers, negation or conditions.
function identityOf(content) {
  const normalized=split(content).trim().replace(/\s+/g,' ');
  const pair=normalized.match(/^([a-z0-9]+) is the ([a-z0-9]+)\.?$/);
  if(pair) return `${pair[2]} ${pair[1]}`;
  return normalized.replace(/^([a-z0-9]+) policy ([a-z0-9]+)\.?$/, '$1 $2')
    .replace(/^(?:the )?([a-z0-9 ]+) is ([a-z0-9]+)\.?$/, '$1 $2').replace(/\.$/,'');
}
// A numeric suffix may represent a setting. Never mask embedded version,
// region or host identifiers, and never infer which number is newer.
function verificationKey(row,meta) {
  let subject;
  if (meta.key) subject=[meta.subject,meta.key];
  else {
    const label=identityOf(row.content).match(/^(?:default )?([a-z]+(?: [a-z]+)+) \d+(?:\.\d+)?(?: ([a-z]+))?$/);
    if (!label) return null;
    subject=[label[1],label[2]||'', 'numeric'];
  }
  return JSON.stringify([row.scope,row.project_id,row.basis,row.applicability,meta.appliesTo,meta.kind||'fact',subject]);
}
function candidates(query, exact) {
  const terms = tokens(query);
  const expressions = new Set([exact]);
  if (terms.length > 1 && terms.length <= 8 && terms.every(t => /^[a-z0-9]+$/.test(t))) {
    expressions.add(`"${terms.join('')}"`);
    expressions.add(terms.map(t=>`"${t}"`).join(' AND '));
  }
  // Expand Chinese short phrases, then check pair coverage after retrieval.
  const loose = terms.map(t => {
    const chars = Array.from(t);
    if (!/^\p{Script=Han}+$/u.test(t) || chars.length < 4 || chars.length > 32) return `"${t}"`;
    return '(' + chars.slice(0,-1).map((c,i)=>`"${c}${chars[i+1]}"`).join(' OR ') + ')';
  });
  if (loose.length && loose.length <= 64) expressions.add(loose.join(' AND '));
  return [...expressions];
}
function covers(query, value) {
  const hay = split(value);
  const words = new Set(tokens(value));
  const parts = tokens(query);
  if (words.has(parts.join(''))) return true;
  return parts.every(t => {
    if (!/^\p{Script=Han}+$/u.test(t)) return words.has(t);
    if (hay.includes(t)) return true;
    const chars = Array.from(t);
    if (chars.length < 4) return false;
    const covered = new Set();
    for (let i=1;i<chars.length;i++) if (hay.includes(chars[i-1]+chars[i])) {
      covered.add(i-1); covered.add(i);
    }
    return covered.size >= Math.max(4, Math.ceil(chars.length * .8));
  });
}
function feedback(alias = 'm') {
  return `json_object(${['useful','outdated','incorrect'].map(k => `'${k}',(SELECT count(*) FROM memory_feedback f WHERE f.memory_id=${alias}.id AND f.revision=${alias}.revision AND f.kind='${k}')`).join(',')})`;
}
function conflict(alias = 'm') {
  return `CASE WHEN json_extract(a.metadata,'$.key') IS NULL THEN 0 ELSE EXISTS(
    SELECT 1 FROM memory_attributes b CROSS JOIN memories other ON other.id=b.memory_id
    WHERE other.scope=${alias}.scope AND other.project_id IS ${alias}.project_id AND other.status='active'
    AND other.id<>${alias}.id AND json_extract(b.metadata,'$.subject')=json_extract(a.metadata,'$.subject')
    AND json_extract(b.metadata,'$.key')=json_extract(a.metadata,'$.key')
    AND coalesce(json_extract(b.metadata,'$.validFrom'),'')<=strftime('%Y-%m-%dT%H:%M:%fZ','now')
    AND coalesce(json_extract(b.metadata,'$.validUntil'),'Z')>strftime('%Y-%m-%dT%H:%M:%fZ','now')
    AND json_extract(b.metadata,'$.value')<>json_extract(a.metadata,'$.value')) END`;
}
function warnings(row, metadata, votes) {
  const result = [];
  if (row.conflicted) result.push('conflict');
  if (votes.incorrect) result.push('incorrect');
  if (votes.outdated) result.push('outdated');
  if (metadata.needsVerification) result.push('needs-verification');
  return result;
}
const { matches } = require('./knowledge.js');

function passes(queries, context) {
  const result = queries.flatMap(({query,exact},index) => candidates(query,exact).map((expression,stage) =>
    ({query,index,stage,expression})));
  for(const [index,{query}] of queries.entries()) {
    const expression=expansion(query);
    if(expression) result.push({query,index,stage:2,expression,expanded:true});
  }
  if (context) {
    const conditions = Object.entries(context.tags).filter(([key])=>key !== 'harnesses').map(([key,values]) =>
      `EXISTS(SELECT 1 FROM json_each(a.metadata,'$.appliesTo.${key}') WHERE value IN (${values.map(text).join(',')}))`);
    if (conditions.length) result.push({index:queries.length,stage:0,tags:conditions.join(' OR ')});
  }
  return result;
}
function eligible(input,filter,context){
  const harnesses=context?.tags.harnesses;
  const now=text(new Date().toISOString());
  return `m.status='active' AND (${filter})
    ${harnesses ? `AND (json_type(a.metadata,'$.appliesTo.harnesses') IS NULL OR EXISTS(SELECT 1 FROM json_each(a.metadata,'$.appliesTo.harnesses') WHERE value IN (${harnesses.map(text).join(',')})))` : ''}
    ${input.includeFlagged ? '' : `AND NOT EXISTS(SELECT 1 FROM memory_feedback bad WHERE bad.memory_id=m.id AND bad.revision=m.revision AND bad.kind IN ('outdated','incorrect'))`}
    AND coalesce(json_extract(a.metadata,'$.validFrom'),'')<=${now}
    AND coalesce(json_extract(a.metadata,'$.validUntil'),'Z')>${now}`;
}
const resultKeys=new WeakMap();
function rank(store, input, queries, filter, context, vectors, graphIds) {
  const found = new Map();
  let truncated = false;
  const where=eligible(input,filter,context);
  const stages=graphIds ? [{index:0,stage:0}]
    : vectors ? (vectors.length?[{index:0,stage:0}]:[]) : passes(queries,context);
  for (const {query,index,stage,expression,tags,expanded} of stages) {
    // The metadata pass also finds knowledge whose tags are absent from its prose.
    // Shared evidence can connect records without an attributes row.
    const source = graphIds ? `SELECT m.rowid AS mid,0 AS score FROM memories m
      LEFT JOIN memory_attributes a ON a.memory_id=m.id WHERE m.id IN (${graphIds.map(text).join(',')})`
      : vectors ? `SELECT m.rowid AS mid,-json_extract(v.value,'$.score') AS score
      FROM json_each(${text(JSON.stringify(vectors))}) v JOIN memories m ON m.id=json_extract(v.value,'$.id')
      LEFT JOIN memory_attributes a ON a.memory_id=m.id WHERE m.revision=json_extract(v.value,'$.revision')`
      : tags ? `SELECT m.rowid AS mid,0 AS score FROM memory_attributes a JOIN memories m ON m.id=a.memory_id WHERE (${tags})`
      : `SELECT m.rowid AS mid,bm25(memory_fts) AS score
         FROM memory_fts CROSS JOIN memories m ON m.rowid=memory_fts.rowid LEFT JOIN memory_attributes a ON a.memory_id=m.id
         WHERE memory_fts MATCH ${text(expression)}`;
    const rows = store.query(`WITH matches AS MATERIALIZED (
      ${source} AND ${where}
      ORDER BY score,m.id LIMIT 201)
      SELECT m.id,m.scope,m.project_id,m.content,m.revision,m.applicability,m.basis,m.status,
        ${input.includeSources ? 'm.sources' : 'json_array_length(m.sources) AS sourceCount'},
        a.metadata,${feedback()} AS votes,${conflict()} AS conflicted,matches.score
      FROM matches CROSS JOIN memories m ON m.rowid=matches.mid LEFT JOIN memory_attributes a ON a.memory_id=m.id
      ORDER BY matches.score,m.id;`);
    if (rows.length > 200) truncated = true;
    for (const [position,row] of rows.slice(0,200).entries()) {
      const previous = found.get(row.id);
      if (previous?.queries.has(index) || (stage && !expanded && !covers(query, row.content+' '+(row.applicability || '')))) continue;
      const metadata = JSON.parse(row.metadata || '{}');
      const dimensions = context ? matches(metadata,context) : [];
      if (!dimensions) continue;
      const votes = JSON.parse(row.votes);
      const flags = warnings(row,metadata,votes);
      const penalty = flags.filter(f=>f!=='conflict').length;
      const weight = (expanded ? .48 : stage ? .65 : 1) * (1 + .03*Math.min(3,votes.useful) + (metadata.verifiedAt ? .05 : 0));
      const kind = metadata.kind || 'fact';
      const priority = context?.preferredKinds.indexOf(kind) ?? -1;
      // Raw BM25 values are not comparable across different query expressions.
      const relevance = 1 + .2*dimensions.length + (priority < 0 ? 0 : .15*(3-priority));
      const contribution = context ? -weight*relevance*(tags ? .8 : 1)/(20+position) : weight*row.score;
      if (previous) {
        previous.rank += contribution;
        previous.queries.add(index);
        continue;
      }
      const identity = metadata.key ? [metadata.subject,metadata.key,metadata.value] : [identityOf(row.content)];
      const key = JSON.stringify([row.scope,row.project_id,row.applicability,metadata.appliesTo,metadata.kind||'fact',row.basis,...identity]);
      const sources = input.includeSources ? JSON.parse(row.sources) : null;
      const item = {id:row.id, revision:row.revision, scope:row.scope==='user'?{kind:'user'}:{kind:'project',projectId:row.project_id},
        content:row.content, applicability:row.applicability, basis:row.basis, status:row.status, kind:metadata.kind || 'fact',
        sourceCount:sources?.length ?? row.sourceCount, warnings:flags, feedback:votes, reason:stage?'lexical-fallback':'fts5', score:row.score};
      if (input.includeSources) item.sources = sources.map(({excerpt,...source})=>input.includeExcerpts?{...source,excerpt}:source);
      if(vectors){
        // Semantic similarity alone cannot establish an exact number or version.
        const numbers=value=>value.normalize('NFKC').match(/\d+(?:\.\d+)*/g)||[];
        const requested=numbers(input.query||'');
        if(requested.length){
          const available=new Set(numbers(row.content+' '+(row.applicability||'')));
          if(requested.some(term=>!available.has(term)))continue;
        }
        item.reason='vector';item.score=-row.score;
      }
      if(expanded) item.reason='terminology';
      if (input.search !== 'hybrid' && !context && metadata.summary && row.content.length>(input.budget?.maxChars??2000) && metadata.summary.length<row.content.length) {
        item.content=metadata.summary;item.summaryOnly=true;
      }
      if (context) {
        item.matchedDimensions = dimensions;
        item.intentMatch = priority >= 0;
        if (tags) item.reason = 'applicability';
        if (input.search !== 'hybrid' && (metadata.summary || row.content.length > 320)) {
          item.content = metadata.summary || row.content.slice(0,320).replace(/[\uD800-\uDBFF]$/,'');
          item.summaryOnly = true;
        }
      }
      const verified=!!metadata.verifiedAt && Date.parse(metadata.verifiedAt)<=Date.now();
      const subject=verified||metadata.needsVerification ? verificationKey(row,metadata) : null;
      found.set(row.id,{key,item,penalty,rank:contribution,queries:new Set([index]),verified,subject});
    }
  }
  const seen = new Set();
  const items = [];
  const all=[...found.values()];
  const direct=entry=>entry.queries.has(0) && !!input.query;
  const hasDirect=all.some(entry=>direct(entry)&&!entry.penalty);
  // Do not let a lone technology tag displace a match on the actual problem.
  const primary=all.filter(entry=>!hasDirect || direct(entry) || entry.item.intentMatch || entry.item.matchedDimensions?.length>=2 || entry.item.warnings.includes('conflict'));
  const reliable=new Set(primary.filter(e=>e.subject && e.verified && !e.item.warnings.length).map(e=>e.subject));
  const selected=primary.filter(entry=>input.includeFlagged || !reliable.has(entry.subject) ||
    !entry.item.warnings.includes('needs-verification') || entry.item.warnings.includes('conflict'));
  const compare=(a,b)=>a.penalty-b.penalty || Number(direct(b))-Number(direct(a)) ||
    Number(a.item.reason==='terminology')-Number(b.item.reason==='terminology') ||
    a.rank-b.rank || a.item.id.localeCompare(b.item.id);
  for (const {key,item} of selected.sort(compare)) {
    if (!seen.has(key)) {items.push(item);resultKeys.set(item,key);}
    seen.add(key);
  }
  return {items,truncated};
}
function fusion(lexical,semantic){
  const byId=new Map();
  for(const channel of [lexical,semantic]){
    channel.items.slice(0,20).forEach((item,i)=>{
      const id=resultKeys.get(item);
      const hit=byId.get(id)||{item,score:0,channels:[]};
      hit.score+=1/(60+i+1);
      hit.channels.push(item.reason);
      byId.set(id,hit);
    });
  }
  const hits=[...byId.values()].sort((a,b)=>b.score-a.score);
  return {items:hits.map(({item,score,channels})=>{
    const hit={...item,score,reason:'rrf',channels};
    resultKeys.set(hit,resultKeys.get(item));
    return hit;
  }),
    truncated:lexical.truncated||semantic.truncated||lexical.items.length>20};
}
// Fuse each question independently before combining ranks. Never compare raw
// BM25 or cosine scores across different queries. Reserve only actual hits.
function combine(lists,method){
  const entries=new Map();
  const groups=lists.map(({items},index)=>items.slice(0,20).map((item,i)=>{
    const key=resultKeys.get(item);
    const hit=entries.get(key)||{...item,score:0,questionIndexes:[]};
    hit.score+=1/(61+i);
    hit.questionIndexes.push(index);
    entries.set(key,hit);
    return hit;
  }));
  const chosen=new Set();
  if(method!=='rrf'){
    for(let i=0;i<2;i++)for(const group of groups){
      if(group[i])chosen.add(group[i]);
    }
  }
  for(const hit of [...entries.values()].sort((a,b)=>b.score-a.score))chosen.add(hit);
  return {items:[...chosen],truncated:lists.some(list=>list.truncated||list.items.length>20)};
}
function authorizedRows(store,input,filter,context){
  return store.query(`SELECT m.id,m.scope,m.project_id,m.revision FROM memories m
    LEFT JOIN memory_attributes a ON a.memory_id=m.id WHERE ${eligible(input,filter,context)}`);
}
function unavailableModel(){
  const native=require('./providers/llama-install');
  if(native.disabled())return 'MODEL_DISABLED';
  if(native.selected()){
    try { if(!native.installed())return 'MODEL_NOT_READY'; }
    catch { return 'MODEL_UNAVAILABLE'; }
  }
}
function searchMany(store,input,plans,filter,context){
  const lexical=({query,terms})=>rank(store,{...input,query},terms,filter,context);
  const fallback=code=>({...combine(plans.map(lexical),input.fusion),fallback:code});
  if(input.search==='fts5')return fallback();
  const reason=unavailableModel();
  if(reason)return fallback(reason);
  const authorized=()=>authorizedRows(store,input,filter,context);
  try{
    const hits=require('./providers/local').nearestMany(authorized(),plans.map(p=>p.query));
    const lists=plans.map((plan,i)=>{
      const semantic=rank(store,{...input,query:plan.query},plan.terms,filter,context,hits[i]);
      semantic.truncated=hits[i].length===20;
      return input.search==='vector'?semantic:fusion(lexical(plan),semantic);
    });
    const merged=combine(lists,input.fusion);
    const current=new Map(authorized().map(row=>[row.id,row.revision]));
    if(merged.items.some(item=>current.get(item.id)!==item.revision))return fallback('INDEX_STALE');
    return {...merged,search:input.search};
  }catch(error){return fallback(error instanceof MemoryError?error.code:'INDEX_UNAVAILABLE');}
}
function search(store,input,queries,filter,context){
  const lexical=()=>rank(store,input,queries,filter,context);
  if(!input.search||input.search==='fts5')return lexical();
  const reason=unavailableModel();
  if(reason)return {...lexical(),fallback:reason};
  const local=require('./providers/local');
  const query=input.query||queries.map(x=>x.query).join(' ');
  const authorized=()=>authorizedRows(store,input,filter,context);
  const fallback=error=>({...lexical(),fallback:error instanceof MemoryError?error.code:'INDEX_UNAVAILABLE'});
  try{
    const hits=local.nearest(authorized(),query,input.search==='rerank' ? .32 : .45);
    const semantic=rank(store,input,queries,filter,context,hits);
    semantic.truncated=hits.length===20;
    if(input.search==='vector')return {...semantic,search:'vector'};
    const fused=fusion(lexical(),semantic);
    // A correction or retraction during inference invalidates the shortlist.
    const stillCurrent=items=>{
      const revisions=new Map(authorized().map(r=>[r.id,r.revision]));
      return items.every(x=>revisions.get(x.id)===x.revision);
    };
    if(!stillCurrent(fused.items))return fallback(new MemoryError('INDEX_STALE','Memory changed'));
    fused.search='hybrid';
    if(input.search==='rerank'&&fused.items.length){
      const shortlist=fused.items.slice(0,15);
      let scores;
      try{scores=local.infer('rerank',query,shortlist.map(x=>[x.content,x.applicability].filter(Boolean).join('\n'))).values;}
      catch(error){
        // Do not return unverified low-threshold candidates after a failed rerank.
        return fallback(error);
      }
      if(!stillCurrent(shortlist))return fallback(new MemoryError('INDEX_STALE','Memory changed'));
      fused.truncated ||= shortlist.length<fused.items.length;
      fused.items=shortlist.map((item,i)=>({...item,reason:'rerank',score:scores[i]}))
        .filter(x=>x.score>=.35 || x.channels.some(reason=>reason!=='vector')).sort((a,b)=>b.score-a.score);
    }
    return {...fused,search:input.search};
  }catch(error){return fallback(error);}
}
function pack(result, maxItems, chars, bytes) {
  const data = {items:[],truncated:result.truncated,search:result.search||'fts5',budgetUnit:'content-utf16-chars'};
  if(result.fallback)data.fallback=result.fallback;
  const fits = () => Buffer.byteLength(JSON.stringify({apiVersion:1,ok:true,data})+'\n') <= bytes;
  if (!fits()) throw new MemoryError('BUDGET_TOO_SMALL','Response envelope exceeds budget');
  for (const item of result.items) {
    if (data.items.length >= maxItems || !chars) { data.truncated=true; break; }
    const full = item.content;
    function cut(n) {
      item.content=full.slice(0,n).replace(/[\uD800-\uDBFF]$/,'');
      item.contentTruncated=item.content.length<full.length;
    }
    data.items.push(item);
    cut(chars);
    if (!fits()) {
      let lo=0,hi=item.content.length;
      while(lo<hi) {
        const mid=Math.ceil((lo+hi)/2);
        cut(mid);
        if(fits()) lo=mid; else hi=mid-1;
      }
      cut(lo);
    }
    if (!item.content || !fits()) { data.items.pop(); data.truncated=true; break; }
    chars-=item.content.length;
    if(item.contentTruncated) data.truncated=true;
  }
  return {ok:true,data};
}
module.exports = {rank,search,searchMany,pack,feedback,conflict,warnings,eligible,tokens};
