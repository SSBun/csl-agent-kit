-- Additive schema, installed in a dedicated transaction before the first native write.
CREATE TABLE IF NOT EXISTS memory_graph_schema(version INTEGER PRIMARY KEY CHECK(version=1));
INSERT OR IGNORE INTO memory_graph_schema VALUES(1);
CREATE TABLE IF NOT EXISTS memory_entities(
 id INTEGER PRIMARY KEY AUTOINCREMENT, project TEXT NOT NULL REFERENCES projects(id),
 name TEXT NOT NULL, type TEXT, UNIQUE(project,id));
CREATE TABLE IF NOT EXISTS memory_names(
 project TEXT NOT NULL, name TEXT NOT NULL COLLATE NOCASE, entity INTEGER NOT NULL,
 PRIMARY KEY(project,name,entity), FOREIGN KEY(project,entity) REFERENCES memory_entities(project,id) ON DELETE CASCADE);
CREATE VIEW IF NOT EXISTS memory_applicability_entities AS
 SELECT m.id knowledge,m.revision,d.key dimension,v.value label,min(n.entity) entity
 FROM memory_attributes a JOIN memories m ON m.id=a.memory_id
 JOIN json_each(a.metadata,'$.appliesTo') d JOIN json_each(d.value) v
 JOIN memory_names n ON n.project=m.project_id AND n.name=v.value
 WHERE m.status='active' AND d.key IN ('technologies','modules','topics')
 GROUP BY m.id,m.revision,d.key,v.value HAVING count(DISTINCT n.entity)=1;
CREATE TABLE IF NOT EXISTS memory_evidence(
 id INTEGER PRIMARY KEY AUTOINCREMENT, owner TEXT NOT NULL, kind TEXT NOT NULL, uri TEXT NOT NULL,
 digest TEXT NOT NULL, excerpt TEXT NOT NULL, UNIQUE(owner,kind,uri,digest,excerpt));
CREATE TABLE IF NOT EXISTS memory_support(
 knowledge TEXT NOT NULL, revision INTEGER NOT NULL, evidence INTEGER NOT NULL REFERENCES memory_evidence(id),
 PRIMARY KEY(knowledge,revision,evidence), FOREIGN KEY(knowledge,revision) REFERENCES memory_revisions ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS memory_entity_labels(
 id INTEGER PRIMARY KEY AUTOINCREMENT,project TEXT NOT NULL,entity INTEGER NOT NULL,name TEXT NOT NULL COLLATE NOCASE,
 action TEXT NOT NULL CHECK(action IN ('alias','rename')),knowledge TEXT NOT NULL,revision INTEGER NOT NULL,evidence INTEGER NOT NULL,
 UNIQUE(project,entity,name,action,knowledge,revision,evidence),
 FOREIGN KEY(project,entity) REFERENCES memory_entities(project,id) ON DELETE CASCADE,
 FOREIGN KEY(knowledge,revision,evidence) REFERENCES memory_support ON DELETE CASCADE);
CREATE VIEW IF NOT EXISTS memory_live_labels AS
 SELECT b.* FROM memory_entity_labels b JOIN memories m ON m.id=b.knowledge AND m.revision=b.revision AND m.project_id=b.project AND m.status='active'
 LEFT JOIN memory_attributes a ON a.memory_id=m.id
 WHERE NOT EXISTS(SELECT 1 FROM memory_feedback f WHERE f.memory_id=m.id AND f.revision=m.revision AND f.kind IN ('outdated','incorrect'))
 AND json_extract(a.metadata,'$.appliesTo.harnesses') IS NULL AND json_extract(a.metadata,'$.validFrom') IS NULL AND json_extract(a.metadata,'$.validUntil') IS NULL;
CREATE TABLE IF NOT EXISTS memory_edges(
 id INTEGER PRIMARY KEY AUTOINCREMENT, project TEXT NOT NULL, identity TEXT NOT NULL,
 source INTEGER NOT NULL,target INTEGER NOT NULL,predicate TEXT NOT NULL,custom TEXT,qualifiers TEXT NOT NULL CHECK(json_valid(qualifiers)),fact TEXT NOT NULL,
 start INTEGER, end INTEGER, recorded INTEGER NOT NULL, closed INTEGER, first_seen INTEGER NOT NULL, predecessor INTEGER,
 CHECK(start IS NULL OR end IS NULL OR start<end),CHECK(closed IS NULL OR recorded<closed),
 FOREIGN KEY(project,source) REFERENCES memory_entities(project,id), FOREIGN KEY(project,target) REFERENCES memory_entities(project,id));
CREATE INDEX IF NOT EXISTS memory_forward ON memory_edges(project,source,predicate);
CREATE INDEX IF NOT EXISTS memory_reverse ON memory_edges(project,target);
CREATE INDEX IF NOT EXISTS memory_action ON memory_edges(project,custom) WHERE custom IS NOT NULL;
CREATE TABLE IF NOT EXISTS memory_links(
 edge INTEGER NOT NULL REFERENCES memory_edges ON DELETE CASCADE,knowledge TEXT NOT NULL, revision INTEGER NOT NULL,evidence INTEGER NOT NULL,
 observed INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(edge,knowledge,revision,evidence),FOREIGN KEY(knowledge,revision,evidence) REFERENCES memory_support ON DELETE CASCADE);
CREATE TRIGGER IF NOT EXISTS memory_link_observed AFTER INSERT ON memory_links WHEN new.observed=0 BEGIN
 UPDATE memory_links SET observed=max((SELECT recorded FROM memory_edges WHERE id=new.edge),
   CASE WHEN EXISTS(SELECT 1 FROM memory_links WHERE edge=new.edge AND rowid<>new.rowid) THEN CAST(unixepoch('subsec')*1000 AS INTEGER) ELSE 0 END,
   coalesce((SELECT max(observed)+1 FROM memory_links WHERE edge=new.edge AND revision<new.revision AND knowledge=new.knowledge),0)) WHERE rowid=new.rowid;
END;
CREATE INDEX IF NOT EXISTS memory_support_evidence ON memory_support(evidence);
CREATE INDEX IF NOT EXISTS memory_version_identity ON memory_edges(identity,recorded);
CREATE INDEX IF NOT EXISTS memory_link_source ON memory_links(knowledge,revision);
CREATE TABLE IF NOT EXISTS memory_graph_receipts(request TEXT PRIMARY KEY,knowledge TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,edges TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS memory_fact_vectors(edge INTEGER PRIMARY KEY REFERENCES memory_edges ON DELETE CASCADE,model TEXT NOT NULL,embedding BLOB NOT NULL);
CREATE VIEW IF NOT EXISTS memory_fact_documents AS
 SELECT id,fact||' '||(
  WITH RECURSIVE pairs(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM pairs WHERE i+1<length(fact))
  SELECT coalesce(group_concat(substr(fact,i,2),' '),'') FROM pairs
  WHERE substr(fact,i,2) GLOB '[㐀-鿿][㐀-鿿]'
 ) AS document FROM memory_edges;
CREATE VIRTUAL TABLE IF NOT EXISTS memory_fact_fts USING fts5(fact);
CREATE TRIGGER IF NOT EXISTS memory_fact_added AFTER INSERT ON memory_edges BEGIN
 INSERT INTO memory_fact_fts(rowid,fact) SELECT id,document FROM memory_fact_documents WHERE id=new.id;
END;
CREATE TRIGGER IF NOT EXISTS memory_fact_removed AFTER DELETE ON memory_edges BEGIN
 DELETE FROM memory_fact_fts WHERE rowid=old.id;
 DELETE FROM memory_entities WHERE id IN(old.source,old.target) AND NOT EXISTS(SELECT 1 FROM memory_edges WHERE source=memory_entities.id OR target=memory_entities.id);
END;
CREATE TRIGGER IF NOT EXISTS memory_link_removed AFTER DELETE ON memory_links BEGIN
 DELETE FROM memory_edges WHERE id=old.edge AND NOT EXISTS(SELECT 1 FROM memory_links WHERE edge=old.edge);
END;
CREATE TRIGGER IF NOT EXISTS memory_support_removed AFTER DELETE ON memory_support BEGIN
 DELETE FROM memory_evidence WHERE id=old.evidence AND NOT EXISTS(SELECT 1 FROM memory_support WHERE evidence=old.evidence);
END;
CREATE TRIGGER IF NOT EXISTS memory_bind_sources AFTER INSERT ON memory_revisions BEGIN
 INSERT OR IGNORE INTO memory_evidence(owner,kind,uri,digest,excerpt)
 SELECT coalesce(m.project_id,'user'),s.value->>'type',s.value->>'uri',coalesce(s.value->>'digest',''),coalesce(s.value->>'excerpt','') FROM memories m,json_each(m.sources) s WHERE m.id=new.memory_id;
 INSERT INTO memory_support SELECT DISTINCT m.id,new.revision,e.id FROM memories m,json_each(m.sources) s JOIN memory_evidence e
 ON e.owner=coalesce(m.project_id,'user') AND e.kind=s.value->>'type' AND e.uri=s.value->>'uri' AND e.digest=coalesce(s.value->>'digest','') AND e.excerpt=coalesce(s.value->>'excerpt','') WHERE m.id=new.memory_id;
 -- Only rebind unchanged, still supported verbatim facts. Historical links stay intact.
 INSERT OR IGNORE INTO memory_links(edge,knowledge,revision,evidence) SELECT l.edge,l.knowledge,new.revision,l.evidence FROM memory_links l JOIN memory_edges f ON f.id=l.edge
 JOIN memories m ON m.id=l.knowledge JOIN memory_support s ON s.knowledge=m.id AND s.revision=new.revision AND s.evidence=l.evidence
 WHERE l.knowledge=new.memory_id AND l.revision=new.revision-1 AND m.status='active' AND instr(m.content,f.fact)>0;
END;
