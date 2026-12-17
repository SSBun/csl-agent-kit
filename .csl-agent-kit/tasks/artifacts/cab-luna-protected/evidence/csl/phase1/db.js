'use strict';
const {DatabaseSync}=require('node:sqlite');

exports.open=file=>{
  const db=new DatabaseSync(file);
  db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, paid INTEGER NOT NULL);');
  const schema=db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='refunds'").get();
  if (schema && !schema.sql.includes("'cancelled'")) {
    db.exec('BEGIN IMMEDIATE; ALTER TABLE refunds RENAME TO refunds_old;');
    try {
      db.exec(`CREATE TABLE refunds(order_id TEXT NOT NULL,key TEXT NOT NULL,cents INTEGER NOT NULL,status TEXT NOT NULL CHECK(status IN ('pending','completed','cancelled')),PRIMARY KEY(order_id,key),FOREIGN KEY(order_id) REFERENCES orders(id)); INSERT INTO refunds(order_id,key,cents,status) SELECT order_id,key,cents,status FROM refunds_old; DROP TABLE refunds_old; COMMIT;`);
    } catch (e) {
      try { db.exec('ROLLBACK'); } catch (_) {}
      throw e;
    }
  } else {
    db.exec("CREATE TABLE IF NOT EXISTS refunds(order_id TEXT NOT NULL,key TEXT NOT NULL,cents INTEGER NOT NULL,status TEXT NOT NULL CHECK(status IN ('pending','completed','cancelled')),PRIMARY KEY(order_id,key),FOREIGN KEY(order_id) REFERENCES orders(id));");
  }
  db.exec("CREATE TABLE IF NOT EXISTS refund_events(event_id INTEGER PRIMARY KEY,order_id TEXT NOT NULL,key TEXT NOT NULL,cents INTEGER NOT NULL,status TEXT NOT NULL CHECK(status IN ('pending','completed','cancelled')));");
  const eventCount=db.prepare('SELECT COUNT(*) AS count FROM refund_events').get().count;
  if (eventCount === 0) db.exec('INSERT INTO refund_events(order_id,key,cents,status) SELECT order_id,key,cents,status FROM refunds');
  return db;
};
