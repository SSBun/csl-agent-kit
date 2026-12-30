import { DatabaseSync } from "node:sqlite";
// An OS-backed transaction owned by the process, separate from the journal.
export function acquireSession(path) {
  const db = new DatabaseSync(path);
  try {
    db.exec(
      "PRAGMA busy_timeout=0; BEGIN EXCLUSIVE; CREATE TABLE IF NOT EXISTS owner (id INTEGER)",
    );
  } catch (e) {
    db.close();
    throw e;
  }
  let open = true;
  return () => {
    if (open) {
      open = false;
      db.close();
    }
  };
}
