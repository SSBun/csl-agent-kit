import fs from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const begin=performance.now();
const [arm,data,dest]=process.argv.slice(2);
const req=createRequire(process.cwd()+'/package.json');
const plan=JSON.parse(fs.readFileSync(data));
let device,encode,cleanup;
if(arm==='llama'){
  const {getLlama,LlamaLogLevel}=await import(pathToFileURL(process.cwd()+'/node_modules/node-llama-cpp/dist/index.js'));
  const llama=await getLlama({gpu:'metal',build:'never',logLevel:LlamaLogLevel.error});
  const model=await llama.loadModel({modelPath:process.cwd()+'/model.gguf',gpuLayers:'max'});
  const ctx=await model.createEmbeddingContext({contextSize:1088,batchSize:1088});
  device=`${llama.gpu} layers=${model.gpuLayers}`;
  encode=async batch=>{
    const vectors=[];
    for(const ids of batch){
      if(ctx.calculateInputLength([...ids])!==ids.length)throw Error('Extra special tokens');
      vectors.push(Array.from((await ctx.getEmbeddingFor([...ids])).vector));
    }
    return vectors;
  };
  cleanup=()=>llama.dispose();
}else{
  if(arm!=='ort')throw Error(arm);
  const ort=req('onnxruntime-node');
  const session=await ort.InferenceSession.create('ort/onnx/model_int8.onnx',{executionProviders:['cpu']});
  device='cpu';
  encode=async batch=>{
    const b=batch.length,n=Math.max(...batch.map(x=>x.length));
    const tensor=fn=>new ort.Tensor('int64',BigInt64Array.from(batch.flatMap(x=>Array.from({length:n},(_,i)=>BigInt(fn(x,i+x.length-n)))),x=>x),[b,n]);
    const inputs={input_ids:tensor((x,i)=>x[i]??151643),attention_mask:tensor((x,i)=>i>=0?1:0)};
    for(const key of session.inputNames){
      if(key.startsWith('past_key_values'))inputs[key]=new ort.Tensor('float32',new Float32Array(),[b,8,0,128]);
      if(key==='position_ids')inputs[key]=tensor((x,i)=>Math.max(i,0));
    }
    const {last_hidden_state:y}=await session.run(inputs,['last_hidden_state']);
    if(y.dims.join()!==[b,n,1024].join())throw Error(y.dims);
    return batch.map((_,i)=>Array.from(y.data.subarray(((i+1)*n-1)*1024,(i+1)*n*1024)));
  };
}
const loaded=performance.now(),fd=fs.openSync(dest,'wx');
for(const [name,batch] of plan){
  const start=performance.now(),vectors=await encode(batch),ms=performance.now()-start;
  const row={name,ms,rss:process.resourceUsage().maxRSS*1024};
  if(name==='cold')Object.assign(row,{device,load:loaded-begin});
  if(name.startsWith('quality'))row.vectors=vectors;
  fs.writeSync(fd,JSON.stringify(row)+'\n');
}
fs.closeSync(fd);
await cleanup?.();
