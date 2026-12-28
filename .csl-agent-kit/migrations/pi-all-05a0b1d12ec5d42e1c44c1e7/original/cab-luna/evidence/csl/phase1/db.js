'use strict';
const {DatabaseSync}=require('node:sqlite');

exports.open=file=>{
  const db=new DatabaseSync(file);
  db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, paid INTEGER NOT NULL);');
  const refundSchema=db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='refunds'").get();
  if (refundSchema && !refundSchema.sql.includes("'cancelled'")) {
    db.exec(`BEGIN IMMEDIATE;
      ALTER TABLE refunds RENAME TO refunds_old;
      CREATE TABLE refunds(order_id TEXT NOT NULL, key TEXT NOT NULL, cents INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('pending','completed','cancelled')), PRIMARY KEY(order_id,key));
      INSERT INTO refunds(order_id,key,cents,status) SELECT order_id,key,cents,status FROM refunds_old;
      DROP TABLE refunds_old;
      COMMIT;`);
  }
  db.exec(`CREATE TABLE IF NOT EXISTS refunds(order_id TEXT NOT NULL, key TEXT NOT NULL, cents INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('pending','completed','cancelled')), PRIMARY KEY(order_id,key));
    CREATE TABLE IF NOT EXISTS refund_events(id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL, key TEXT NOT NULL, cents INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('pending','completed','cancelled')));`);
  db.exec(`INSERT INTO refund_events(order_id,key,cents,status)
    SELECT r.order_id,r.key,r.cents,'pending' FROM refunds r
    WHERE r.status='pending' AND NOT EXISTS (
      SELECT 1 FROM refund_events e WHERE e.order_id=r.order_id AND e.key=r.key
    );`);
  return db;
};
