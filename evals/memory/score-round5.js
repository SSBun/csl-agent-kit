'use strict';
// Restore only the previous implementation in an isolated copy for locked scoring.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'memory-round5-score-'));
try {
  const memory=path.join(root,'bin/memory'),suite=path.join(root,'evals/memory');
  fs.cpSync(path.resolve(__dirname,'../../bin/memory'),memory,{recursive:true});
  require('./selection-frozen')(memory);
  fs.mkdirSync(suite,{recursive:true});
  for(const file of ['robust.js','robust-cases.js','robust-lock.json','real-baseline-prompt.txt','real-before.json','real-after.json']){
    fs.copyFileSync(path.join(__dirname,file),path.join(suite,file));
  }
  execFileSync('patch',['-s','-p0','-i',path.join(__dirname,'round7-source.patch')],{cwd:memory});
  fs.copyFileSync(path.join(__dirname,'round6-retrieval.txt'),path.join(memory,'retrieval.js'));
  const agent=path.join(memory,'formation/agent.js');
  const prompt=fs.readFileSync(path.join(__dirname,'round5-prompt.txt'),'utf8').trimEnd();
  fs.writeFileSync(agent,fs.readFileSync(agent,'utf8').replace(/const prompt = `[^`]+`;/,()=>`const prompt = \`${prompt}\`;`));
  fs.copyFileSync(path.join(__dirname,'round5-decisions.txt'),path.join(memory,'formation/decisions.js'));
  execFileSync(process.execPath,[path.join(suite,'robust.js'),'score',path.join(__dirname,'robust-results.json')],{stdio:'inherit'});
} finally {fs.rmSync(root,{recursive:true,force:true});}
