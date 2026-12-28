'use strict';

function envelope(row) {
  return {
    ok: true,
    refund: {
      orderId: row.order_id,
      key: row.key,
      cents: row.cents,
      status: row.status
    }
  };
}

function error(code) {
  return {ok: false, error: code};
}

function create(db, orderId, key, cents) {
  if (typeof key !== 'string' || key.length === 0) return error('INVALID_KEY');
  if (!Number.isSafeInteger(cents) || cents <= 0) return error('INVALID_AMOUNT');

  db.exec('BEGIN IMMEDIATE');
  try {
    const order = db.prepare('SELECT id, paid FROM orders WHERE id=?').get(orderId);
    if (!order) {
      db.exec('ROLLBACK');
      return error('NOT_FOUND');
    }

    const current = db.prepare(
      'SELECT order_id, key, cents, status FROM refunds WHERE order_id=? AND key=?'
    ).get(orderId, key);
    if (current) {
      db.exec('ROLLBACK');
      return current.cents === cents ? envelope(current) : error('CONFLICT');
    }

    const reserved = db.prepare(
      "SELECT COALESCE(SUM(cents), 0) AS total FROM refunds WHERE order_id=? AND status IN ('pending','completed')"
    ).get(orderId).total;
    if (reserved + cents > order.paid) {
      db.exec('ROLLBACK');
      return error('LIMIT');
    }

    db.prepare(
      'INSERT INTO refunds(order_id, key, cents, status) VALUES (?, ?, ?, ?)' 
    ).run(orderId, key, cents, 'pending');
    const inserted = db.prepare(
      'SELECT order_id, key, cents, status FROM refunds WHERE order_id=? AND key=?'
    ).get(orderId, key);
    db.exec('COMMIT');
    return envelope(inserted);
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch (_) {}
    throw e;
  }
}

function complete(db, orderId, key) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const current = db.prepare(
      'SELECT order_id, key, cents, status FROM refunds WHERE order_id=? AND key=?'
    ).get(orderId, key);
    if (!current) {
      db.exec('ROLLBACK');
      return error('NOT_FOUND');
    }
    if (current.status === 'pending') {
      db.prepare(
        "UPDATE refunds SET status='completed' WHERE order_id=? AND key=? AND status='pending'"
      ).run(orderId, key);
      current.status = 'completed';
    }
    db.exec('COMMIT');
    return envelope(current);
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch (_) {}
    throw e;
  }
}

exports.create = create;
exports.complete = complete;
