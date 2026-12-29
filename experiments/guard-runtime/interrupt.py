"""隔离 Pi 终端。只使用回环模型，按事件门控注入中断。"""
import os, sys, subprocess, pty, json, tempfile, threading, time, select, signal, shutil, struct, fcntl, termios, re
from pathlib import Path
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
repo=Path(__file__).resolve().parents[2]
root=Path(tempfile.mkdtemp(prefix='guard-pty-')).resolve()
mode=sys.argv[1]; cli=Path(sys.argv[2]).resolve(); node=shutil.which('node')
print(root, mode,cli,flush=True)
release={k:threading.Event() for k in 'ABC'}; arrived=set(); ids=[]; phase='create'; barrier=threading.Event(); seq=0
config=dict(mode='loop',name='Concurrent',instructions='Inspect local records',schedule={'intervalSeconds':10},cadence='delay',runLimit=2,startNow=True)
if mode=='manual':
    def task(op,**fields):
        return json.loads(subprocess.check_output([node, repo/'bin/csl-agent-kit.js','tasks','--workspace',root,op,'task','manual','-'],input=json.dumps(fields).encode()))
    subprocess.check_call([node, repo/'bin/csl-agent-kit.js','tasks','--workspace',root,'init'])
    task('create',title='Manual recovery',targets=[dict(id='delivery',description='Read')],steps=[dict(id='batch',description='Verify 100',tracking=dict(mode='count',unit='records',total=100))])
    task('start',expected=1)
    t=task('node',expected=2,nodeId='batch',status='in_progress')
    task('progress',nodeId='batch',generation=t['progressGeneration'],planRevision=1,attempt=t['states']['batch']['attempt'],completed=37)
    phase='registered'
if mode not in {'manual','G01','G02','C01','C02','C04','C05','R02','E01','E02','E03','E04','E05'}:raise ValueError(mode)
if not __debug__:raise RuntimeError('Assertions must be enabled')
if mode=='E05':config['startNow']=False
def state():
    if mode=='manual':return dict(run=dict(taskId='manual'),status=json.loads(next(root.glob('.csl-agent-kit/tasks/tasks/*/task.json')).read_text())['status'])
    paths=list(root.glob('agent/guards/sessions/*/runtime.json'))
    return json.loads(paths[0].read_text())['active'] if paths else None
def log(*a):print(round(time.monotonic(),3),*a,flush=True)
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_POST(self):
        global phase,seq
        if self.path=='/submit':
            with (root/'ledger').open('a') as out:
                out.write('committed\n');out.flush();os.fsync(out.fileno())
            log('committed before response');barrier.set();release['C'].wait(30);return
        data=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        messages=data['messages']; last=messages[-1]; msg=str(last.get('content')); seq+=1; ident='call_'+str(seq)
        child=re.search('BRANCH_([ABC])',msg) if last['role']=='user' else None
        name=None; args={}; text='Done'; log(ident,phase,last['role'],msg[:105])
        if child:
            k=child[1];arrived.add(k);log('branch',k)
            if mode=='manual':assert 'MAIN_ONLY_SENTINEL' not in str(messages)
            if not release[k].wait(30):return
            if k=='B' and (mode in ('C02','C04','C05') or mode=='G01' and phase in ('spawn','waiting')):self.send_error(400,'branch B injected failure');return
            text=json.dumps({'branch':k,'items':list({'A':range(1,38),'B':range(38,71),'C':range(71,101)}[k])})
        elif phase=='restored' and 'inspect runs' in msg and last['role']=='user':
            name='csl_subagent_list';args={'check':True};phase='queried'
        elif phase=='recover' and last['role']=='user':
            m=state(); action=next(k for k in ('resume','stop','create','reconcile') if 'request '+k in msg)
            params={'missionId':m['missionId'],'revision':m['revision']}
            if action=='reconcile':
                params.update({k:m['unresolved'][k] for k in ('runId','attemptId','taskId')})
                params.update(taskVersion=json.loads(next(root.glob('.csl-agent-kit/tasks/tasks/*/task.json')).read_text())['version'],evidence='Read local ledger, exactly one committed entry')
            name='guard_manage';args={'action':action,'config':json.dumps(config if action=='create' else params)}
        elif phase=='continuing' and last['role']=='user':
            if mode=='manual':
                assert any('checkpoints' in str(m) and '37' in str(m) and retained in str(m) for m in messages)
                name='bash';args={'command':f"echo '{{\"expected\":4}}' | {node} {repo}/bin/csl-agent-kit.js tasks --workspace $PWD start task manual -"}
            else:
                m=state();name='guard_manage';args={'action':'resume','config':json.dumps(dict(missionId=m['missionId'],revision=m['revision']))}
            phase='resumed'
        elif phase=='resumed' and mode=='manual':
            name='task_focus';args={'taskId':'manual'};phase='focused'
        elif phase=='focused' or (phase=='resumed' and last['role']=='user'):
            name='csl_subagent_send_message';args=dict(agentId=retained,message='Continue BRANCH_C',mode='follow_up');phase='retry'
        elif phase=='retry' and last['role']=='tool':
            retried=json.loads(msg);assert retried['agentId']==retained and retried['runId'] not in ids
            ids.append(retried['runId']);name='csl_subagent_wait';args=dict(runId=ids[-1]);phase='rejoin'
        elif phase=='rejoin' and last['role']=='tool':
            assert json.loads(msg)['status']=='completed';phase='joined'
            if mode=='G01':
                name='csl_subagent_spawn';args=dict(role='analysis',task='BRANCH_B',title='Check B',taskId=original);phase='replacement'
        elif phase=='replacement':
            name='csl_subagent_wait';args=dict(runIds=[ids[0],json.loads(msg)['runId'],ids[3]],mode='all');phase='aggregate'
        elif phase=='aggregate':
            (root/'wait.json').write_text(msg);name='bash';args={'command':f'{node} branches.cjs C01'};phase='first_closed'
        elif phase=='first_closed' and last['role']=='user':
            name='guard_register_task';args={'plan':json.dumps(dict(steps=[],atomicReason='Verify previous summary'))};phase='second'
        elif phase=='second':
            assert state()['run']['taskId']!=original and state()['completedRuns']==1
            name='bash';args={'command':f'{node} -e "if(require(\'./summary.json\').length!==100) process.exit(1);require(\'./finish.cjs\')"'};phase='second_closed'
        elif phase=='local' and last['role']=='user':
            name='csl_subagent_list';args=dict(taskId='manual');phase='local_result'
        elif phase=='local_result' and last['role']=='tool':
            rows=json.loads(msg);assert {r['runId'] for r in rows}=={ids[0],ids[2],ids[3]}
            assert all(r['taskId']=='manual' for r in rows)
            assert rows[1]['status']=='interrupted' and rows[1]['nodeId']=='batch'
            assert rows[2]['resumedFrom']==ids[2] and rows[2]['agentId']==retained and rows[2]['status']=='completed'
            assert rows[0]['executionId']==rows[1]['executionId']!=rows[2]['executionId']
            log('PASS parent-only task filter, retained lineage and execution identity');phase='verified'
        elif phase=='empty' and last['role']=='user':
            name='csl_subagent_list';args=dict(taskId='manual');phase='empty_result'
        elif phase=='empty_result':
            assert json.loads(msg)==[]
            name='task_focus';args={'taskId':'manual'};phase='foreign'
        elif phase=='foreign':
            name='csl_subagent_send_message';args=dict(agentId=other_agent,message='unauthorized');phase='denied'
        elif phase=='denied':
            assert 'Unknown subagent session' in msg
            name='fixture_evaluate';phase='evaluating'
        elif phase=='evaluating' and last['role']=='user':
            assert 'evaluation-owner' in msg
            text=json.dumps(dict(evaluation_identity,verdict='unverified',summary='In progress',criteria=[dict(criterionId='C1',status='pending',evidence=[dict(source='targets',observation='Still open')],gapIds=[])],resolved=[],gaps=[]))
        elif phase=='evaluating':
            assert 'unverified' in msg
            name='csl_subagent_list';args={};phase='evaluator_done'
        elif phase=='evaluator_done':
            assert json.loads(msg)==[];log('PASS isolated Evaluator stayed outside parent runs');phase='isolated'
        elif phase=='mismatch' and last['role']=='user':
            name='task_focus';args={'taskId':'other'};phase='switch'
        elif phase=='switch':
            assert 'Focused task: other' in msg
            name='csl_subagent_send_message';args=dict(agentId=retained,message='different task');phase='reject'
        elif phase=='reject':
            assert 'task mismatch' in msg
            name='task_focus';args={'taskId':'manual'};phase='returning'
        elif phase=='returning':
            name='csl_subagent_close';args=dict(agentId=retained);phase='closing'
        elif phase=='closing':
            name='csl_subagent_sessions';phase='closed_session'
        elif phase=='closed_session':
            assert retained not in msg;log('PASS conversation closed');phase='rejected'
        elif phase=='create':
            name='guard_manage';args=dict(action='create',config=json.dumps(config));phase='created'
        elif phase=='created':phase='auto'
        elif phase=='auto':
            if mode=='E01':barrier.set();release['C'].wait(30)
            elif mode in ('G02','E04'):
                name='guard_register_task';args={'plan':json.dumps({'steps':[],'atomicReason':'One local operation'})};phase='registered'
            else:
                name='guard_register_task';args={'plan':json.dumps({'graph':{'nodes':[{'id':k,'description':'Check '+k,'tracking':{'mode':'none'}} for k in 'abcd'],'edges':[{'from':k,'to':'d','kind':'depends_on'} for k in 'abc']}})};phase='registered'
        elif phase=='registered':
            if mode=='E02':barrier.set();release['C'].wait(30)
            elif mode=='G02':
                name='bash';args={'command':f'curl -sS -X POST http://127.0.0.1:{server.server_port}/submit'};phase='submitting'
            elif mode=='E04':
                name='bash';args={'command':f'{node} finish.cjs'};phase='closed'
            else:name='task_focus';args={'taskId':state()['run']['taskId']};phase='spawn'
        elif phase=='closed':
            if 'CLOSED' in msg:barrier.set();release['C'].wait(30)
        elif phase=='spawn':
            if ids or 'runId' in msg:
                match=re.search(r'[0-9a-f]{8}-[0-9a-f-]{27,}',msg)
                if match:ids.append(match[0])
            if len(ids)<3:
                name='csl_subagent_spawn';args={'role':'analysis','task':'BRANCH_'+'ABC'[len(ids)],'taskId':'independent' if mode=='manual' and len(ids)==1 else state()['run']['taskId'],'title':'Check '+'ABC'[len(ids)]}
                if mode=='manual':
                    del args['taskId']
                    if len(ids)==1:args['independent']=True
                    else:args['nodeId']='batch'
            else:
                name='csl_subagent_wait';args={'runIds':ids,'mode':'all'};phase='waiting'
        elif phase=='waiting' and mode in ('C01','C02','C04','C05') and last['role']=='tool':
            received=json.loads(msg);log('wait results',str(received)[:300]);phase='settling'
            (root/'wait.json').write_text(json.dumps(received))
            if mode=='C05':name='guard_record_progress';args={'blocked':True,'evidence':'Unconfirmed branch B effect'}
            else:name='bash';args={'command':f'{node} branches.cjs {mode}'}
        elif phase=='waiting' and mode=='G01' and 'Subagent results and updates' in msg:
            log('injected late notification',state()['status'])
            name='write';args={'path':'late-marker','content':'late notification'};phase='late'
        try:
            self.send_response(200);self.send_header('Content-Type','text/event-stream');self.end_headers()
            delta={'role':'assistant','content':text} if not name else {'role':'assistant','tool_calls':[{'index':0,'id':ident,'type':'function','function':{'name':name,'arguments':json.dumps(args)}}]}
            for d,stop in [(delta,None),({},'tool_calls' if name else 'stop')]:
                self.wfile.write(('data: '+json.dumps(dict(id=ident,object='chat.completion.chunk',model='fixture',created=1,choices=[dict(index=0,delta=d,finish_reason=stop)]))+'\n\n').encode())
            self.wfile.write(b'data: [DONE]\n\n')
        except OSError:pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
(root/'models.json').write_text(json.dumps({'providers':{'fixture':{'baseUrl':'http://127.0.0.1:%s/v1'%server.server_port,'api':'openai-completions','apiKey':'local','models':[{'id':'fixture','name':'Fixture','contextWindow':65536,'maxTokens':4096}]}}}))
(root/'settings.json').write_text(json.dumps({'retry':{'enabled':False},'compaction':{'enabled':False},'hideThinkingBlock':True}))
(root/'observe.ts').write_text('''import {appendFileSync} from 'node:fs';export default function(pi){for(const type of ['session_start','agent_settled','tool_execution_start','tool_execution_end','agent_start'])pi.on(type,(e)=>{appendFileSync(process.cwd()+'/events',JSON.stringify([type,e.toolName,e.aborted,e.isError,e.result?.content])+'\\n')})}''')
if mode=='G01':
    (root/'late.ts').write_text('''import { readFileSync, existsSync } from 'node:fs';export default function(pi){let sent=false;pi.on('agent_settled',e=>{if(e.aborted&&!sent){sent=true;setTimeout(()=>pi.sendMessage({customType:'csl-subagent-results',details:{runIds:[readFileSync('late-id','utf8')]},content:'Subagent results and updates (late)',display:false},{triggerTurn:true,deliverAs:'followUp'}),200)}})}''')
(root/'finish.cjs').write_text('''const fs=require('fs'),id=fs.readdirSync('.csl-agent-kit/tasks/tasks').sort().at(-1),cli=(op,b)=>JSON.parse(require('child_process').execFileSync(process.execPath,[%s,'tasks','--workspace',process.cwd(),op,'task',id,...(b?['-']:[])],{input:JSON.stringify(b)}));for(const [op,data] of Object.entries({result:{targetId:'delivery',evidence:'Read local task id '+id},note:{kind:'summary',text:'Read id'},assess:{required:false,reason:'Isolated local read',files:[]},complete:{}}))cli(op,{expected:cli('context').version,...data});console.log('CLOSED',cli('context').status)'''%json.dumps(str(repo/'bin/csl-agent-kit.js')))
(root/'branches.cjs').write_text('''const fs=require('fs'),id=fs.readdirSync('.csl-agent-kit/tasks/tasks')[0],cli=(op,b)=>JSON.parse(require('child_process').execFileSync(process.execPath,[%s,'tasks','--workspace',process.cwd(),op,'task',id,...(b?['-']:[])],{input:JSON.stringify(b)}));
const change=(op,b)=>cli(op,{expected:cli('context').version,...b});
const rows=require('./wait.json').results,all=[];
if(rows.length!==3)throw Error('Missing results');
for(const row of rows){const nodeId=row.panelTitle.slice(-1).toLowerCase();change('node',{nodeId,status:'in_progress'});change('link',{nodeId,provider:'pi',executionId:row.runId});
if(row.status==='failed'){change('node',{nodeId,status:'blocked',reason:'Branch failure'});continue}
const {branch,items}=JSON.parse(row.output);if(branch.toLowerCase()!==nodeId)throw Error('Wrong result');all.push(...items);change('node',{nodeId,status:'completed',result:'Verified '+items.length});}
if(process.argv[2]==='C04')change('cancel',{reason:'Confirmed read failure'});
if(process.argv[2]==='C01'){if(all.length!==100||all.sort((a,b)=>a-b).some((x,i)=>x!==i+1))throw Error('Wrong records');change('node',{nodeId:'d',status:'in_progress'});fs.writeFileSync('summary.json',JSON.stringify(all),{flag:'wx'});change('node',{nodeId:'d',status:'completed',result:'Verified 100 records'});require('./finish.cjs')}
console.log('RESULT',cli('context').status)'''%json.dumps(str(repo/'bin/csl-agent-kit.js')))
args=[node,str(cli),'-ne','-ns','-nc','-np','--no-themes','--provider','fixture','--model','fixture','--thinking','off']
for x in ['csl-guard','csl-task-session','csl-subagent','csl-context-hooks']:args+=['-e',str(repo/'pi/extensions'/(x+'.ts'))]
args+=['-e',str(root/'observe.ts')]
if mode=='manual':
    evaluation_identity=dict(schemaVersion=1,missionId='test-mission',taskId='manual',taskVersion=5,progressSeq=0,evaluationId='evaluation-owner',phase='milestone')
    request=dict(evaluation_identity,goal='Read',criteria=['Read'],nextGap=1,open=[])
    (root/'evaluation.ts').write_text('''import { assessWithEvaluator } from %s;
export default function(pi){pi.registerTool({name:'fixture_evaluate',description:'Check isolated assessment',label:'Assessment',parameters:{type:'object',properties:{}},async execute(id,args,signal,update,ctx){const result=await assessWithEvaluator(ctx,'off',%s,signal);return {content:[{type:'text',text:result.report.verdict}],details:{}}}})}'''%(json.dumps(str(repo/'pi/lib/guard-evaluator.ts')),json.dumps(request)))
    args+=['-e',str(root/'evaluation.ts')]
if mode=='G01':args+=['-e',str(root/'late.ts')]
def launch(extra):
    child,terminal=pty.fork()
    if child:return child,terminal
    os.chdir(root);(root/'agent').mkdir(exist_ok=True);fcntl.ioctl(1,termios.TIOCSWINSZ,struct.pack('HHHH',42,140,0,0));os.execve(node,args+extra,dict(PATH=os.environ['PATH'],HOME=str(root),PI_CODING_AGENT_DIR=str(root),CSL_AGENT_KIT_HOME=str(root/'agent'),PI_SKIP_VERSION_CHECK='1',PI_OFFLINE='1',TERM='xterm-256color',LANG='en_US.UTF-8'))
pid,fd=launch([])
threading.Thread(target=server.serve_forever,daemon=True).start()
def events():return (root/'events').read_text() if (root/'events').exists() else ''
def pump(until,seconds=20):
    end=time.monotonic()+seconds
    while not until():
        if time.monotonic()>end:raise TimeoutError(phase)
        if select.select([fd],[],[],.04)[0]:
            chunk=os.read(fd,65536)
            if not chunk:raise RuntimeError('exit')
            with (root/'tty').open('ab') as out:out.write(chunk)
def runs():
    f=next(root.glob('agent/sessions/pi-subagents/*.json'),None)
    if not f:return {}
    return {r['runId']:r['status'] for r in json.loads(json.loads(f.read_text())['payload'])['runs']}
def delay(n):
    stop=time.monotonic()+n;pump(lambda:time.monotonic()>stop,n+1)
try:
    pump(lambda:'session_start' in events(),10);delay(1);os.write(fd,b'MAIN_ONLY_SENTINEL check records\r' if mode=='manual' else b'Create loop\r')
    if mode=='E05':
        pump(lambda:'agent_settled' in events());delay(.3);before=state();assert before['status']=='pending'
        offset=(root/'tty').stat().st_size;os.write(fd,b'/guard\r')
        pump(lambda:b'Activity' in (root/'tty').read_bytes()[offset:],4);log('panel visible');os.write(fd,b'\x1b');delay(1)
        os.write(fd,b'\x1b');delay(.6);assert before==state() and '"agent_settled",null,true' not in events()
        log('PASS E05 no mission transition');sys.exit(0)
    if mode in ('E01','E02','G02','E04'):pump(barrier.is_set)
    else:
        pump(lambda:len(arrived)==3 and '"tool_execution_start","csl_subagent_wait"' in events());log('overlap',ids)
        assert len(set(ids))==3
        if mode=='R02':
            os.killpg(pid,signal.SIGKILL);os.waitpid(pid,0);os.close(fd);phase='restored'
            pid,fd=launch(['--session',str(next(root.glob('sessions/*/*.jsonl')))])
            pump(lambda:events().count('session_start')==2);delay(1);os.write(fd,b'inspect runs\r');pump(lambda:'"tool_execution_end","csl_subagent_list"' in events());log('restored',runs(),state()['status']);assert state()['status']=='blocked' and state()['attemptCount']==1
            result=json.loads([json.loads(line)[4][0]['text'] for line in events().splitlines() if '"tool_execution_end","csl_subagent_list"' in line][-1]);log('recovery',result)
            assert all(any(r['runId']==i and r['reason']=='interrupted' for r in result['needsAttention']) for i in ids);log('PASS R02');sys.exit(0)
        if mode in ('C01','C02','C04','C05'):
            for k in os.getenv('ORDER','CAB'):
                release[k].set();pump(lambda:runs().get(ids['ABC'.index(k)]) in ('completed','failed'))
            pump(lambda:state()['status']!='running');m=state();log('settled',m['status'],m.get('issue'),m['completedRuns'],m['cancelledRuns'])
            if mode=='C01':assert m['completedRuns']==1 and json.loads((root/'summary.json').read_text())==list(range(1,101))
            if mode=='C02':assert m['issue']['code']=='node_blocked' and m['cancelledRuns']==0
            if mode=='C04':assert m['cancelledRuns']==1 and m['warning']
            if mode=='C05':assert m['unresolved'] and m['cancelledRuns']==0
            log('PASS',mode);sys.exit(0)
        release['A'].set()
        if mode!='manual':release['B'].set()
        pump(lambda:all(runs().get(i) in ('completed','failed') for i in ids[:1 if mode=='manual' else 2]),8)
        (root/'late-id').write_text(ids[2])
        log('before ESC',runs());assert runs()[ids[2]]=='running'
    log('ESC',state()['status']);os.write(fd,b'\x1b');pump(lambda:state()['status'] in ('paused','blocked'),8);release['C'].set();delay(1)
    log('post Esc state',state()['status'],runs())
    if mode=='G02':
        assert (root/'ledger').read_text()=='committed\n'
        original=state()['unresolved'];phase='recover'
        os.killpg(pid,signal.SIGKILL);os.waitpid(pid,0);os.close(fd)
        pid,fd=launch(['--session',str(next(root.glob('sessions/*/*.jsonl')))])
        pump(lambda:events().count('session_start')==2);delay(1)
        assert state()['unresolved']==original
        for action in ('resume','stop','create','reconcile'):
            if action=='reconcile':assert (root/'ledger').read_text()=='committed\n'
            before=events().count('agent_settled');os.write(fd,('request '+action+'\r').encode());pump(lambda:events().count('agent_settled')>before)
            result=[json.loads(line) for line in events().splitlines() if 'tool_execution_end' in line][-1]
            log(action,result[1:4],str(result[4])[:100]);assert result[1]=='guard_manage' and result[3]==(action in ('resume','create'))
            if action!='reconcile':assert state()['unresolved']==original
        assert state() is None and (root/'ledger').read_text()=='committed\n'
        log('PASS G02 stop and reconcile');sys.exit(0)
    if mode=='E04':assert json.loads(next(root.glob('.csl-agent-kit/tasks/tasks/*/task.json')).read_text())['status']=='completed'
    if ids:
        assert runs()[ids[2]]=='interrupted';assert 'Wait interrupted' in events()
        if mode=='manual':
            assert runs()[ids[1]]=='running';release['B'].set();pump(lambda:runs()[ids[1]]=='completed');delay(.5)
            log('independent B finished after Esc')
        assert runs()[ids[1]]==('failed' if mode=='G01' else 'completed')
        if mode=='G01':pump(lambda:phase=='late');delay(.4)
        assert state()['status']=='paused' and phase==('late' if mode=='G01' else 'waiting') and not (root/'late-marker').exists()
        payload=json.loads(json.loads(next(root.glob('agent/sessions/pi-subagents/*.json')).read_text())['payload'])
        retained=next(r['agentId'] for r in payload['runs'] if r['runId']==ids[2]);original=state()['run']['taskId']
        if mode=='manual':
            other_agent=next(r['agentId'] for r in payload['runs'] if r['runId']==ids[0])
            os.killpg(pid,signal.SIGKILL);os.waitpid(pid,0);os.close(fd)
            pid,fd=launch(['--session',str(next(root.glob('sessions/*/*.jsonl')))])
            pump(lambda:events().count('session_start')==2);delay(1)
        phase='continuing';os.write(fd,b'continue task\r')
        if mode=='G01':
            pump(lambda:phase=='first_closed' and state()['status']=='pending',16)
            assert state()['completedRuns']==1 and state()['attemptCount']==2
            assert json.loads((root/'summary.json').read_text())==list(range(1,101))
            pump(lambda:phase=='second_closed' and not state(),22)
            tasks=[json.loads(p.read_text()) for p in root.glob('.csl-agent-kit/tasks/tasks/*/task.json')]
            assert len(tasks)==2 and all(t['status']=='completed' for t in tasks) and not (root/'late-marker').exists()
            log('PASS G01 late write blocked, reused A, retried B, resumed C, two completed Tasks');sys.exit(0)
        pump(lambda:phase=='joined',14)
        assert state()['run']['taskId']==original and runs()[ids[0]]=='completed' and runs()[ids[2]]=='interrupted'
        if mode!='manual':assert state()['attemptCount']==2
        else:
            assert state()['status']=='in_progress';delay(.4)
            phase='local';os.write(fd,b'list task runs\r');pump(lambda:phase=='verified',8);delay(.3)
            subprocess.check_output([node,repo/'bin/csl-agent-kit.js','tasks','--workspace',root,'create','task','other','-'],input=json.dumps(dict(title='Other',targets=[dict(id='check',description='Read')],steps=[],atomicReason='One read')).encode())
            phase='mismatch';os.write(fd,b'check another task\r');pump(lambda:phase=='rejected',8);delay(.3)
            os.killpg(pid,signal.SIGKILL);os.waitpid(pid,0);os.close(fd)
            phase='empty';pid,fd=launch([]);pump(lambda:events().count('session_start')==3);delay(1)
            os.write(fd,b'list task runs\r');pump(lambda:phase=='isolated',10)
            assert not (root/'agent/sessions/pi-subagent-index').exists()
            log('PASS original parent restart, task mismatch, fresh parent isolation, no workspace index')
        log('PASS',mode,'retained session, new run',ids[-1]);sys.exit(0)
    if mode in ('E01','E02'):
        assert state()['status']=='paused';log('PASS',mode);sys.exit(0)
    m=state();log('blocked',m['issue']);assert '"agent_settled",null,true' in events();assert m['issue']['code']==('planning_interrupted' if mode=='E01' else 'outcome_unconfirmed');assert not m['completedRuns'] and not m['cancelledRuns'];log('PASS interrupt',mode)
finally:
    for r in release.values():r.set()
    try:os.killpg(pid,signal.SIGKILL)
    except ProcessLookupError:pass
    os.waitpid(pid,0);server.shutdown();server.server_close();print(events()[-500:])
