'use strict';
const assert=require('node:assert/strict'),os=require('node:os'),fs=require('node:fs'),path=require('node:path');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'memory-boundaries-'));
process.env.CSL_AGENT_KIT_HOME=path.join(root,'data');
for(const k of Object.keys(process.env))if(k.startsWith('GIT_'))delete process.env[k];
const {runMemory}=require('../../bin/memory/core');
const run=(op,input)=>runMemory(op,input,{workspace:root}).data;
let n=0;
function add(content,metadata={},opts={}){
  return run('remember',{content,metadata,basis:'observed',sources:[{type:'task',uri:'boundaries'}],idempotencyKey:`boundary-${++n}`,...opts}).memory;
}
const get=(query,opts={})=>run('retrieve',{query,budget:{maxItems:20},...opts}).items;
try {
  run('init',{});
  add('Cache limit 12',{verifiedAt:'2025-01-01T00:00:00.000Z'});
  add('Cache limit 8',{needsVerification:true});
  add('Cache limit 3',{needsVerification:true},{applicability:'offline'});
  add('Cache limit 6',{needsVerification:true},{scope:{kind:'user'}});
  assert.equal(get('cache limit').length,3);
  assert.equal(get('cache limit',{includeFlagged:true}).length,4);
  assert.equal(get('cache limit 8')[0].warnings[0],'needs-verification');
  for (const s of ['node 16 runtime','node 22 runtime','node runtime is not enabled','node runtime is enabled'])add(s);
  assert.equal(get('node runtime').length,4);
  add('数据库请求超时',{appliesTo:{harnesses:['pi']}});
  assert.equal(get('request timeout',{context:{harnesses:['other']}}).length,0);
  assert.equal(get('request timeout')[0].reason,'terminology');
  assert.equal(get('request timeout 1').length,0);
  assert.equal(get('request_timeout').length,0);
  const body='Search term. '+'content '.repeat(120);
  add(body,{summary:'Short search term.'});
  assert.equal(get('search term')[0].content,body);
  assert.equal(get('search term',{search:'fts5',budget:{maxChars:50}})[0].summaryOnly,true);
  console.log('Verified scope, verification fallback, numeric labels, negation, harness, identifiers and summary budget.');
} finally {fs.rmSync(root,{recursive:true,force:true});}
