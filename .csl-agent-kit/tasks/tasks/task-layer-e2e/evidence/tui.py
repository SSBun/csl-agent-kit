from pathlib import Path
exec((Path(__file__).parent/'host.py').read_text().split('def run(mode):')[0])
import pty,termios,fcntl,struct,select,time,re,signal
for mode in sys.argv[1:]:
 cwd=base/('tui-'+mode+'-'+uuid.uuid4().hex[:5]);cwd.mkdir();agent=cwd/'config';agent.mkdir();cfg=json.loads(next(base.glob('absent-*/config/models.json')).read_text());cfg['providers']['fixture']['baseUrl']=f'http://127.0.0.1:{server.server_port}/v1';(agent/'models.json').write_text(json.dumps(cfg))
 cmd=['node',str(cli),'tasks','--workspace',str(cwd)]
 def task(op,**data):
  p=subprocess.run(cmd+[op]+([] if op=='init' else ['task','sample']+(['-'] if data else [])),input=json.dumps(data),text=True,capture_output=True);assert not p.returncode,p.stderr;return json.loads(p.stdout)
 task('init');task('create',title='LayerSample',scope='Local',targets=[dict(id='t1',description='Inspect')],steps=[dict(id='scan',description='Scan')]);task('start',expected=1);task('pause',expected=2,reason='Requested')
 pi=['pi','--offline','--agent-dir',str(agent),'--no-mcp','-ne','-ns','-np','-nc','--no-themes','--provider','fixture','--model','local','--tools','bash,task_focus','--tui-mode','regular','-e',str(ext/'csl-task-session.ts')]
 if mode!='absent':pi+=['-e',str(ext/'csl-task-overlay.ts')]
 if mode=='panel':pi+=['-e',str(ext/'csl-panel.ts')]
 requests=[];actions=[('task_focus',{'taskNumber':1}),('bash',dict(command='echo \'{"expected":3}\' | '+shlex.join(cmd+['start','task','sample','-'])))]
 master,slave=pty.openpty();fcntl.ioctl(slave,termios.TIOCSWINSZ,struct.pack('HHHH',45,142,0,0));p=subprocess.Popen(pi,cwd=cwd,stdin=slave,stdout=slave,stderr=slave,start_new_session=True,env={**os.environ,'TERM':'xterm-256color','PI_CODING_AGENT_DIR':str(agent),'PI_OFFLINE':'1'});os.close(slave);raw=bytearray()
 def pump(sec):
  end=time.time()+sec
  while time.time()<end:
   if select.select([master],[],[],.1)[0]:
    try:b=os.read(master,65536)
    except OSError:break
    if not b:break
    raw.extend(b)
    if b'\x1b[6n' in b:os.write(master,b'\x1b[1;1R')
 def enter(s):os.write(master,s.encode());pump(.25);os.write(master,b'\r');pump(1)
 try:
  pump(2);enter('/task-focus sample');
  if b'Focused task: sample' not in raw:enter('')
  enter('resume T1');pump(2)
 finally:
  os.write(master,b'\x03');pump(.15);os.write(master,b'\x03');pump(.3)
  if p.poll() is None:p.terminate()
  p.wait(timeout=5);os.close(master)
  text=re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]','',raw.decode(errors='replace'));(cwd/'screen').write_text(text);(cwd/'req').write_text(json.dumps(requests,ensure_ascii=False));print(mode,cwd,len(requests),'title', 'LayerSample' in text,'marker','Ⅱ' in text,'idle','◌' in text,task('context')['status'],flush=True)
 assert len(requests)==3 and 'T1: task sample (paused)' in json.dumps(requests[0]['messages']) and 'does not authorize resumption' not in json.dumps(requests) and task('context')['status']=='in_progress'
 if mode=='panel':assert 'LayerSample' in text and 'Ⅱ' in text and '◌' in text
