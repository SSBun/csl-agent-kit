PRAGMA foreign_keys = ON;
BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS memory_schema (version INTEGER NOT NULL);
INSERT INTO memory_schema SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM memory_schema);
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS project_locations (
  path TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id)
);
CREATE TABLE IF NOT EXISTS memories (
  rowid INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  scope TEXT NOT NULL CHECK(scope IN ('user', 'project')),
  project_id TEXT REFERENCES projects(id),
  content TEXT NOT NULL,
  search_text TEXT NOT NULL,
  applicability TEXT,
  basis TEXT NOT NULL CHECK(basis IN ('user-stated', 'observed', 'inferred')),
  sources TEXT NOT NULL CHECK(json_valid(sources)),
  status TEXT NOT NULL CHECK(status IN ('candidate', 'active', 'superseded', 'retracted')),
  revision INTEGER NOT NULL CHECK(revision > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK((scope = 'user' AND project_id IS NULL) OR (scope = 'project' AND project_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS memories_scope ON memories(scope, project_id, status);
CREATE TABLE IF NOT EXISTS memory_revisions (
  memory_id TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  snapshot TEXT NOT NULL,
  PRIMARY KEY(memory_id, revision)
);
CREATE TABLE IF NOT EXISTS memory_feedback (
  id TEXT PRIMARY KEY,
  memory_id TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('useful', 'outdated', 'incorrect')),
  comment TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS memory_requests (
  scope_key TEXT NOT NULL,
  key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  memory_id TEXT,
  response TEXT NOT NULL,
  PRIMARY KEY(scope_key, key)
);
CREATE VIRTUAL TABLE IF NOT EXISTS memory_fts USING fts5(
  search_text, content='memories', content_rowid='rowid', tokenize='unicode61'
);
CREATE TRIGGER IF NOT EXISTS memories_insert AFTER INSERT ON memories BEGIN
  INSERT INTO memory_fts(rowid, search_text) VALUES(new.rowid, new.search_text);
END;
CREATE TRIGGER IF NOT EXISTS memories_delete AFTER DELETE ON memories BEGIN
  INSERT INTO memory_fts(memory_fts, rowid, search_text) VALUES('delete', old.rowid, old.search_text);
END;
CREATE TRIGGER IF NOT EXISTS memories_update AFTER UPDATE OF search_text ON memories BEGIN
  INSERT INTO memory_fts(memory_fts, rowid, search_text) VALUES('delete', old.rowid, old.search_text);
  INSERT INTO memory_fts(rowid, search_text) VALUES(new.rowid, new.search_text);
END;
CREATE TABLE IF NOT EXISTS memory_attributes (
  memory_id TEXT PRIMARY KEY REFERENCES memories(id) ON DELETE CASCADE,
  metadata TEXT NOT NULL CHECK(json_valid(metadata))
);
CREATE INDEX IF NOT EXISTS attributes_identity ON memory_attributes(json_extract(metadata,'$.subject'),json_extract(metadata,'$.key'));
CREATE INDEX IF NOT EXISTS feedback_version ON memory_feedback(memory_id,revision);
CREATE INDEX IF NOT EXISTS requests_memory ON memory_requests(memory_id);
UPDATE memory_schema SET version=2 WHERE version=1;
COMMIT;
