-- One pending revision per knowledge identity. A purge must outlive the record.
BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS memory_index_outbox(
  sequence INTEGER PRIMARY KEY AUTOINCREMENT,
  scope_key TEXT NOT NULL, memory_id TEXT NOT NULL, revision INTEGER NOT NULL,
  operation TEXT NOT NULL CHECK(operation IN ('refresh','remove')),
  UNIQUE(scope_key,memory_id)
);
CREATE TRIGGER IF NOT EXISTS memory_index_insert AFTER INSERT ON memories BEGIN
  INSERT INTO memory_index_outbox(scope_key,memory_id,revision,operation)
  VALUES(coalesce(new.project_id,'user'),new.id,new.revision,CASE WHEN new.status='active' THEN 'refresh' ELSE 'remove' END);
END;
CREATE TRIGGER IF NOT EXISTS memory_index_change AFTER UPDATE OF revision ON memories BEGIN
  DELETE FROM memory_index_outbox WHERE scope_key=coalesce(new.project_id,'user') AND memory_id=new.id;
  INSERT INTO memory_index_outbox(scope_key,memory_id,revision,operation)
  VALUES(coalesce(new.project_id,'user'),new.id,new.revision,CASE WHEN new.status='active' THEN 'refresh' ELSE 'remove' END);
END;
CREATE TRIGGER IF NOT EXISTS memory_index_delete AFTER DELETE ON memories BEGIN
  DELETE FROM memory_index_outbox WHERE scope_key=coalesce(old.project_id,'user') AND memory_id=old.id;
  INSERT INTO memory_index_outbox(scope_key,memory_id,revision,operation)
  VALUES(coalesce(old.project_id,'user'),old.id,old.revision,'remove');
END;
COMMIT;
