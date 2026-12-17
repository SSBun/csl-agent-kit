'use strict';
const {Worker,isMainThread,workerData}=require('node:worker_threads');

// Index work is best effort after the primary receipt and queue transaction.
// The main thread can keep its heartbeat while the synchronous adapter waits.
if(!isMainThread && workerData?.memoryIndex){
  const {scope,workspace}=workerData.memoryIndex;
  require('../core').runMemory('sync',{scope},{workspace,automaticSync:true});
}
function syncIndex(workspace,scope){
  return new Promise(resolve=>{
    try{
      const worker=new Worker(__filename,{workerData:{memoryIndex:{workspace,scope}},execArgv:[]});
      worker.once('error',()=>resolve(false));
      worker.once('exit',code=>resolve(code===0));
    }catch{resolve(false);}
  });
}
module.exports={syncIndex};
