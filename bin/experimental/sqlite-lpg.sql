-- Fresh empty v2 database only. memories is the typed Knowledge node table.
ALTER TABLE memories ADD COLUMN properties TEXT CHECK(properties IS NULL OR json_valid(properties));
CREATE INDEX knowledge_identity ON memories(json_extract(properties,'$.subject'),json_extract(properties,'$.key'));
DROP TABLE memory_attributes;
CREATE TABLE entity_nodes(
  id INTEGER PRIMARY KEY,
  owner TEXT NOT NULL,
  label TEXT NOT NULL CHECK(label IN ('modules','topics','scenarios','technologies','harnesses')),
  name TEXT NOT NULL,
  UNIQUE(owner,label,name)
);
CREATE TABLE edges(
  source TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
  target INTEGER NOT NULL REFERENCES entity_nodes(id),
  relation TEXT NOT NULL,
  dimension_position INTEGER NOT NULL,
  position INTEGER NOT NULL,
  source_revision INTEGER NOT NULL,
  PRIMARY KEY(source,relation,position), UNIQUE(source,target)
);
CREATE INDEX edges_in ON edges(target,source);
CREATE TRIGGER edge_guard BEFORE INSERT ON edges BEGIN
  SELECT RAISE(ABORT,'Invalid edge') WHERE NOT EXISTS(
    SELECT 1 FROM memories m JOIN entity_nodes e ON e.id=new.target
    WHERE m.id=new.source AND e.owner=coalesce('project:'||m.project_id,'user')
      AND e.label=new.relation AND m.revision=new.source_revision);
END;
CREATE TRIGGER edge_cleanup AFTER DELETE ON edges BEGIN
  DELETE FROM entity_nodes WHERE id=old.target AND NOT EXISTS(SELECT 1 FROM edges WHERE target=old.target);
END;
CREATE TRIGGER edge_revision AFTER UPDATE OF revision ON memories BEGIN
  UPDATE edges SET source_revision=new.revision WHERE source=new.id;
END;
-- Keep the original key position so the core's canonical JSON equality still works.
CREATE VIEW memory_attributes AS
 SELECT m.id AS memory_id,
 CASE WHEN json_type(m.properties,'$.appliesTo') IS NULL THEN m.properties ELSE
 json_set(m.properties,'$.appliesTo',json((
   SELECT json_group_object(relation,json(names)) FROM (
     SELECT relation,json_group_array(name ORDER BY position) names
     FROM edges e JOIN entity_nodes n ON n.id=e.target
     WHERE e.source=m.id GROUP BY relation ORDER BY min(dimension_position)
   )
 ))) END AS metadata
 FROM memories m WHERE m.properties IS NOT NULL;
CREATE TRIGGER write_properties INSTEAD OF INSERT ON memory_attributes BEGIN
  SELECT RAISE(ABORT,'Missing knowledge') WHERE NOT EXISTS(SELECT 1 FROM memories WHERE id=new.memory_id);
  DELETE FROM edges WHERE source=new.memory_id;
  UPDATE memories SET properties=CASE WHEN json_type(new.metadata,'$.appliesTo') IS NULL THEN new.metadata
    ELSE json_set(new.metadata,'$.appliesTo',json('{}')) END WHERE id=new.memory_id;
  -- NOT EXISTS avoids outer INSERT OR REPLACE replacing a shared entity.
  INSERT INTO entity_nodes(owner,label,name)
    SELECT DISTINCT coalesce('project:'||m.project_id,'user'),d.key,v.value FROM memories m,
       json_each(new.metadata,'$.appliesTo') d,json_each(d.value) v
    WHERE m.id=new.memory_id AND NOT EXISTS(SELECT 1 FROM entity_nodes n WHERE
      n.owner=coalesce('project:'||m.project_id,'user') AND n.label=d.key AND n.name=v.value);
  INSERT INTO edges(source,target,relation,dimension_position,position,source_revision)
    SELECT m.id,n.id,d.key,d.id,v.key,m.revision FROM memories m,
      json_each(new.metadata,'$.appliesTo') d,json_each(d.value) v
      JOIN entity_nodes n ON n.owner=coalesce('project:'||m.project_id,'user') AND n.label=d.key AND n.name=v.value
    WHERE m.id=new.memory_id;
END;
