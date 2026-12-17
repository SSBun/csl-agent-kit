const assert = require('node:assert/strict');
const {ERROR_CODES, ProviderError, assertProvider} = require('../../bin/memory/providers');
let count = 0;
for (const kind of ['vector','graph']) {
  const caps = {kind, apiVersion:1, maxBatch:10, maxResults:5, dimensions:4, metric:'dot', model:'m', maxDepth:1};
  const methods = ['health','rebuild','remove',...(kind==='vector' ? ['search','upsert'] : ['upsertNodes','upsertEdges','traverse'])];
  const shape = Object.fromEntries(methods.map(m=>[m,()=>{ throw Error('unexpected backend call'); }]));
  shape.capabilities = () => caps;
  assertProvider(kind,shape);
  for (const key of Object.keys(shape)) {
    assert.throws(()=>assertProvider(kind,{...shape,[key]:null}),{code:'INVALID_PROVIDER'});
    count++;
  }
  for (const field of ['apiVersion','maxBatch','maxResults',...(kind==='vector'?['metric','model','dimensions']:['maxDepth'])]) {
    assert.throws(()=>assertProvider(kind,{...shape,capabilities:()=>({...caps,[field]:0})}),{code:'INVALID_PROVIDER'});
    count++;
  }
}
for (const code of ERROR_CODES) assert.equal(new ProviderError(code,'fixture').retryable,['TIMEOUT','UNAVAILABLE'].includes(code));
console.log(count,'invalid shapes rejected,',ERROR_CODES.length,'error codes checked');
