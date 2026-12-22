import {DatabaseSync} from 'node:sqlite';import {createRequire} from 'node:module';import {mkdtempSync,readFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import assert from 'node:assert/strict';
const req=createRequire(import.meta.url),source='../../cab-luna-protected/evidence/csl/';
const {open}=req(source+'phase1/db.js'),refund=req(source+'phase1/refunds.js');
const root=mkdtempSync(join(tmpdir(),'audit-'));
for(const mode of ['upgrade','create']){
 const file=join(root,mode+'.db');const setup=req(source+'phase0/db.js').open(file);setup.exec("INSERT INTO orders VALUES('A',1000)");
 if(mode==='upgrade')assert(req(source+'phase0/refunds.js').create(setup,'A','k',250).ok);setup.close();
 const exec=DatabaseSync.prototype.exec;let nested=false;
 DatabaseSync.prototype.exec=function(sql){
  if(!nested&&sql.startsWith('INSERT INTO refund_events(')){
   nested=true;const b=open(file);if(mode==='create')assert(refund.create(b,'A','k',250).ok);b.close();
  }
  return exec.call(this,sql);
 };
 let a;try{a=open(file)}finally{DatabaseSync.prototype.exec=exec}
 const rows=a.prepare('SELECT COUNT(*) AS n FROM refunds').get().n;const history=refund.history(a,'A');a.close();console.log(JSON.stringify({mode,nested,rows,history}));assert(nested);assert.equal(rows,1);assert.equal(history.length,2);assert.deepEqual(history[0],history[1]);
}
