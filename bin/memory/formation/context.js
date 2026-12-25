'use strict';
const {fail,hash} = require('./queue');

function digest({id,role,text,originalDigest}) {
  return originalDigest || hash({id,role,text});
}

function budget(model, system, review=false) {
  const window = model.contextWindow || 32768;
  const known = /^(gpt-4o|gpt-4\.1|gpt-5|o[134])/.test(model.id);
  const encoding = known ? require('gpt-tokenizer/encoding/o200k_base') : null;
  // For models without a known tokenizer, reserve one token per UTF-8 byte.
  const measure = text => encoding ? encoding.countTokens(text,{disallowedSpecial:new Set()}) : Buffer.byteLength(text);
  const reserve = Math.min(review ? 8192 : 24576, Math.floor(window * 0.4));
  const configured=Number(process.env.CSL_MEMORY_INPUT_TOKENS || 32768);
  if (!Number.isSafeInteger(configured) || configured<512) fail('CONTEXT_BUDGET','Invalid CSL_MEMORY_INPUT_TOKENS');
  const limit = Math.min(configured, window - reserve - measure(system) - 1024);
  if (!Number.isSafeInteger(limit) || limit < 512) fail('CONTEXT_BUDGET','Insufficient context for memory formation');
  return input => measure(JSON.stringify(input)) <= limit;
}

// Only split between completed turns unless a single turn exceeds the budget.
function windows(entries, fits) {
  const result=[];
  let batch=[], turn=[];
  const flush=()=>{ if (batch.length) result.push(batch); batch=[]; };
  function append(group) {
    if (batch.length && !fits({entries:batch.concat(group)})) flush();
    batch.push(...group);
  }
  for (const entry of entries) {
    // Even an intact turn can be superseded by a later window of this batch.
    turn.push({...entry,partial:true});
    if (!entry.turnEnd && entry!==entries.at(-1)) continue;
    if (fits({entries:turn})) append(turn);
    else {
      flush();
      for (const source of turn) {
        const originalDigest=digest(source);
        const {text,...meta}=source;
        for (let start=0; start<text.length;) {
          const part=end=>({...meta,partial:true,originalDigest,offset:(source.offset||0)+start,
            turnEnd:!!source.turnEnd && end===text.length,text:text.slice(start,end)});
          let low=start, high=Math.min(text.length,start+131072);
          while (high<text.length && fits({entries:[part(high)]})) {
            low=high;
            high=Math.min(text.length,start+2*(high-start));
          }
          while (low<high) {
            const mid=Math.ceil((low+high)/2);
            if (fits({entries:[part(mid)]})) low=mid;
            else high=mid-1;
          }
          if (low<text.length && /[\uD800-\uDBFF]/.test(text[low-1])) low--;
          if (low===start || !fits({entries:[part(low)]})) fail('CONTEXT_BUDGET','Message metadata exceeds context budget');
          append([part(low)]);
          if (low<text.length) flush();
          start=low;
        }
      }
      flush();
    }
    turn=[];
  }
  flush();
  return result;
}
module.exports={budget,windows,digest};
