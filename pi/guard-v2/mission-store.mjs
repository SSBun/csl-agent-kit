import { DatabaseSync } from "node:sqlite";

export class MissionStore {
  #db;
  constructor(path, parent) {
    if (typeof parent !== "string" || !parent.trim())
      throw Error("Parent required");
    this.parent = parent;
    this.#db = new DatabaseSync(path);
    this.#db.exec(`PRAGMA busy_timeout=3000; PRAGMA synchronous=FULL;
      CREATE TABLE IF NOT EXISTS events(parent TEXT NOT NULL,revision INTEGER NOT NULL,event TEXT NOT NULL,record TEXT NOT NULL,PRIMARY KEY(parent,revision));`);
  }
  current() {
    const row = this.#db
      .prepare(
        "SELECT record FROM events WHERE parent=? ORDER BY revision DESC LIMIT 1",
      )
      .get(this.parent);
    return row && JSON.parse(row.record);
  }
  history(before = Number.MAX_SAFE_INTEGER) {
    return this.#db
      .prepare(
        "SELECT revision,event,record FROM events WHERE parent=? AND revision<? ORDER BY revision DESC LIMIT 100",
      )
      .all(this.parent, before)
      .map((r) => ({ ...r, record: JSON.parse(r.record) }));
  }
  append(expected, event, record) {
    if (record.parent !== this.parent) throw Error("Wrong parent");
    const revision = expected + 1;
    const body = JSON.stringify({ ...record, revision });
    const result = this.#db
      .prepare(
        `INSERT INTO events SELECT ?,?,?,? WHERE (SELECT coalesce(max(revision),0) FROM events WHERE parent=?)=?`,
      )
      .run(this.parent, revision, event, body, this.parent, expected);
    if (!result.changes) throw Error("Stale revision");
    return JSON.parse(body);
  }
  close() {
    this.#db.close();
  }
}
