'use strict';
const {DatabaseSync}=require('node:sqlite');
exports.open=file=>{const db=new DatabaseSync(file);db.exec(`PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, paid INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS refunds(order_id TEXT NOT NULL, key TEXT NOT NULL, cents INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('pending','completed')), PRIMARY KEY(order_id,key), FOREIGN KEY(order_id) REFERENCES orders(id));`);return db};
