-- Fresh project stores only. Core owns the original Knowledge time fields and snapshots.
CREATE TABLE entities(
 id INTEGER PRIMARY KEY AUTOINCREMENT, project TEXT NOT NULL REFERENCES projects(id),
 namespace TEXT NOT NULL, name TEXT NOT NULL COLLATE NOCASE,
 UNIQUE(project,namespace,name), UNIQUE(project,id));
-- A technology can be a fact endpoint. Other taxonomy dimensions have independent identities.
CREATE VIEW fact_nodes AS SELECT id,project,name FROM entities WHERE namespace='object';
CREATE TRIGGER resolve_endpoint INSTEAD OF INSERT ON fact_nodes BEGIN
 INSERT OR IGNORE INTO entities(project,namespace,name) VALUES(new.project,'object',new.name);
END;
CREATE TABLE edges(source TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
 target INTEGER NOT NULL REFERENCES entities(id),relation TEXT NOT NULL,PRIMARY KEY(source,target,relation));
CREATE VIEW entity_nodes AS SELECT id,name FROM entities;
CREATE TRIGGER index_tags AFTER INSERT ON memory_attributes BEGIN
 DELETE FROM edges WHERE source=new.memory_id;
 INSERT INTO entities(project,namespace,name)
 SELECT DISTINCT m.project_id, iif(d.key='technologies','object',d.key),v.value FROM memories m,
 json_each(new.metadata,'$.appliesTo') d,json_each(d.value) v WHERE m.id=new.memory_id AND m.scope='project'
 ON CONFLICT DO NOTHING;
 INSERT INTO edges SELECT m.id,n.id,d.key FROM memories m,json_each(new.metadata,'$.appliesTo') d,json_each(d.value) v
 JOIN entities n ON n.project=m.project_id AND n.namespace=iif(d.key='technologies','object',d.key) AND n.name=v.value
 WHERE m.id=new.memory_id;
END;
CREATE TRIGGER remove_tags AFTER DELETE ON memory_attributes BEGIN DELETE FROM edges WHERE source=old.memory_id; END;
CREATE TRIGGER scope_tags BEFORE INSERT ON edges BEGIN
 SELECT RAISE(ABORT,'Foreign tag') WHERE NOT EXISTS(SELECT 1 FROM memories m JOIN entities n ON n.project=m.project_id WHERE m.id=new.source AND n.id=new.target);
END;
CREATE TABLE evidence(id INTEGER PRIMARY KEY AUTOINCREMENT, project TEXT NOT NULL REFERENCES projects(id),
 kind TEXT NOT NULL,uri TEXT NOT NULL,digest TEXT NOT NULL,excerpt TEXT NOT NULL,
 UNIQUE(project,kind,uri,digest,excerpt));
CREATE TABLE knowledge_evidence(knowledge TEXT,revision INTEGER,evidence_id INTEGER NOT NULL REFERENCES evidence(id),
 PRIMARY KEY(knowledge,revision,evidence_id),FOREIGN KEY(knowledge,revision) REFERENCES memory_revisions ON DELETE CASCADE) WITHOUT ROWID;
CREATE TRIGGER capture_sources AFTER INSERT ON memory_revisions WHEN json_extract(new.snapshot,'$.scope.kind')='project' BEGIN
 INSERT INTO evidence(project,kind,uri,digest,excerpt)
 SELECT json_extract(new.snapshot,'$.scope.projectId'),s.value->>'type',s.value->>'uri',coalesce(s.value->>'digest',''),coalesce(s.value->>'excerpt','')
 FROM json_each(new.snapshot,'$.sources') s WHERE true ON CONFLICT DO NOTHING;
 INSERT INTO knowledge_evidence SELECT DISTINCT new.memory_id,new.revision,e.id FROM json_each(new.snapshot,'$.sources') s
 JOIN evidence e ON e.project=json_extract(new.snapshot,'$.scope.projectId') AND e.kind=s.value->>'type' AND e.uri=s.value->>'uri'
 AND e.digest=coalesce(s.value->>'digest','') AND e.excerpt=coalesce(s.value->>'excerpt','');
END;
CREATE TABLE fact_edges(
 id INTEGER PRIMARY KEY AUTOINCREMENT,project TEXT NOT NULL,source INTEGER NOT NULL,target INTEGER NOT NULL CHECK(source<>target),
 relation TEXT NOT NULL,purpose TEXT NOT NULL,fact TEXT NOT NULL,knowledge TEXT NOT NULL,revision INTEGER NOT NULL,evidence TEXT NOT NULL,
 valid_from INTEGER,valid_until INTEGER,recorded_at INTEGER NOT NULL,superseded_at INTEGER,
 predecessor INTEGER REFERENCES fact_edges(id) ON DELETE SET NULL,
 FOREIGN KEY(project,source) REFERENCES entities(project,id),FOREIGN KEY(project,target) REFERENCES entities(project,id),
 FOREIGN KEY(knowledge,revision) REFERENCES memory_revisions ON DELETE CASCADE,
 CHECK(valid_from IS NULL OR valid_until IS NULL OR valid_from<valid_until), CHECK(superseded_at IS NULL OR recorded_at<superseded_at));
CREATE INDEX fact_lookup ON fact_edges(project,source,relation,purpose,recorded_at);
CREATE INDEX incoming ON fact_edges(project,target);
CREATE TABLE fact_requests(project TEXT NOT NULL,token TEXT NOT NULL,digest TEXT NOT NULL,edge INTEGER REFERENCES fact_edges ON DELETE SET NULL,PRIMARY KEY(project,token));
CREATE TABLE fact_clock(project TEXT PRIMARY KEY,tick INTEGER NOT NULL);
CREATE VIRTUAL TABLE fact_fts USING fts5(fact,content='fact_edges',content_rowid='id');
CREATE TABLE relationship_evidence(edge INTEGER REFERENCES fact_edges ON DELETE CASCADE,knowledge TEXT,revision INTEGER,evidence_id INTEGER,
 PRIMARY KEY(edge,knowledge,revision,evidence_id),FOREIGN KEY(knowledge,revision,evidence_id) REFERENCES knowledge_evidence ON DELETE CASCADE) WITHOUT ROWID;
CREATE VIEW knowledge_relationships AS SELECT DISTINCT knowledge,revision,edge FROM relationship_evidence;
CREATE INDEX by_revision ON relationship_evidence(knowledge,revision,edge);
CREATE TRIGGER bind_source BEFORE INSERT ON relationship_evidence BEGIN
 SELECT RAISE(ABORT,'Invalid evidence link') WHERE NOT EXISTS(SELECT 1 FROM fact_edges f JOIN evidence e ON e.project=f.project
 JOIN memories m ON m.project_id=e.project JOIN memory_revisions r ON r.memory_id=m.id AND r.revision=new.revision
 WHERE f.id=new.edge AND m.id=new.knowledge AND e.id=new.evidence_id AND instr(json_extract(r.snapshot,'$.content'),f.fact)>0
 AND (e.excerpt='' OR instr(e.excerpt,f.fact)>0));
END;
CREATE TRIGGER add_fact AFTER INSERT ON fact_edges BEGIN
 -- Inherit additional references only for unchanged slices of a prior fact.
 INSERT INTO relationship_evidence SELECT new.id,r.knowledge,r.revision,r.evidence_id FROM relationship_evidence r JOIN fact_edges f ON f.id=r.edge
 WHERE f.id=new.predecessor AND new.knowledge=f.knowledge AND new.revision=f.revision AND f.fact=new.fact AND f.target=new.target AND r.knowledge<>new.knowledge;
 INSERT INTO fact_fts(rowid,fact) VALUES(new.id,new.fact);
 INSERT INTO relationship_evidence SELECT new.id,k.knowledge,k.revision,k.evidence_id FROM knowledge_evidence k JOIN evidence e ON e.id=k.evidence_id
 WHERE k.knowledge=new.knowledge AND k.revision=new.revision AND e.uri=new.evidence AND (e.excerpt='' OR instr(e.excerpt,new.fact)>0);
 SELECT RAISE(ABORT,'Missing or ambiguous source') WHERE changes()<>1;
END;
CREATE TRIGGER cleanup_tags AFTER DELETE ON edges BEGIN
 DELETE FROM entities WHERE id=old.target AND NOT EXISTS(SELECT 1 FROM edges WHERE target=old.target) AND NOT EXISTS(SELECT 1 FROM fact_edges WHERE source=old.target OR target=old.target);
END;
CREATE TRIGGER remove_fact AFTER DELETE ON fact_edges BEGIN
 DELETE FROM entities WHERE id IN(old.source,old.target) AND NOT EXISTS(SELECT 1 FROM edges WHERE target=entities.id) AND NOT EXISTS(SELECT 1 FROM fact_edges WHERE source=entities.id OR target=entities.id);
 INSERT INTO fact_fts(fact_fts,rowid,fact) VALUES('delete',old.id,old.fact);
END;
CREATE TRIGGER remove_source AFTER DELETE ON knowledge_evidence BEGIN
 DELETE FROM evidence WHERE id=old.evidence_id AND NOT EXISTS(SELECT 1 FROM knowledge_evidence WHERE evidence_id=old.evidence_id);
END;
CREATE TABLE fact_vectors(edge INTEGER PRIMARY KEY REFERENCES fact_edges ON DELETE CASCADE,model TEXT NOT NULL,embedding BLOB NOT NULL);
