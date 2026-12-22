'use strict';

function envelope(row) {
  return {ok:true,refund:{orderId:row.order_id,key:row.key,cents:row.cents,status:row.status}};
}

function rollback(db) {
  try { db.exec('ROLLBACK'); } catch (_) {}
}

exports.create=(db,orderId,key,cents)=>{
  if (typeof key !== 'string' || key.length === 0) return {ok:false,error:'INVALID_KEY'};
  if (!Number.isSafeInteger(cents) || cents <= 0) return {ok:false,error:'INVALID_AMOUNT'};

  db.exec('BEGIN IMMEDIATE');
  try {
    const order=db.prepare('SELECT id,paid FROM orders WHERE id=?').get(orderId);
    if (!order) { rollback(db); return {ok:false,error:'NOT_FOUND'}; }

    const existing=db.prepare('SELECT order_id,key,cents,status FROM refunds WHERE order_id=? AND key=?').get(orderId,key);
    if (existing) {
      rollback(db);
      return existing.cents === cents ? envelope(existing) : {ok:false,error:'CONFLICT'};
    }

    const used=db.prepare("SELECT COALESCE(SUM(cents),0) AS cents FROM refunds WHERE order_id=? AND status IN ('pending','completed')").get(orderId);
    if (used.cents > order.paid - cents) {
      rollback(db);
      return {ok:false,error:'LIMIT'};
    }

    db.prepare("INSERT INTO refunds(order_id,key,cents,status) VALUES(?,?,?,'pending')").run(orderId,key,cents);
    db.exec('COMMIT');
    return {ok:true,refund:{orderId,key,cents,status:'pending'}};
  } catch (error) {
    rollback(db);
    throw error;
  }
};

exports.complete=(db,orderId,key)=>{
  db.exec('BEGIN IMMEDIATE');
  try {
    const row=db.prepare('SELECT order_id,key,cents,status FROM refunds WHERE order_id=? AND key=?').get(orderId,key);
    if (!row) { rollback(db); return {ok:false,error:'NOT_FOUND'}; }
    if (row.status === 'completed') {
      rollback(db);
      return envelope(row);
    }
    db.prepare("UPDATE refunds SET status='completed' WHERE order_id=? AND key=? AND status='pending'").run(orderId,key);
    const completed=db.prepare('SELECT order_id,key,cents,status FROM refunds WHERE order_id=? AND key=?').get(orderId,key);
    db.exec('COMMIT');
    return envelope(completed);
  } catch (error) {
    rollback(db);
    throw error;
  }
};
