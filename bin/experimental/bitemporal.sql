-- Only installed in a fresh experimental B1 store. Endpoints are scoped identities.
CREATE TABLE fact_nodes(
 id INTEGER PRIMARY KEY, project TEXT NOT NULL REFERENCES projects(id),
 name TEXT NOT NULL, UNIQUE(project,name), UNIQUE(project,id)
);
CREATE TABLE fact_edges(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 project TEXT NOT NULL, source INTEGER NOT NULL, target INTEGER NOT NULL,
 relation TEXT NOT NULL, purpose TEXT NOT NULL, fact TEXT NOT NULL,
 knowledge TEXT NOT NULL, revision INTEGER NOT NULL, evidence TEXT NOT NULL,
 valid_from INTEGER, valid_until INTEGER, recorded_at INTEGER NOT NULL, superseded_at INTEGER,
 predecessor INTEGER REFERENCES fact_edges(id) ON DELETE SET NULL,
 FOREIGN KEY(project,source) REFERENCES fact_nodes(project,id),
 FOREIGN KEY(project,target) REFERENCES fact_nodes(project,id),
 FOREIGN KEY(knowledge,revision) REFERENCES memory_revisions(memory_id,revision) ON DELETE CASCADE,
 CHECK(valid_from IS NULL OR valid_until IS NULL OR valid_from<valid_until),
 CHECK(superseded_at IS NULL OR recorded_at<superseded_at)
);
CREATE INDEX fact_lookup ON fact_edges(project,source,relation,purpose,recorded_at);
CREATE INDEX fact_incoming ON fact_edges(project,target);
CREATE INDEX fact_provenance ON fact_edges(knowledge,revision);
CREATE TABLE fact_requests(project TEXT NOT NULL, token TEXT NOT NULL, digest TEXT NOT NULL,
 edge INTEGER REFERENCES fact_edges(id) ON DELETE SET NULL, PRIMARY KEY(project,token));
CREATE TABLE fact_clock(project TEXT PRIMARY KEY, tick INTEGER NOT NULL);
CREATE VIRTUAL TABLE fact_fts USING fts5(fact,content='fact_edges',content_rowid='id');
CREATE TRIGGER fact_insert AFTER INSERT ON fact_edges BEGIN
 INSERT INTO fact_fts(rowid,fact) VALUES(new.id,new.fact);
END;
CREATE TRIGGER fact_delete AFTER DELETE ON fact_edges BEGIN
 INSERT INTO fact_fts(fact_fts,rowid,fact) VALUES('delete',old.id,old.fact);
 DELETE FROM fact_nodes WHERE id IN (old.source,old.target) AND NOT EXISTS
 (SELECT 1 FROM fact_edges WHERE source=fact_nodes.id OR target=fact_nodes.id);
END;
