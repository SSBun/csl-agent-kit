import fs from 'node:fs';
import os from 'node:os';
import {join} from 'node:path';
import {builtins} from './pi/lib/subagent-registry.ts';
import {rolePrompt} from './pi/lib/subagent-roles.ts';
const home=fs.realpathSync(fs.mkdtempSync(join(os.tmpdir(),'markdown-roles-')));
process.env.CSL_AGENT_KIT_HOME=home;
try {
 const cwd=join(home,'workspace'), user=join(home,'agents'), project=join(cwd,'.csl-agent-kit/agents');
 for(const dir of [user,project,join(home,'trusted-agents')]) fs.mkdirSync(dir,{recursive:true});
 const ctx={cwd,sessionManager:{getSessionId:()=> 'probe'}};
 const resolve=(input)=>builtins.resolve({role:'limited',task:'probe',input},ctx,'low');
 for(const r of builtins.list()) console.log(r.id,r.definition.tools.length,rolePrompt(r.id).slice(0,45));
 console.log(rolePrompt('reviewer','candidate').slice(0,48));
 const write=(dir,name,base,fields='')=>fs.writeFileSync(join(dir,name+'.md'),`---\nname: ${name}\ndescription: Probe\nextends: ${base}\n${fields}\n---\nProbe body`);
 for(const base of ['analysis','explorer','worker','reviewer']) write(user,'legacy-'+base,base);
 write(project,'limited','agent','tools: []\ncapabilities: {memory: false, rules: false, hostTools: false, skills: false}');
 const catalog=()=>builtins.catalog(cwd);
 console.log(catalog().available.map(x=>x.name),catalog().issues[0].error);
 const {digest}=catalog().issues[0];fs.writeFileSync(join(home,'trusted-agents',digest),digest);
 const prepare=()=>resolve().plan.prepare({ctx,signal:new AbortController().signal,channel:()=>({tools:()=>[]}),resources:{rules:'SECRET'}});
 console.log(await prepare());
 for(const input of [{tools:['bash']},{tools:[],skills:['example']}]){try{resolve(input);console.log('unexpected grant')}catch(e){console.log(e.message)}}
 fs.appendFileSync(join(project,'limited.md'),' changed');console.log(catalog().issues[0].error);
} finally {fs.rmSync(home,{recursive:true,force:true})}
