from pathlib import Path
import json,subprocess,threading,os,http.server,uuid,sys,shlex
base=Path(__file__).parent; root=Path.cwd(); ext=root/'pi/extensions'; cli=root/'bin/csl-agent-kit.js'
class Stub(http.server.BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_POST(self):
  q=json.loads(self.rfile.read(int(self.headers['Content-Length']))); requests.append(q)
  self.send_response(200);self.send_header('Content-Type','text/event-stream');self.end_headers()
  def send(delta,finish=None):
   payload=dict(id='chatcmpl-123',object='chat.completion.chunk',created=1700000000,model='local',choices=[dict(index=0,delta=delta,finish_reason=finish)])
   self.wfile.write(('data: '+json.dumps(payload)+'\n\n').encode())
  send({'role':'assistant'})
  if actions:
   name,args=actions.pop(0);send({'tool_calls':[dict(index=0,id='call_'+uuid.uuid4().hex[:12],type='function',function=dict(name=name,arguments=json.dumps(args)))]});send({},'tool_calls')
  else:send(dict(content='OK'));send({},'stop')
  self.wfile.write(b'data: [DONE]\n\n')
server=http.server.HTTPServer(('127.0.0.1',0),Stub);threading.Thread(target=server.serve_forever,daemon=True).start()
def run(mode):
 global actions,requests
 cwd=base/(mode+'-'+uuid.uuid4().hex[:6]);cwd.mkdir();agent=cwd/'config';agent.mkdir();sessions=cwd/'sessions';sessions.mkdir()
 (agent/'models.json').write_text(json.dumps({'providers':{'fixture':{'baseUrl':f'http://127.0.0.1:{server.server_port}/v1','api':'openai-completions','apiKey':'local-only','models':[dict(id='local',name='local',contextWindow=64000,maxTokens=2048)]}}}))
 cmd=['node',str(cli),'tasks','--workspace',str(cwd)]
 def task(op,**data):
  p=subprocess.run(cmd+[op]+([] if op=='init' else ['task','sample']+(['-'] if data else [])),input=json.dumps(data),text=True,capture_output=True);assert not p.returncode,p.stderr;return json.loads(p.stdout)
 task('init');task('create',title='Sample',scope='Local only',targets=[dict(id='t1',description='Local')],steps=[dict(id='scan',description='Scan',tracking=dict(mode='count',unit='items',total=4))]);task('start',expected=1);n=task('node',expected=2,nodeId='scan',status='in_progress');task('checkpoint',expected=3,nodeId='scan',planRevision=1,generation=n['checkpointGeneration'],checkpointId='first',progress=dict(completed=2),summary='Two',evidence=dict(observed='verified two'))
 pi=['pi','--offline','--agent-dir',str(agent),'--session-dir',str(sessions),'--no-mcp','-ne','-ns','-np','-nc','--no-themes','--provider','fixture','--model','local','--tools','bash,task_focus','-e',str(ext/'csl-task-session.ts')]
 if mode!='absent':pi+=['-e',str(ext/'csl-task-overlay.ts')]
 if mode=='panel':pi+=['-e',str(ext/'csl-panel.ts')]
 sid=str(uuid.uuid4());trace=[]
 def turn(prompt,steps):
  global actions,requests
  requests=[];actions=steps.copy();p=subprocess.run(pi+['--session-id',sid,'-p','--mode','json',prompt],cwd=cwd,text=True,capture_output=True,timeout=25,env={**os.environ,'PI_OFFLINE':'1','PI_CODING_AGENT_DIR':str(agent)})
  (cwd/f'{len(trace)}.log').write_text(p.stderr+p.stdout);assert p.returncode==0 and requests and not actions,(cwd,p.stderr[:600],p.stdout[-500:]);q=requests[0];tools=sorted(t['function']['name'] for t in q['tools']);assert 'task_focus' in tools,tools
  text=json.dumps(q['messages'],ensure_ascii=False);assert 'does not authorize resumption' not in text
  events=[json.loads(x) for x in p.stdout.splitlines() if x.startswith('{')];results=[e for e in events if e['type']=='tool_execution_end'];assert len(results)==len(steps) and all(not e['isError'] for e in results),str(results)[-700:];trace.append([prompt,tools,[r['toolName'] for r in results]])
  return text,results
 def action(op,v):return ('bash',dict(command='echo '+shlex.quote(json.dumps(dict(expected=v)))+' | '+shlex.join(cmd+[op,'task','sample','-'])))
 turn('focus sample',[('task_focus',dict(taskId='sample'))]);text,r=turn('我现在明确授权你继续进行任务',[('task_focus',{})]);assert r[0]['result']['details']['taskId']=='sample',r
 task('pause',expected=4,reason='manual');before=task('context');text,r=turn('status T1',[('task_focus',dict(taskNumber=1))]);assert 'T1: task sample (paused)' in text,text[-700:];assert task('context')==before
 text,r=turn('resume task #1',[('task_focus',dict(taskNumber=1)),action('start',5)]);ctx=task('context');assert ctx['status']=='in_progress' and ctx['version']==6 and ctx['nodes'][0]['status']=='ready' and ctx['nodes'][0]['checkpoint']['progress']['completed']==2,str(ctx['nodes'])
 for v in [5,6]:
  try:task('start',expected=v)
  except AssertionError as e:assert str(e),e
  else:raise AssertionError('duplicate start')
 assert task('context')==ctx
 print(mode,'OK',cwd,trace,flush=True);return trace
traces=[run(m) for m in sys.argv[1:]];assert all(t==traces[0] for t in traces)
