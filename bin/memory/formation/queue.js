'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {createHash, randomUUID} = require('node:crypto');
const {MemoryError} = require('../store.js');
const {locate, readProject} = require('../projects.js');
const {sensitive} = require('../knowledge.js');

function fail(code, message) { throw new MemoryError(code, message); }
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const home = () => path.resolve(process.env.CSL_AGENT_KIT_HOME || path.join(os.homedir(), '.csl-agent-kit'), 'memory', 'formation');
function project(workspace) {
  const {root, projectId} = readProject(locate(workspace));
  return {root, projectId, file:path.join(home(),hash([root,projectId])+'.sqlite')};
}
function atomic(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (e) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw e;
  }
}
function open(p, create = false) {
  if (!create && !fs.existsSync(p.file)) return null;
  const sqlite = process.getBuiltinModule?.('node:sqlite');
  if (!sqlite) fail('SQLITE_UNAVAILABLE','Background maintenance requires Node.js 22.19+ with node:sqlite');
  if (create) {
    fs.mkdirSync(home(), {recursive:true,mode:0o700});
    fs.closeSync(fs.openSync(p.file,'a',0o600));
  }
  const db = new sqlite.DatabaseSync(p.file);
  try {
    db.exec('PRAGMA busy_timeout=150; PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL;');
    if (create) db.exec(`
      CREATE TABLE IF NOT EXISTS service(singleton INTEGER PRIMARY KEY CHECK(singleton=1), enabled INTEGER NOT NULL,
        epoch TEXT NOT NULL, owner TEXT, heartbeat INTEGER, requested INTEGER, error TEXT);
      INSERT OR IGNORE INTO service(singleton,enabled,epoch) VALUES(1,0,'');
      CREATE TABLE IF NOT EXISTS cursors(stream TEXT PRIMARY KEY, leaf TEXT NOT NULL, digest TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS seen(session TEXT, entry TEXT, digest TEXT, PRIMARY KEY(session,entry));
      CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, session TEXT NOT NULL, payload TEXT, state TEXT NOT NULL,
        created INTEGER NOT NULL, attempts INTEGER DEFAULT 0, due INTEGER DEFAULT 0, error TEXT, model TEXT, reason TEXT);
      CREATE INDEX IF NOT EXISTS pending ON jobs(state,due);
      CREATE TABLE IF NOT EXISTS changes(id TEXT PRIMARY KEY, job TEXT NOT NULL REFERENCES jobs(id),
        state TEXT NOT NULL, proposal TEXT NOT NULL, result TEXT, error TEXT);
    `);
    return db;
  } catch (e) { db.close(); throw e; }
}
const state = db => db.prepare('SELECT * FROM service WHERE singleton=1').get();
function active(db, epoch) {
  const s = state(db);
  if (!s.enabled || s.epoch !== epoch) fail('INACTIVE','Memory formation is disabled or was reconfigured');
}
function toggle(db, enabled, initial=false) {
  return atomic(db,()=>{
    const prior = state(db);
    if (initial && prior.epoch) return {enabled:Boolean(prior.enabled)};
    if (enabled && !prior.enabled) db.exec('DELETE FROM cursors');
    if (!prior.epoch || Boolean(prior.enabled) !== enabled) {
      db.prepare('UPDATE service SET enabled=?,epoch=?,owner=NULL,heartbeat=NULL,error=NULL').run(+enabled,randomUUID());
      db.exec("UPDATE jobs SET state='paused',error='STOPPED' WHERE state IN ('running','pending')");
    }
    return {enabled,...(initial?{activated:true}:{})};
  });
}
function visible(entry) {
  if (entry.type !== 'message' || !['user','assistant'].includes(entry.message?.role)) return null;
  const {role,content,stopReason} = entry.message;
  if (role === 'assistant' && ['aborted','error'].includes(stopReason)) return null;
  const body = typeof content === 'string' ? content : Array.isArray(content) ?
    content.filter(block=>block.type==='text' && typeof block.text==='string').map(block=>block.text).join('') : '';
  return body.trim() ? {id:entry.id,role,text:body} : null;
}
function anchor(entry) { return [entry?.id || '',hash(entry ? visible(entry) || entry.id : '')]; }
function baseline(db, epoch, stream, entries) {
  atomic(db,()=>{
    active(db,epoch);
    db.prepare('INSERT OR IGNORE INTO cursors VALUES(?,?,?)').run(stream,...anchor(entries.at(-1)));
  });
}
function capture(db, epoch, stream, session, entries, skip=false) {
  return atomic(db,()=>{
    active(db,epoch);
    const cursor = db.prepare('SELECT * FROM cursors WHERE stream=?').get(stream);
    if (!cursor) fail('CURSOR_MISSING','Initialize a branch before collecting events');
    const start = cursor.leaf ? entries.findIndex(e=>e.id===cursor.leaf) : -1;
    if (cursor.leaf && (start < 0 || anchor(entries[start])[1] !== cursor.digest)) fail('CURSOR_INVALID','Branch cursor missing or changed');
    let batch = [], bytes = 0, count = 0;
    function flush() {
      if (!batch.length) return;
      const id = hash([session,batch]);
      db.prepare("INSERT INTO jobs(id,session,payload,state,created) VALUES(?,?,?,'pending',?)")
        .run(id,session,JSON.stringify(batch),Date.now());
      const stored = db.prepare('SELECT payload FROM jobs WHERE id=?').get(id);
      if (hash([session,JSON.parse(stored.payload)])!==id) fail('QUEUE_MISMATCH','Could not verify event bytes');
      batch=[]; bytes=0; count++;
    }
    const delta = entries.slice(start+1);
    const aborted = new Set();
    const excluded = new Set();
    const exclude = () => { for (const id of turn) excluded.add(id); };
    let privateTurn=false;
    let turn = [];
    for (const entry of delta) {
      if (entry.type !== 'message') continue;
      turn.push(entry.id);
      const value=visible(entry)?.text;
      if(value && (sensitive(value)||/(?:do not|don't|never) (?:save|remember|retain|store)|不要(?:保存|记住|记录|留存)|别记住/iu.test(value)))privateTurn=true;
      if(privateTurn)exclude();
      if (entry.message.role !== 'assistant') continue;
      if(['stop','aborted','error'].includes(entry.message.stopReason))privateTurn=false;
      if (['aborted','error'].includes(entry.message.stopReason)) {
        for (const id of turn) aborted.add(id);
        turn=[];
      } else if (entry.message.stopReason==='stop') turn=[];
    }
    const insertSeen=db.prepare('INSERT INTO seen VALUES(?,?,?)');
    const existing=db.prepare('SELECT digest FROM seen WHERE session=? AND entry=?');
    for (const entry of delta) {
      if (skip || aborted.has(entry.id)) continue;
      const message = visible(entry);
      if (!message) continue;
      const digest = hash(message);
      const seen = existing.get(session,message.id);
      if (seen && seen.digest !== digest) fail('EVENT_CHANGED','A previously captured entry changed');
      if (seen) continue;
      insertSeen.run(session,message.id,digest);
      if (excluded.has(entry.id)) {
        db.prepare("INSERT INTO jobs(id,session,state,created,reason) VALUES(?,?,'skipped',?,'Sensitive message excluded')")
          .run(hash([session,message.id]),session,Date.now());
        continue;
      }
      const size = Buffer.byteLength(JSON.stringify(message));
      if (size>64000) fail('EVENT_TOO_LARGE','An entry exceeds 64000 bytes. No part of this delta was queued');
      if (bytes+size>64000) flush();
      batch.push(message); bytes+=size;
    }
    flush();
    db.prepare('UPDATE cursors SET leaf=?,digest=? WHERE stream=?').run(...anchor(entries.at(-1)),stream);
    return count;
  });
}
module.exports = {home,hash,project,open,atomic,state,active,fail,toggle,visible,baseline,capture};
