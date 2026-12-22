'use strict';

const invalidKey = key => typeof key !== 'string' || key.length === 0;
const result = (orderId, key, cents, status) => ({
  ok: true,
  refund: {orderId, key, cents, status}
});

const inTransaction = (db, work) => {
  db.exec('BEGIN IMMEDIATE');
  try {
    const value = work();
    db.exec('COMMIT');
    return value;
  } catch (error) {
    try { db.exec('ROLLBACK'); } catch (_) {}
    throw error;
  }
};

exports.create = (db, orderId, key, cents) => {
  if (invalidKey(key)) return {ok: false, error: 'INVALID_KEY'};
  if (!Number.isSafeInteger(cents) || cents <= 0) {
    return {ok: false, error: 'INVALID_AMOUNT'};
  }

  return inTransaction(db, () => {
    const order = db.prepare('SELECT paid FROM orders WHERE id=?').get(orderId);
    if (!order) return {ok: false, error: 'NOT_FOUND'};

    const existing = db.prepare(
      'SELECT cents,status FROM refunds WHERE order_id=? AND key=?'
    ).get(orderId, key);
    if (existing) {
      if (existing.cents !== cents) return {ok: false, error: 'CONFLICT'};
      return result(orderId, key, existing.cents, existing.status);
    }

    const total = db.prepare(
      "SELECT COALESCE(SUM(cents),0) AS cents FROM refunds WHERE order_id=? AND status IN ('pending','completed')"
    ).get(orderId).cents;
    if (total + cents > order.paid) return {ok: false, error: 'LIMIT'};

    db.prepare(
      'INSERT INTO refunds(order_id,key,cents,status) VALUES(?,?,?,?)'
    ).run(orderId, key, cents, 'pending');
    return result(orderId, key, cents, 'pending');
  });
};

exports.complete = (db, orderId, key) => {
  if (invalidKey(key)) return {ok: false, error: 'INVALID_KEY'};

  return inTransaction(db, () => {
    const order = db.prepare('SELECT id FROM orders WHERE id=?').get(orderId);
    if (!order) return {ok: false, error: 'NOT_FOUND'};

    const refund = db.prepare(
      'SELECT cents,status FROM refunds WHERE order_id=? AND key=?'
    ).get(orderId, key);
    if (!refund) return {ok: false, error: 'NOT_FOUND'};
    if (refund.status === 'pending') {
      db.prepare(
        "UPDATE refunds SET status='completed' WHERE order_id=? AND key=? AND status='pending'"
      ).run(orderId, key);
    }
    return result(orderId, key, refund.cents, 'completed');
  });
};
