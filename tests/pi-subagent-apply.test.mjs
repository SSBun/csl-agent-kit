import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {applyCandidate} from '../pi/lib/subagent-apply.ts';
import {ChangeBook,digest} from '../pi/lib/subagent-changes.ts';

function fixture(t) {
  const home=fs.realpathSync(fs.mkdtempSync(join(tmpdir(),'csl-apply-'))),prev=process.env.CSL_AGENT_KIT_HOME;
  const cwd=join(home,'project');fs.mkdirSync(cwd);process.env.CSL_AGENT_KIT_HOME=home;
  t.after(()=>{if(prev===undefined)delete process.env.CSL_AGENT_KIT_HOME;else process.env.CSL_AGENT_KIT_HOME=prev;fs.rmSync(home,{recursive:true,force:true});});
  const a=join(cwd,'a'),b=join(cwd,'b');fs.writeFileSync(a,'old');
  const ctx={cwd,sessionManager:{getSessionId:()=> 's'},tools:[{name:'read'},{name:'write'}],async executeTool(name,{path,content}){
    if(name==='read')return {result:{content:[{type:'text',text:fs.readFileSync(path,'utf8')}]}};
    assert.equal(name,'write');fs.writeFileSync(path,content);return {isError:false};
  }};
  const book=new ChangeBook();book.submit({id:'set',files:['a','b'].map(file=>({file,base:file==='b'?null:{content:'old',sha256:digest('old'),mode:fs.statSync(a).mode&0o7777},proposed:{content:'new',sha256:digest('new')}}))},'run');
  const item=book.get(book.list()[0]);const ctl=new AbortController();let journal;
  const apply=mode=>applyCandidate(ctx,item,ctl.signal,j=>journal=structuredClone(j),mode,()=>{});
  return {ctx,apply,a,b,ctl,item,journal:()=>journal};
}
test('all files checked before mutation; concurrent application denied; repeat is idempotent',async t=>{
  const {a,b,apply}=fixture(t);fs.writeFileSync(b,'user');await assert.rejects(apply(),/conflict/);assert.equal(fs.readFileSync(a,'utf8'),'old');fs.unlinkSync(b);
  const first=apply();await assert.rejects(apply(),/active/);assert.equal((await first).status,'applied');assert.equal((await apply()).status,'already_applied');
});
test('partial write retains journal and recovery never writes',async t=>{
  const {ctx,b,apply,journal}=fixture(t);const execute=ctx.executeTool;
  ctx.executeTool=async (name,args)=>args.path===b?{isError:true}:execute(name,args);
  await assert.rejects(apply(),/not verified/);assert.deepEqual(journal().done,['a']);
  assert.deepEqual((await apply('inspect')).files.map(f=>f.state),['target','original']);assert.ok(!fs.existsSync(b));
  fs.writeFileSync(b,'external');await assert.rejects(apply('acknowledge'),/external/);
});
test('cross-file drift blocks all writes and coordination reports both overlap types',async t=>{
  const {ctx,a,b,item,apply}=fixture(t);
  const book=new ChangeBook();
  item.dependencies=[{file:'types',sha256:digest('original')}];
  book.submit(item,'first');
  book.submit({...item,id:'other',dependencies:[],files:[item.files[0],{...item.files[1],file:'types'}]},'second');
  assert.deepEqual(book.conflicts().map(c=>c.kind).sort(),['write-read','write-write']);
  fs.writeFileSync(join(ctx.cwd,'types'),'changed');
  await assert.rejects(apply(),/Dependency changed/);
  assert.equal(fs.readFileSync(a,'utf8'),'old');assert.ok(!fs.existsSync(b));
});

test('candidate reviewer requires all pages and rejects revision and workspace drift',async t=>{
  const {candidateReview}=await import('../pi/lib/subagent-candidate.ts');
  const {ctx,item,a,ctl}=fixture(t);
  item.files[1].proposed.content='X'.repeat(13000);
  const review=await candidateReview(ctx,()=>item,ctl.signal);
  assert.equal(review.tool.name,'read');
  const first=await review.tool.execute('x',{file:'a'});
  assert.match(first.content[0].text,/DIFF[\s\S]*-old[\s\S]*\+new[\s\S]*PROPOSED\n1: new/);
  const page=await review.tool.execute('x',{file:'b'});
  assert.doesNotMatch(page.content[0].text,/DIFF/);
  assert.throws(review.check,/Incomplete/);
  await review.tool.execute('x',JSON.parse(page.content[0].text.split('\n')[0]).next);review.check();
  item.status='rejected';assert.throws(review.check,/Detached/);item.status='submitted';
  fs.writeFileSync(a,'external');assert.throws(review.check,/base changed/);
});

test('three-way rebase preserves disjoint edits and rejects overlap without writing',async t=>{
  const {threeWay,mergeCandidate}=await import('../pi/lib/subagent-merge.ts');
  assert.equal(threeWay('a\nb\nc\nd','A\nb\nc\nD','a\nB\nc\nd'),'A\nB\nc\nD');
  assert.throws(()=>threeWay('a','x\na','y\na'),/Overlapping/);
  const {ctx,item,a,ctl}=fixture(t);
  fs.writeFileSync(a,'prefix\r\nold');
  const merged=await mergeCandidate(ctx,item,ctl.signal);
  assert.notEqual(merged.id,item.id);assert.equal(merged.files[0].proposed.content,'prefix\r\nnew');
  assert.equal(fs.readFileSync(a,'utf8'),'prefix\r\nold');
  fs.writeFileSync(a,'conflict');await assert.rejects(mergeCandidate(ctx,item,ctl.signal),/Overlapping/);
  assert.equal(item.files[0].base.content,'old');assert.equal(fs.readFileSync(a,'utf8'),'conflict');
});

test('physical view gates creation and command separately and stages only selected content', {skip:process.platform==='win32'},async t=>{
  const {physicalCheck}=await import('../pi/lib/subagent-physical.ts');
  const {execFileSync}=await import('node:child_process');
  const {ctx,item,a,ctl}=fixture(t);
  const saved=process.env.TMPDIR;process.env.TMPDIR=ctx.cwd;
  t.after(()=>{if(saved===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=saved;});
  ctx.hasUI=true;let approvals=[],calls=0;
  ctx.ui={confirm:async()=>approvals.shift()};
  fs.writeFileSync(join(ctx.cwd,'local.js'),'const local=42');fs.writeFileSync(join(ctx.cwd,'.env'),'private');
  const stage=(include=['local.js'])=>physicalCheck(ctx,()=>item,include,'local.js',ctl.signal,(program,args,cwd,env)=>{
    calls++;assert.deepEqual(Object.keys(env).sort(),['GIT_CONFIG_NOSYSTEM','GIT_TERMINAL_PROMPT','HOME','PATH','TMPDIR']);
    if(program==='/usr/bin/git'){assert.ok(args.includes('--no-checkout'));fs.mkdirSync(args.at(-2));return;}
    assert.equal(program,process.execPath);assert.deepEqual(args,['--check','./local.js']);execFileSync(program,args,{cwd,env});
  });
  await assert.rejects(stage(['.env']),/Sensitive/);await assert.rejects(stage(),/creation denied/);
  approvals=[true,false];await assert.rejects(stage(),/Command denied/);assert.equal(calls,0);
  approvals=[true,true];const {path}=await stage();assert.equal(calls,2);
  assert.deepEqual(fs.readdirSync(path).sort(),['a','b','local.js']);assert.equal(fs.readFileSync(join(path,'a'),'utf8'),'new');
  assert.equal(fs.readFileSync(join(path,'local.js'),'utf8'),'const local=42');assert.equal(fs.readFileSync(a,'utf8'),'old');
});

test('aborted application never starts writing',async t=>{
  const {ctl,apply,a}=fixture(t);ctl.abort();await assert.rejects(apply());assert.equal(fs.readFileSync(a,'utf8'),'old');
});
