// Synthetic read benchmark. Bypass per-record writes ONLY to seed a private,
// disposable bank of known normalized terms. Never use it for storage metrics.
const {mkdtempSync,rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join,resolve} = require('node:path');
const {execFileSync} = require('node:child_process');
const {performance} = require('node:perf_hooks');
const assert = require('node:assert/strict');
const root = mkdtempSync(join(tmpdir(),'memory-scale-'));
process.env.CSL_AGENT_KIT_HOME = root;
const {openStore} = require('../../bin/memory/store.js');
const {runMemory} = require('../../bin/memory/core.js');
const cli = resolve(__dirname,'../../bin/csl-agent-kit.js');
function sample(fn) {
  const values=[];
  for(let i=0;i<30;i++) {
    const start=performance.now();
    const actual=fn(i%2 ? 'cache' : 'fixture37');
    values.push(performance.now()-start);
    assert.equal(actual.length,i%2 ? 3 : 1);
  }
  values.sort((a,b)=>a-b);
  return {p50:+values[14].toFixed(2),p95:+values[28].toFixed(2)};
}
try {
  const results=[];
  let count=0;
  for(const size of [100,1000,10000]) {
    const store=openStore();
    store.query(`BEGIN IMMEDIATE;
      WITH RECURSIVE n(i) AS (SELECT ${count+1} UNION ALL SELECT i+1 FROM n WHERE i<${size})
      INSERT INTO memories(id,scope,content,search_text,basis,sources,status,revision,created_at,updated_at)
      SELECT 'mem_'||i,'user','cache fixture'||i,'cache fixture'||i,'observed','[{"type":"task","uri":"scale"}]','active',1,'2026-01-01','2026-01-01' FROM n;
      COMMIT;`);
    store.close?.();
    count=size;
    const core=sample(query=>runMemory('retrieve',{scope:{kind:'user'},query,budget:{maxItems:3,maxChars:2000}}).data.items);
    const command=sample(query=>JSON.parse(execFileSync(process.execPath,[cli,'memory','retrieve','--json','--input-file','-'],
      {cwd:root,input:JSON.stringify({scope:{kind:'user'},query,budget:{maxItems:3,maxChars:2000}})})).data.items);
    results.push({size,core,command});
  }
  console.log(JSON.stringify(results,null,2));
} finally { rmSync(root,{recursive:true,force:true}); }
