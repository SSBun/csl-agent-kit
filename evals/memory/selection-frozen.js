'use strict';
// Restore the exact pre-decision sources for locked evaluations only.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
function restore(memory){
  if(fs.realpathSync(memory)===fs.realpathSync(path.resolve(__dirname,'../../bin/memory')))throw Error('Expected disposable copy');
  execFileSync('patch',['--batch','-s','-p0','-i',path.join(__dirname,'round16-source.patch')],{cwd:memory});
  execFileSync('patch',['-s','-p0','-i',path.join(__dirname,'round15-source.patch')],{cwd:memory});
  execFileSync('patch',['-s','-p0','-i',path.join(__dirname,'round11-source.patch')],{cwd:memory});
  execFileSync('patch',['-s','-p0','-i',path.join(__dirname,'round10-source.patch')],{cwd:memory});
  execFileSync('patch',['-s','-p0','-i',path.join(__dirname,'round9-source.patch')],{cwd:memory});
  execFileSync('patch',['-s','-p0','-i',path.join(__dirname,'round8-source.patch')],{cwd:memory});
  // The formation locks include directory membership. Only restore temporary copies.
  for(const name of ['formation/sync-index.js','providers/lifecycle.js','providers/launch.py']){
    fs.rmSync(path.join(memory,name),{force:true});
  }
}
module.exports=restore;
if(require.main===module){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'memory-selection-score-'));
  try{
    const memory=path.join(root,'bin/memory'),suite=path.join(root,'evals/memory');
    fs.cpSync(path.resolve(__dirname,'../../bin/memory'),memory,{recursive:true});
    restore(memory);
    fs.mkdirSync(suite,{recursive:true});
    for(const file of ['selection.js','selection-cases.js','selection-lock.json','hybrid-final.json']){
      fs.copyFileSync(path.join(__dirname,file),path.join(suite,file));
    }
    execFileSync(process.execPath,[path.join(suite,'selection.js'),...process.argv.slice(2)],{stdio:'inherit'});
  }finally{fs.rmSync(root,{recursive:true,force:true});}
}
