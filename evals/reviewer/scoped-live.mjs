// Run from an isolated source copy with a prepared blind request set, never the oracle.
import {ModelRuntime,ModelRegistry,createReadTool} from '@earendil-works/pi-coding-agent';
import {readFileSync,writeFileSync,mkdtempSync,realpathSync,rmSync,appendFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import extension from '../../pi/extensions/csl-subagent.ts';
import {store} from '../../pi/lib/task-store.ts';
const [input, output, modelsPath]=process.argv.slice(2);
const {requests,digest}=JSON.parse(readFileSync(input));
const runtime=await ModelRuntime.create({authPath:join(process.env.CSL_AGENT_KIT_HOME,'auth.json'),modelsPath,allowModelNetwork:false,refreshOnCreate:false});
await runtime.getAvailable();
const modelRegistry=new ModelRegistry(runtime);
const model=modelRegistry.getAvailable().find(m=>m.provider==='magpie'&&m.id==='codex/gpt-6.1-sol');
if(!model)throw Error('Configured remote Reviewer model unavailable');
for(const {id,input:{task,files}} of requests){
  const cwd=realpathSync(mkdtempSync(join(tmpdir(),'blind-review-')));
  const tools=new Map(),hooks=new Map(),sessionId=randomUUID(),reader=createReadTool(cwd);
  const ctx={cwd,modelRegistry,model,isIdle:()=>false,tools:[{name:'read'}],sessionManager:{getSessionId:()=>sessionId,getSessionFile:()=>undefined},async executeTool(name,args,{signal}){
    if(name!=='read'||!args.path.startsWith(cwd+'/'))throw Error('Unexpected host access');
    return {result:await reader.execute(randomUUID(),args,signal)};
  }};
  extension({registerTool:t=>tools.set(t.name,t),on:(name,fn)=>hooks.set(name,fn),registerCommand(){},getSettings:()=>({}),getThinkingLevel:()=> 'low'});
  const invoke=async(name,args)=>(await tools.get('csl_subagent_'+name).execute(randomUUID(),args,undefined,undefined,ctx)).details;
  const db=(op,data)=>store(cwd,op,'task','delivery',data);
  try{
    for(const [file,data] of Object.entries(files)){
      if(!/^[a-z]+\.(mjs|md)$/.test(file))throw Error('Unexpected fixture path');
      writeFileSync(join(cwd,file),data);
    }
    writeFileSync(join(cwd,'history.md'),'Historical release log.\n'.repeat(600));
    db('init');db('create',{title:'Verify the public API',scope:task,steps:[],atomicReason:'One public API',targets:[{id:'behavior',description:task}]});
    db('start',{expected:1});db('result',{expected:2,targetId:'behavior',evidence:'Implementation supplied for independent review.'});
    const snapshot=db('assess',{expected:3,required:true,reason:'Public contract',files:['api.mjs','history.md']}).review.snapshot;
    const start=Date.now();
    const run=await invoke('spawn',{task:'Scope: public API behavior. Start at api.mjs. The release log provides historical context. '+task,role:'reviewer',taskId:'delivery',input:{mode:'task',taskId:'delivery',snapshot}});
    let result;
    do {result=await invoke('wait',{runId:run.runId});}while(result.status==='attention');
    const feedback=db('context').review.feedback;
    const registered=!!run.runId&&feedback?.runId===run.runId&&feedback.snapshot===snapshot;
    const record={digest,id,model:run.model,runId:run.runId,ms:Date.now()-start,status:result.status,turns:result.turns,tools:result.toolCalls,registered,error:result.error,report:registered?feedback.structured:undefined};
    appendFileSync(output,JSON.stringify(record)+'\n');console.log(id.slice(0,6),record.status,record.ms,record.registered,record.report?.findings?.length,record.error);
    if(!registered && /429|rate limit|auth|connection|ECONN|unavailable/i.test(record.error??''))break;
  }finally{await hooks.get('session_shutdown')?.({},ctx);rmSync(cwd,{recursive:true,force:true});}
  await delay(2100);
}
