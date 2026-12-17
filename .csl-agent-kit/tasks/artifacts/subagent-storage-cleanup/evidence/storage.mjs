import {createHash,randomUUID} from 'node:crypto';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
const root=process.env.PI_MODULES+'/@earendil-works/';
const sdk=await import(root+'pi-coding-agent/dist/index.js');
const {loadExtensions}=await import(root+'pi-coding-agent/dist/core/extensions/loader.js');
const dir=fs.mkdtempSync(tmpdir()+'/csl-preview-');process.env.CSL_AGENT_KIT_HOME=dir+'/home';
const loaded=await loadExtensions([process.cwd()+'/pi/extensions/csl-subagent-storage.ts'],process.cwd(),sdk.createEventBus());
const command=loaded.extensions[0].commands.get('subagent-storage');
const store=dir+'/home/sessions/pi-subagents';fs.mkdirSync(store,{recursive:true,mode:0o700});const hash=s=>createHash('sha256').update(s).digest('hex');const old=Date.now()-40*86400000,stale={};
const current=randomUUID();
for(const label of ['archived','active','orphan','unknown','changed','returned','recent','current','pending','legacy','corrupt']){
 const id=label==='current'?current:label;const path=dir+'/'+label+'.jsonl'; const parent={id,file:path,cwd:dir}; if(!['orphan','returned'].includes(label))fs.writeFileSync(path,JSON.stringify({type:'session',id:label==='unknown'?'different':id,cwd:dir})+'\n');
 const key=hash(JSON.stringify([id,path,dir])),p=store+'/'+key+'.json'; const payload=JSON.stringify({parent,conversations:[{id:'a',owner:id,options:{},history:[{role:'user',content:'PRIVATE'}],reads:[],createdAt:old,lastActivity:old,archivedAt:['active','orphan'].includes(label)?undefined:old}],runs:[{role:'analysis',agentId:'a',runId:'r',status:'completed',delivery:label==='pending'?'unclaimed':'collected',finishedAt:old}]});fs.writeFileSync(p,JSON.stringify({version:label==='legacy'?1:2,key,payload,sha256:label==='corrupt'?'bad':hash(payload)}),{mode:0o600}); if(label!=='recent')fs.utimesSync(p,old/1000,old/1000);stale[label]=p;
}
const cmd=async(args,decision)=>command.handler(args,{hasUI:true,sessionManager:{getSessionId:()=>current},ui:{notify:console.log,select:async(title,opts)=>{console.log(title,'private?',JSON.stringify(opts).includes('PRIVATE'));return opts[0]},confirm:async(title,msg)=>{console.log(title,msg);if(title.startsWith('Preview'))return true;if(decision){fs.appendFileSync(stale.changed,' ');fs.writeFileSync(dir+'/returned.jsonl',JSON.stringify({type:'session',id:'returned',cwd:dir})+'\n')}return decision}}});
await cmd('policy 35');await cmd('');await cmd('cleanup',false);console.log('cancel retained',Object.values(stale).every(p=>fs.existsSync(p)));await cmd('cleanup',true);console.log('removed',Object.keys(stale).filter(k=>!fs.existsSync(stale[k])),'parent retained',fs.existsSync(dir+'/current.jsonl'));
