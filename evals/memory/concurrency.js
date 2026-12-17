// Run against a checkout before and after changes. No access to the user's store.
const fs = require('node:fs');
const path = require('node:path');
const { promisify } = require('node:util');
const exec = promisify(require('node:child_process').execFile);
const assert = require('node:assert/strict');
const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'memory-load-'));
const env = { ...process.env, HOME: dir, CSL_AGENT_KIT_HOME: path.join(dir, 'storage') };
for (const key of Object.keys(env)) if (key.startsWith('GIT_')) delete env[key];
const options = { cwd: dir, env, timeout: 30000 };
const cli = path.resolve(__dirname, '../../bin/csl-agent-kit.js');
let seq = 0;
async function call(op, input) {
  const file = path.join(dir, `${seq++}.json`);
  fs.writeFileSync(file, JSON.stringify(input));
  try {
    const { stdout } = await exec(process.execPath, [cli,'memory',op,'--json','--input-file',file], options);
    return JSON.parse(stdout).data;
  } catch (error) {
    if (error.stderr?.includes('REVISION_CONFLICT')) return 'conflict';
    throw error;
  }
}
async function run() {
  await exec('git',['init','-q'],options);
  await call('init',{});
  const seed = { basis:'observed', sources:[{type:'task',uri:'fixture'}], content:'cacheStore refresh_token 依赖安装', idempotencyKey:'seed' };
  const writes = await Promise.all(Array.from({length:5},()=>call('remember',seed)));
  const id = writes[0].memory.id;
  assert.ok(writes.every(w=>w.memory.id===id));
  const cases = ['cacheStore','refresh_token','refresh token','cache store','安装依赖','依赖安装','依赖 安装','unrelated'];
  const matches = {};
  for(const query of cases) matches[query]=(await call('retrieve',{query})).items.some(item=>item.id===id);
  assert.equal(matches.unrelated,false);
  const db = path.join(env.CSL_AGENT_KIT_HOME,'memory','memory.sqlite');
  const stamp = () => fs.statSync(db,{bigint:true}).mtimeNs;
  const before = stamp();
  const read = async () => assert.equal((await call('retrieve',{query:'cacheStore'})).items[0].id,id);
  for(const n of [5,10]) await Promise.all(Array.from({length:n},read));
  const changedOnRead = stamp() !== before;
  const revisions = await Promise.all([0,1].map(i=>call('revise',{...seed,id,expectedRevision:1,content:`${seed.content} ${i}`,idempotencyKey:`write${i}`})));
  assert.equal(revisions.filter(x=>x==='conflict').length,1);
  // A useful vote leaves visibility unchanged in both engine versions.
  await Promise.all([...Array.from({length:5},read),call('feedback',{id,expectedRevision:2,kind:'useful',idempotencyKey:'flag'})]);
  assert.deepEqual(await call('remember',seed),writes[0]);
  const result = await call('get',{id,history:true});
  assert.equal(result.history.length,2);
  console.log(JSON.stringify({matches,changedOnRead,concurrentReaders:[5,10],mixedReaders:5,revisionConflicts:1,retries:5},null,2));
}
run().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>fs.rmSync(dir,{recursive:true,force:true}));
