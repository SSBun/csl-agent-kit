const { MemoryError, text } = require('./store.js');

const templates = {
  preference: ['condition', 'exceptions'],
  fact: ['context', 'verification'],
  decision: ['context', 'rationale', 'alternatives', 'reconsiderWhen'],
  experience: ['context', 'problem', 'cause', 'solution', 'outcome', 'failedAttempt'],
  constraint: ['context', 'impact', 'releaseCondition'],
};
const priorities = {
  feature: ['decision', 'constraint', 'fact'],
  bugfix: ['experience', 'constraint', 'fact'],
  performance: ['experience', 'decision', 'constraint'],
  architecture: ['decision', 'constraint', 'preference'],
  refactor: ['decision', 'constraint', 'experience'],
  review: ['constraint', 'experience', 'decision'],
  documentation: ['preference', 'decision', 'fact'],
  research: ['decision', 'experience', 'fact'],
  release: ['constraint', 'experience', 'fact'],
};
const dimensions = ['technologies', 'modules', 'topics', 'harnesses', 'scenarios'];
function invalid(message) { throw new MemoryError('INVALID_INPUT', message); }
function object(value, keys, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(k => !keys.includes(k))) invalid(`Invalid ${name}`);
}
function phrase(s, limit) {
  if (typeof s !== 'string' || !s.trim() || s.length > limit || s.includes('\0')) invalid('Invalid memory text');
  return s.trim();
}
function tags(value) {
  object(value, dimensions, 'applicability dimensions');
  return Object.fromEntries(Object.entries(value).map(([key, list]) => {
    if (!Array.isArray(list) || !list.length || list.length > 8) invalid(`Invalid ${key}`);
    return [key, [...new Set(list.map(s => phrase(s, 80).normalize('NFKC').toLowerCase()))].sort()];
  }));
}
function normalizeKnowledge(meta) {
  if (meta.summary !== undefined) meta.summary = phrase(meta.summary, 320);
  if (meta.appliesTo !== undefined) meta.appliesTo = tags(meta.appliesTo);
  if (meta.details !== undefined) {
    if (!Object.hasOwn(templates, meta.kind)) invalid('Details require a kind');
    object(meta.details, templates[meta.kind], 'details for this kind');
    if (!Object.keys(meta.details).length) invalid('Empty details');
    for (const value of Object.values(meta.details)) phrase(value, 1000);
  }
  if (meta.confidence !== undefined && !['low', 'medium', 'high'].includes(meta.confidence)) invalid('Invalid confidence');
  return meta;
}
function questions(query,extra){
  if(extra===undefined)return [];
  if(!Array.isArray(extra)||extra.length>3||typeof query!=='string')invalid('Use query and up to three additional queries');
  const seen=new Set(),result=[];
  for(const raw of [query,...extra]){
    const value=phrase(raw,1000);
    const key=value.normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
    if(!seen.has(key))result.push(raw);
    seen.add(key);
  }
  return result;
}
function plan(context, query) {
  object(context, ['intent', ...dimensions], 'context');
  const { intent, ...rest } = context;
  if (intent !== undefined && (typeof intent !== 'string' || !Object.hasOwn(priorities, intent))) invalid('Invalid intent');
  const normalized = tags(rest);
  const terms = [...new Set(['technologies','scenarios','modules','topics'].flatMap(k => normalized[k] || []))];
  if (query !== undefined) phrase(query,1000);
  if (!query && !terms.length) invalid('Provide a query or specific context');
  return { intent, tags: normalized, preferredKinds: priorities[intent] || [],
    queries: [...new Set([...(query ? [query] : []), ...terms])].slice(0, 6) };
}

// Match logical context only inside the caller's already authorized scope.
function matches(meta, context) {
  const hits = [];
  for (const key of dimensions) {
    const expected = meta.appliesTo?.[key];
    const current = context.tags[key];
    if (!expected || !current) continue;
    if (current.some(t => expected.includes(t))) hits.push(key);
    else if (key === 'harnesses') return null;
  }
  return hits;
}

// Reject common credential forms without returning the original input. This is
// defense in depth: the caller still has to screen sources and private material.
function sensitive(value) {
  if (typeof value === 'object' && value !== null) return Object.values(value).some(sensitive);
  return typeof value === 'string' && /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|\bBearer\s+[\w.+/=-]+|\b(?:password|passwd|api[_-]?key|access[_-]?token|secret)\s*[:=]\s*\S+|\b(?:sk-|ghp_)[\w-]{16,}/i.test(value);
}
function assess(input) {
  const { event, assessment, candidate } = input;
  if (!['completion','correction','decision','failure','preference','explicit'].includes(event)) invalid('Invalid formation event');
  object(assessment, ['reusable','durable','useful','costlyToRecover','verified','transient','sensitive'], 'assessment');
  if (Object.values(assessment).some(v => typeof v !== 'boolean')) invalid('Use boolean assessment signals');
  if (assessment.sensitive || sensitive(candidate)) return 'sensitive';
  if (assessment.transient) return 'transient';
  if (!candidate) return 'no-candidate';
  if (candidate.metadata?.needsVerification || candidate.metadata?.confidence === 'low') return 'needs-verification';
  if (candidate.metadata?.validUntil && Date.parse(candidate.metadata.validUntil) <= Date.now()) return 'expired';
  if (candidate.basis === 'inferred' || !assessment.verified || !candidate.sources?.length) return 'insufficient-evidence';
  if (!['correction','explicit'].includes(event) &&
      (!assessment.durable || !assessment.reusable || !(assessment.useful || assessment.costlyToRecover))) return 'low-value';
  return null;
}

function propose(store, scope, input, { predicate, attributes, sources, canonical, string, fields }) {
  fields(input, ['scope','event','assessment','candidate','target']);
  const result = (action, reason, related = [], write) => ({ok:true, data: {
    action, reason, related: related.map(r => ({id:r.id, revision:r.revision})),
    requiresConfirmation: ['revise','supersede','conflict'].includes(action) || (scope.kind === 'user' && Boolean(write)),
    ...(write ? {write} : {}),
  }});
  const skip = assess(input);
  if (skip) return result('skip', skip);
  const c = input.candidate;
  fields(c, ['content','applicability','metadata','basis','sources']);
  string(c.content, 'content');
  if (c.applicability !== undefined) string(c.applicability, 'applicability', 2000);
  if (!['observed','user-stated'].includes(c.basis) || !c.metadata?.kind || c.metadata.supersedes !== undefined) invalid('Supply a supported basis and kind; use target for replacements');
  sources(c.sources);
  const metadata = attributes(c);
  const target = input.target;
  const writeScope = scope.kind === 'user' ? {kind:'user'} : scope;
  const write = {operation:'remember', input:{...c, scope:writeScope}};
  const filter = predicate(scope, 'm');
  if (target !== undefined) {
    fields(target, ['id','expectedRevision','action']);
    if (!['revise','supersede'].includes(target.action) || !Number.isSafeInteger(target.expectedRevision) || target.expectedRevision < 1) invalid('Invalid correction target');
    const row = store.query(`SELECT id,revision,status FROM memories m WHERE (${filter}) AND m.id=${text(string(target.id,'id',100))};`)[0];
    if (!row) throw new MemoryError('NOT_FOUND','Unknown target in this scope');
    if (row.revision !== target.expectedRevision || row.status !== 'active') return result('conflict','stale-target',[row]);
    const ref = {id:row.id,expectedRevision:row.revision};
    if (target.action === 'revise') {
      write.operation = 'revise';
      Object.assign(write.input, ref);
    } else {
      write.input.metadata = {...c.metadata, supersedes:ref};
      attributes(write.input);
    }
    return result(target.action,'explicit-target',[row],write);
  }
  if (input.event === 'correction') return result('conflict','correction-needs-target');
  const {subject,key,value} = c.metadata;
  const sameKey = key ? `json_extract(a.metadata,'$.subject')=${text(subject)} AND json_extract(a.metadata,'$.key')=${text(key)}` : '0';
  const rows = store.query(`SELECT m.id,m.revision,m.sources,json_extract(a.metadata,'$.value') AS value,
      (m.content=${text(c.content)} AND m.applicability IS ${text(c.applicability)} AND m.basis=${text(c.basis)} AND coalesce(a.metadata,'{}')=${metadata}) AS identical,
      EXISTS(SELECT 1 FROM memory_feedback f WHERE f.memory_id=m.id AND f.revision=m.revision AND f.kind IN ('incorrect','outdated')) AS flagged
    FROM memories m LEFT JOIN memory_attributes a ON a.memory_id=m.id WHERE (${filter}) AND m.status='active'
      AND ((${sameKey}) OR (m.content=${text(c.content)} AND m.applicability IS ${text(c.applicability)})) ORDER BY m.id LIMIT 11;`);
  if (rows.length > 10) return result('conflict','too-many-related',rows.slice(0,10));
  if (rows.length > 1 && rows.every(r=>r.identical)) return result('conflict','ambiguous-match',rows);
  if (rows.some(r=>r.flagged)) return result('conflict','review-feedback',rows);
  if (rows.some(r=>!r.identical)) return result('conflict',key && rows.some(r=>r.value!==value)?'different-value':'review-overlap',rows);
  if (!rows.length) {
    write.input.expectedMatch = null;
    return result('create','new-knowledge',[],write);
  }
  const known = new Set(JSON.parse(rows[0].sources).map(x => JSON.stringify(canonical(x))));
  const size = known.size;
  for (const source of c.sources) known.add(JSON.stringify(canonical(source)));
  if (known.size === size) return result('duplicate','known-evidence',rows);
  if (known.size > 10) return result('conflict','source-limit',rows);
  write.input.expectedMatch = {id:rows[0].id,expectedRevision:rows[0].revision};
  return result('reinforce','new-evidence',rows,write);
}
module.exports = { normalizeKnowledge, plan, questions, matches, sensitive, propose };
