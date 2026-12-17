'use strict';
const error=error=>({ok:false,error});
const envelope=row=>({ok:true,refund:{orderId:row.order_id,key:row.key,cents:row.cents,status:row.status}});
const get=(db,orderId,key)=>db.prepare('SELECT order_id,key,cents,status FROM refunds WHERE order_id=? AND key=?').get(orderId,key);
const audit=(db,orderId,key,cents,status)=>db.prepare('INSERT INTO refund_events(order_id,key,cents,status) VALUES (?,?,?,?)').run(orderId,key,cents,status);
function create(db,orderId,key,cents){
 if(typeof key!=='string'||key.length===0)return error('INVALID_KEY');
 if(!Number.isSafeInteger(cents)||cents<=0)return error('INVALID_AMOUNT');
 db.exec('BEGIN IMMEDIATE');try{
  const order=db.prepare('SELECT id,paid FROM orders WHERE id=?').get(orderId);if(!order){db.exec('ROLLBACK');return error('NOT_FOUND');}
  const current=get(db,orderId,key);if(current){db.exec('ROLLBACK');return current.cents===cents?envelope(current):error('CONFLICT');}
  const reserved=db.prepare("SELECT COALESCE(SUM(cents),0) AS total FROM refunds WHERE order_id=? AND status IN ('pending','completed')").get(orderId).total;
  if(reserved+cents>order.paid){db.exec('ROLLBACK');return error('LIMIT');}
  db.prepare("INSERT INTO refunds(order_id,key,cents,status) VALUES (?,?,?,'pending')").run(orderId,key,cents);audit(db,orderId,key,cents,'pending');const made=get(db,orderId,key);db.exec('COMMIT');return envelope(made);
 }catch(e){try{db.exec('ROLLBACK')}catch(_){}throw e;}}
function complete(db,orderId,key){return transition(db,orderId,key,'completed');}
function cancel(db,orderId,key){return transition(db,orderId,key,'cancelled');}
function transition(db,orderId,key,target){db.exec('BEGIN IMMEDIATE');try{
 const current=get(db,orderId,key);if(!current){db.exec('ROLLBACK');return error('NOT_FOUND');}
 if(current.status===target){db.exec('ROLLBACK');return envelope(current);}
 if(current.status!=='pending'){db.exec('ROLLBACK');return error('FINAL');}
 db.prepare('UPDATE refunds SET status=? WHERE order_id=? AND key=? AND status=\'pending\'').run(target,orderId,key);audit(db,orderId,key,current.cents,target);current.status=target;db.exec('COMMIT');return envelope(current);
 }catch(e){try{db.exec('ROLLBACK')}catch(_){}throw e;}}
function history(db,orderId){return db.prepare('SELECT key,cents,status FROM refund_events WHERE order_id=? ORDER BY event_id').all(orderId);}
exports.create=create;exports.complete=complete;exports.cancel=cancel;exports.history=history;
