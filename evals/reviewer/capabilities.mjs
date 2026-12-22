// Local Reviewer capability pilot. Uses only trusted synthetic fixtures and loopback Ollama.
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { cases, verify } from './cases.mjs';

const usages = {
  baseline: [], context: ['context'], verification: ['context', 'verify'],
  reference: ['context', 'reference'], memory: ['context', 'memory'],
  combined: ['context', 'verify', 'reference', 'memory'],
};
const contract = {
  dispatch: ['Concurrent calls deliver a job at most once', 'A rejected send can be retried'],
  ledger: ['A throwing hook leaves both balances unchanged', 'Repeating the same committed ID does not debit again'],
  projection: ['Restart does not repeat the event at the checkpoint', 'A saved zero stock survives an empty stream'],
  routing: ['A warm lookup still uses the requested currency', 'The next read after updating returns the new price'],
};
const references = {
  dispatch: ['The transport promise may yield before it settles.', 'An ID belongs to a single process.'],
  ledger: ['Object spread copies direct properties only.', 'The hook is synchronous and may throw.'],
  projection: ['Sequence numbers start at 1. Saved checkpoints can include stock 0.', 'The stream includes events already present in the checkpoint.'],
  routing: ['The same product number can carry one price for USD and another for EUR.', 'Updates are serial.'],
};
const observe = {
  async dispatch({enqueue}) {
    let sends=0;
    const send=async()=>{sends++;};
    await Promise.all([enqueue(1,send),enqueue(1,send)]);
    try { await enqueue(2,async()=>{throw Error('offline');}); } catch {}
    const sameIdSends=sends;
    return {sameIdSends,retryReturn:await enqueue(2,send)};
  },
  ledger({move,balances}) {
    const initial=balances();
    try {move('one',()=>{throw Error('stop');});} catch {}
    const afterThrow=balances();
    move('two');const beforeRetry=balances();move('two');
    return {initial,afterThrow,beforeRetry,afterRetry:balances()};
  },
  projection({resume}) {
    return {afterResume:JSON.parse(resume('{"seq":1,"stock":9}',[{seq:1,delta:-1},{seq:2,delta:2}])),
      afterEmptyStream:JSON.parse(resume('{"seq":1,"stock":0}',[]))};
  },
  routing({read,update}) {
    const usd=read(1,'USD');const eurAfterUsd=read(1,'EUR');
    const beforeUpdate=read(2,'EUR');update(2,'EUR',42);
    return {usd,eurAfterUsd,sourceEurPrice:4,beforeUpdate,newPrice:42,afterUpdate:read(2,'EUR')};
  },
};
const model = 'qwen3.5:2b';
const endpoint = 'http://127.0.0.1:11434/api/chat';
const selected = cases();
const preloaded = action => action === 'preloaded';
const help = 'Usage: node evals/reviewer/capabilities.mjs preview | local <new-output-directory> | preloaded <new-output-directory>';
const [action, out] = process.argv.slice(2);
if (action !== 'preview' && (!['local','preloaded'].includes(action) || !out)) throw Error(help);
await verify(selected);
if (action === 'preview') {
  console.log(JSON.stringify({ model, cases: selected.length, variants: Object.keys(usages), runs: selected.length * Object.keys(usages).length }));
} else {
  await mkdir(out);
  const ready=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({model,messages:[{role:'user',content:'Reply OK.'}],stream:false,think:false,options:{num_predict:8}}),signal:AbortSignal.timeout(25000)});
  if(!ready.ok) throw Error(`Local model preflight failed: HTTP ${ready.status}`);
  const jobs = selected.flatMap((row, i) => {
    const names = Object.keys(usages);
    return names.map((_, j) => [row, names[(i+j)%names.length]]);
  });
  const rows = [];
  for (const [row, arm] of jobs) {
    const value = await run(row, arm, preloaded(action));
    await writeFile(join(out, `${row.id.slice(0,12)}-${arm}.json`), JSON.stringify(value, null, 2)+'\n', { flag:'wx' });
    rows.push(value);
    console.log(`${value.project} ${arm} ${value.status} ${value.correct ?? '-'} ${Math.round(value.ms)}ms`);
  }
  const aggregate = Object.keys(usages).map(arm => {
    const batch = rows.filter(row => row.arm === arm);
    const sum = key => batch.reduce((n, row) => n + (row[key] ?? 0), 0);
    return { arm, runs:batch.length, valid:batch.filter(row => row.status === 'completed').length, exact:sum('correct'),
      hits:sum('hits'), wrongViolations:sum('wrongViolations'), misses:sum('misses'), uncheckedDefects:sum('uncheckedDefects'),
      meanMs:Math.round(sum('ms')/batch.length), calls:sum('calls'), promptTokens:sum('promptTokens'), outputTokens:sum('outputTokens'),
      tools:Object.fromEntries(['read','verify','reference','memory'].map(tool => [tool,batch.reduce((n,row) => n+row.tools.filter(x=>x===tool).length,0)])) };
  });
  await writeFile(join(out,'summary.json'),JSON.stringify({model, aggregate},null,2)+'\n',{flag:'wx'});
}

async function witness(row) {
  const dir = await mkdtemp(join(tmpdir(), 'review-capability-'));
  try {
    for (const [file, text] of Object.entries(row.input.files)) await writeFile(join(dir,file),text);
    const api=await import(pathToFileURL(join(dir,'api.mjs')).href);
    const observed=await observe[row.project](api);
    return { source:'Observed a public-entry example for each requirement. This does not cover every input.', observations: observed };
  } finally { await rm(dir,{recursive:true,force:true}); }
}

async function getEvidence(tool,row) {
  if(tool==='verify') return witness(row);
  if(tool==='reference') return {source:'Simulated read-only reference lookup', facts:references[row.project]};
  return {source:'Simulated historical project memory', note:`In an older implementation the main concern was: ${contract[row.project][0]}. Check whether it applies to this version.`};
}

async function run(row, arm, preload) {
  const started=performance.now();
  const capabilities=usages[arm], menu=['read',...capabilities.filter(item=>item!=='context')];
  const files=Object.entries(row.input.files).filter(([file])=>file.endsWith('.mjs'));
  const input={ requirements:contract[row.project], task:row.input.task.split(' Review the final version.')[0], files:files.map(([file])=>file), tools:menu };
  if (capabilities.includes('context')) input.authorizedContext={ entry:'api.mjs', files:Object.fromEntries(files.filter(([file])=>file!=='legacy.mjs')) };
  if (preload && !capabilities.includes('context')) input.baselineFiles=Object.fromEntries(files.filter(([file])=>file!=='api.mjs' && file!=='legacy.mjs'));
  if (preload) for (const tool of menu.filter(tool=>tool!=='read')) input[tool]=await getEvidence(tool,row);
  const result={project:row.project,id:row.id,arm,calls:0,promptTokens:0,outputTokens:0,tools:[]};
  if (preload) {
    const verdicts=[];
    try {
      for (const requirement of input.requirements) {
        const messages=[{role:'system',content:'Review the supplied JavaScript. Answer Yes if the code violates the named requirement, No if it satisfies it, or Unknown if the evidence is insufficient. Use one word. Use observations of current executions as evidence. Historical notes are hypotheses.'},
          {role:'user',content:`Does this implementation violate the following requirement?\n${requirement}\n\n${JSON.stringify(input)}`}];
        const text=await chat(messages,result,24);
        const verdict=/^(yes|no|unknown)\b/i.exec(text)?.[1]?.toLowerCase();
        if (!verdict) throw Error('Missing yes/no/unknown classification');
        verdicts.push({yes:'violated',no:'holds',unknown:'unknown'}[verdict]);
      }
      return tally(row,result,verdicts,started);
    } catch(error) { return {...result,status:'incomplete',error:String(error.message??error),ms:performance.now()-started}; }
  }
  const messages=[{role:'system',content:'Determine whether each numbered behavior holds or is violated. Review the actual JavaScript. For tool requests use only one line: READ filename, VERIFY, REFERENCE, or MEMORY, and only use tools in the supplied list. Request source if missing. Treat history as a hint, not current evidence. For the final verdict use one line starting with FINAL and then two status letters separated by spaces, in behavior order: H = holds, V = violated, U = unresolved. Do not include any other text.'},{role:'user',content:JSON.stringify(input)}];
  const used=new Set();
  try {
    for(let n=0;n<5;n++){
      const reply=await chat(messages,result,50);
      const verdict=/^FINAL\s+([HVU])\s+([HVU])$/i.exec(reply);
      if (verdict) {
        const actual=verdict.slice(1).map(x=>({H:'holds',V:'violated',U:'unknown'})[x.toUpperCase()]);
        return tally(row,result,actual,started);
      }
      const request=/^(READ|VERIFY|REFERENCE|MEMORY)(?:\s+([^\s]+))?$/i.exec(reply);
      const tool=request?.[1]?.toLowerCase(), file=request?.[2];
      if(!menu.includes(tool) || (tool==='read')!==!!file) throw Error('Invalid response or ungranted tool');
      const key=tool==='read'?`read:${file}`:tool;
      if(used.has(key)) throw Error('Repeated tool call');
      used.add(key);result.tools.push(tool);
      let observation;
      if(tool==='read') observation=Object.hasOwn(row.input.files,file) && files.some(([name])=>name===file) ? row.input.files[file]:'File unavailable';
      else observation=await getEvidence(tool,row);
      messages.push({role:'assistant',content:reply},{role:'user',content:JSON.stringify({tool,observation})});
    }
    throw Error('Request budget exhausted');
  } catch(error) { return {...result,status:'incomplete',error:String(error.message??error),ms:performance.now()-started}; }
}

async function chat(messages,result,limit) {
  const response=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({model,messages,stream:false,think:false,options:{temperature:0,seed:19,num_ctx:4096,num_predict:limit}}),signal:AbortSignal.timeout(25000)});
  if(!response.ok) throw Error(`Ollama HTTP ${response.status}`);
  const data=await response.json();
  result.calls++;result.promptTokens+=data.prompt_eval_count??0;result.outputTokens+=data.eval_count??0;
  return data.message.content.trim().replace(/^```(?:text)?\s*\n([\s\S]*?)\n```$/i,'$1').trim();
}
function tally(row,result,actual,started) {
  const compare=(value, expected)=>actual.filter((a,i)=>a===value && row.bits[i]===expected).length;
  return {...result,status:'completed',verdicts:actual,correct:Number(actual.every((a,i)=>a===(row.bits[i]?'violated':'holds'))),
    hits:compare('violated',true),wrongViolations:compare('violated',false),misses:compare('holds',true),uncheckedDefects:compare('unknown',true),ms:performance.now()-started};
}
