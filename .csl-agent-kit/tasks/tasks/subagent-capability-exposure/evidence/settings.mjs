import fs from 'node:fs';import os from 'node:os';import assert from 'node:assert/strict';
import {openSettings} from './pi/lib/settings-overlay.ts';
import {exposure,restrictTools} from './pi/lib/subagent-exposure.ts';
const cwd=fs.mkdtempSync(os.tmpdir()+'/exposure-');process.env.CSL_AGENT_KIT_HOME=cwd;
const pi={getThinkingLevel:()=> 'off',getAllTools:()=>['read','plugin_example','private_tool'].map(name=>({name,exposure:name==='private_tool'?'model-only':'direct'})),getActiveTools:()=>['plugin_example','read','private_tool']};
const ui={custom:fn=>fn({requestRender(){},terminal:{rows:80}},{fg:(_,text)=>text,bold:text=>text},{matches:(k,id)=>id===`tui.select.${k}`},()=>{})};
const ctx={cwd,ui,sessionManager:{getSessionId:()=> 'test'},modelRegistry:{getAvailable:()=>[]}};
try{
const panel=await openSettings(pi,ctx,()=>{});
const key=k=>panel.handleInput(k);
const lines=()=>panel.render(150).join('\n');
const choose=label=>{for(let n=0;n<70;n++){if(lines().includes('› '+label)){key('confirm');return}key('down')}throw Error('not found '+label+' '+lines().match(/.*› .*/g)?.slice(-3))};
for(let i=0;i<3;i++)key('\t');
choose('Agent');assert.match(lines(),/Model only/);choose('Plugin_example');assert.deepEqual(exposure('agent').hostTools,['plugin_example']);choose('Plugin_example');assert.deepEqual(exposure('agent').hostTools,[]);
key('cancel');choose('Worker');choose('Edit');assert.deepEqual(exposure('worker').disabledTools,['edit']);
const tools=[{name:'edit',execute:async()=>true}];assert.equal(restrictTools('worker',tools).length,0);assert.equal(restrictTools('agent',tools).length,1);assert.throws(()=>restrictTools('reviewer',[],['read']));panel.dispose();
console.log('settings navigation, plugin allow/deny, Worker isolation, Reviewer required read OK');
}finally{fs.rmSync(cwd,{recursive:true,force:true})}
