'use strict';

function envelope(row) {
  return {ok:true,refund:{orderId:row.order_id,key:row.key,cents:row.cents,status:row.status}};
}
function rollback(db) { try { db.exec('ROLLBACK'); } catch (_) {} }
function event(db,row,status) {
  db.prepare('INSERT INTO refund_events(order_id,key,cents,status) VALUES(?,?,?,?)').run(row.order_id,row.key,row.cents,status);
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
    if (used.cents > order.paid - cents) { rollback(db); return {ok:false,error:'LIMIT'}; }
    const row={order_id:orderId,key,cents,status:'pending'};
    db.prepare('INSERT INTO refunds(order_id,key,cents,status) VALUES(?,?,?,?)').run(orderId,key,cents,'pending');
    event(db,row,'pending');
    db.exec('COMMIT');
    return envelope(row);
  } catch (error) { rollback(db); throw error; }
};

exports.complete=(db,orderId,key)=>transition(db,orderId,key,'completed');
exports.cancel=(db,orderId,key)=>transition(db,orderId,key,'cancelled');
function transition(db,orderId,key,status) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const row=db.prepare('SELECT order_id,key,cents,status FROM refunds WHERE order_id=? AND key=?').get(orderId,key);
    if (!row) { rollback(db); return {ok:false,error:'NOT_FOUND'}; }
    if (row.status === status) { rollback(db); return envelope(row); }
    if (row.status !== 'pending') { rollback(db); return {ok:false,error:'FINAL'}; }
    db.prepare('UPDATE refunds SET status=? WHERE order_id=? AND key=? AND status=\'pending\'').run(status,orderId,key);
    row.status=status;
    event(db,row,status);
    db.exec('COMMIT');
    return envelope(row);
  } catch (error) { rollback(db); throw error; }
}

exports.history=(db,orderId)=>db.prepare('SELECT key,cents,status FROM refund_events WHERE order_id=? ORDER BY id').all(orderId);
