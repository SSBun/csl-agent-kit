import ts from 'typescript';
const files=new Map([['/contract.ts','export const get = () => ({id:1})'],['/client.ts',"import {get} from './contract'; export const id:number=get().id;"]]);
function verify(){
 const opts={strict:true,noEmit:true,target:ts.ScriptTarget.ES2022,types:[]};
 const host=ts.createCompilerHost(opts),read=host.readFile,exists=host.fileExists;
 host.readFile=f=>files.get(f)??read(f);host.fileExists=f=>files.has(f)||exists(f);
 const program=ts.createProgram([...files.keys()],opts,host);
 console.log(ts.getPreEmitDiagnostics(program).map(d=>[d.code,ts.flattenDiagnosticMessageText(d.messageText,' ')]));
}
verify();files.set('/contract.ts','export const get = async () => ({id:1})');verify();files.set('/client.ts',"import {get} from './contract'; export async function id(){return (await get()).id}");verify();
