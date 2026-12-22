'use strict';
const {MemoryError} = require('./store');
const graph = require('./graph');
const invalid = message=>{throw new MemoryError('INVALID_INPUT',message);};
const identity = s=>JSON.stringify([s.type,s.uri,s.digest || '',s.excerpt || '']);

// Called only after the request receipt, scope and revision checks under BEGIN IMMEDIATE.
function plan(db,enabled,scope,current,input) {
  const {id,revision} = current;
  const {relationships,sources,content} = input;
  const none = {changed:false,apply(){}};
  if (relationships!==undefined && (!Array.isArray(relationships) || relationships.length>40)) invalid('Expected up to 40 relationship supports');
  if (!enabled || scope.kind!=='project') {
    if (relationships?.length) invalid('Project graph required');
    return none;
  }
  const previous = db.prepare(`SELECT l.edge,f.fact,e.kind AS type,e.uri,e.digest,e.excerpt
    FROM memory_links l JOIN memory_edges f ON f.id=l.edge JOIN memory_evidence e ON e.id=l.evidence
    WHERE l.knowledge=? AND l.revision=? AND f.project=? AND e.owner=? AND f.closed IS NULL`)
    .all(id,revision,scope.projectId,scope.projectId);
  if (relationships===undefined) {
    if (!previous.length) return none;
    if (current.content!==content || current.applicability!==(input.applicability??null)) invalid('Specify relationships when changing linked knowledge');
  }
  const requested = relationships ?? previous.map(row=>({edgeId:row.edge,sourceIndex:sources.findIndex(s=>identity(s)===identity(row))}));
  const links = requested.map(link=>{
    if (!link || !Number.isInteger(link.sourceIndex) || !sources[link.sourceIndex] ||
        Object.keys(link).some(k=>!['edgeId','sourceIndex','relationship'].includes(k))) invalid('Invalid relationship support');
    const source = sources[link.sourceIndex];
    if (link.edgeId!==undefined) {
      const old = previous.find(row=>row.edge===link.edgeId);
      if (!old || link.relationship!==undefined || !source.excerpt?.includes(old.fact)) invalid('Unsupported relationship');
      return {edge:link.edgeId,source};
    }
    const f = link.relationship;
    if (!f || f.replace!=null || !source.excerpt || f.time==='uncertain') invalid('Expected an evidenced relationship without replacement');
    const proposal = {write:true};
    const state = graph.prepare({projectId:scope.projectId},{scope:'project',quote:source.excerpt,candidate:{content},facts:[f]},proposal,'ready');
    if (state!=='ready') invalid('Relationship requires a separate approved replacement');
    const fact = proposal.graph[0];
    // Reusing the same tuple and evidence is a no-op even with a full declaration.
    const existing = db.prepare(`SELECT f.id FROM memory_edges f JOIN memory_entities s ON s.id=f.source
      JOIN memory_entities t ON t.id=f.target WHERE f.project=? AND f.closed IS NULL AND s.name=? AND t.name=?
      AND s.type IS ? AND t.type IS ? AND f.predicate=? AND f.custom IS ? AND f.qualifiers=? AND f.fact=? AND f.start IS ? AND f.end IS ?`)
      .get(scope.projectId,fact.source,fact.target,fact.sourceType,fact.targetType,fact.predicate,fact.custom,fact.qualifiers,fact.fact,fact.start,fact.end);
    return {edge:existing?.id,fact,source};
  });
  const old = new Set(previous.map(r=>`${r.edge}:${identity(r)}`));
  const desired = new Set(links.map(r=>`${r.edge}:${identity(r.source)}`));
  const changed = old.size!==desired.size || [...desired].some(key=>!old.has(key));
  return {changed,apply(){
    // The legacy trigger may inherit literal facts. Replace only the new revision's links.
    db.prepare('DELETE FROM memory_links WHERE knowledge=? AND revision=?').run(id,revision+1);
    for (const {edge,fact,source} of links) {
      const edgeId = edge ?? graph.put(db,scope.projectId,fact);
      const evidence = db.prepare(`SELECT e.id FROM memory_evidence e JOIN memory_support s ON s.evidence=e.id
        WHERE s.knowledge=? AND s.revision=? AND e.owner=? AND e.kind=? AND e.uri=? AND e.digest=? AND e.excerpt=?`)
        .get(id,revision+1,scope.projectId,source.type,source.uri,source.digest || '',source.excerpt || '');
      if (!evidence) invalid('Missing current evidence');
      db.prepare('INSERT OR IGNORE INTO memory_links(edge,knowledge,revision,evidence) VALUES(?,?,?,?)').run(edgeId,id,revision+1,evidence.id);
    }
  }};
}
// Generated corrections may retain supported facts, never silently remove them.
// If a relationship would change, require an explicit desired support set.
function retained(scope,before,input) {
  if (scope.kind!=='project') return [];
  const store = require('./store').openStore({readOnly:true});
  try {
    if (!store.graph) return [];
    const rows=store.native.prepare(`SELECT l.edge,f.fact,e.kind AS type,e.uri,e.digest,e.excerpt
      FROM memory_links l JOIN memory_edges f ON f.id=l.edge JOIN memory_evidence e ON e.id=l.evidence
      WHERE l.knowledge=? AND l.revision=? AND f.project=? AND e.owner=? AND f.closed IS NULL ORDER BY l.edge,l.evidence`)
      .all(before.id,before.revision,scope.projectId,scope.projectId);
    const result=[];
    for (const row of rows) {
      const sourceIndex=input.sources.findIndex(s=>identity(s)===identity(row));
      if (sourceIndex<0 || !input.content.includes(row.fact)) return null;
      result.push({edgeId:row.edge,sourceIndex});
    }
    return result;
  } finally { store.close(); }
}
module.exports = {plan,retained};
