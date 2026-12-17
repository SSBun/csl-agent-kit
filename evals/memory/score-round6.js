'use strict';
// Run the original locked scorer without editing the live retrieval code.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'memory-round6-score-'));
try {
  const memory=path.join(root,'bin/memory'),suite=path.join(root,'evals/memory');
  fs.cpSync(path.resolve(__dirname,'../../bin/memory'),memory,{recursive:true});
  require('./selection-frozen')(memory);
  fs.mkdirSync(suite,{recursive:true});
  for(const file of fs.readdirSync(__dirname).filter(f=>/^(temporal|round5-|real-after.json|robust-cases.js|robust-lock.json)/.test(f))){
    fs.copyFileSync(path.join(__dirname,file),path.join(suite,file));
  }
  execFileSync('patch',['-s','-p0','-i',path.join(__dirname,'round7-source.patch')],{cwd:memory});
  fs.copyFileSync(path.join(__dirname,'round6-retrieval.txt'),path.join(memory,'retrieval.js'));
  for(const group of ['regression','holdout']) execFileSync(process.execPath,[path.join(suite,'temporal.js'),'score',group,path.join(suite,`temporal-${group}.json`)],{stdio:'inherit'});
} finally {fs.rmSync(root,{recursive:true,force:true});}
