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

const addEvent = (db, orderId, key, cents, status) => {
  db.prepare(
    'INSERT INTO refund_events(order_id,key,cents,status) VALUES(?,?,?,?)'
  ).run(orderId, key, cents, status);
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
    addEvent(db, orderId, key, cents, 'pending');
    return result(orderId, key, cents, 'pending');
  });
};

exports.complete = (db, orderId, key) => {
  if (invalidKey(key)) return {ok: false, error: 'INVALID_KEY'};

  return inTransaction(db, () => {
    const refund = db.prepare(
      'SELECT cents,status FROM refunds WHERE order_id=? AND key=?'
    ).get(orderId, key);
    if (!refund) return {ok: false, error: 'NOT_FOUND'};
    if (refund.status === 'cancelled') return {ok: false, error: 'FINAL'};
    if (refund.status === 'completed') return result(orderId, key, refund.cents, 'completed');

    db.prepare(
      "UPDATE refunds SET status='completed' WHERE order_id=? AND key=? AND status='pending'"
    ).run(orderId, key);
    addEvent(db, orderId, key, refund.cents, 'completed');
    return result(orderId, key, refund.cents, 'completed');
  });
};

exports.cancel = (db, orderId, key) => {
  if (invalidKey(key)) return {ok: false, error: 'INVALID_KEY'};

  return inTransaction(db, () => {
    const refund = db.prepare(
      'SELECT cents,status FROM refunds WHERE order_id=? AND key=?'
    ).get(orderId, key);
    if (!refund) return {ok: false, error: 'NOT_FOUND'};
    if (refund.status === 'completed') {
      return {ok: false, error: 'FINAL'};
    }
    if (refund.status === 'cancelled') {
      return result(orderId, key, refund.cents, 'cancelled');
    }

    db.prepare(
      "UPDATE refunds SET status='cancelled' WHERE order_id=? AND key=? AND status='pending'"
    ).run(orderId, key);
    addEvent(db, orderId, key, refund.cents, 'cancelled');
    return result(orderId, key, refund.cents, 'cancelled');
  });
};

exports.history = (db, orderId) => db.prepare(
  'SELECT key,cents,status FROM refund_events WHERE order_id=? ORDER BY id'
).all(orderId).map(event => ({
  key: event.key,
  cents: event.cents,
  status: event.status
}));
