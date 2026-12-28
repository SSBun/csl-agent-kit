import json,subprocess as sp,tempfile,time,pathlib
P=pathlib.Path; root=P.cwd(); out=P(__file__).parent; tmp=P(tempfile.mkdtemp()); ref=root/'skills/meta/task/references'; ops=(ref/'operations.md').read_text(); base=ops.split('## Progress tracking')[1].split('## Task record')[0]+(ref/'checkpoints.md').read_text()
extra='''Before finalizing each step, ask whether part can be verified as complete while the step remains unfinished. Identify units, completion criteria, evidence and available totals. Derive inclusive ranges and count enumerated inputs deterministically. Split by changes in objective, procedure, dependencies or acceptance, keeping repetitions together. Comparable verified units imply count even for scripts and unknown totals. Distinct verifiable stages imply milestone. Findings without a stable measure imply open. Opaque waits and indivisible operations need no tracking. Reassess after discovery and revise when totals become known. Count only distinct verified outcomes, excluding duplicates and unresolved attempts.'''
cases=['修改单个按钮文案','逐个核验编号17536到17635（含两端）的账号，每条写入结果','逐页同步订单，接口只有下一页游标，每笔订单单独落库','等待一个没有中间输出的构建退出','用一个脚本转换80份文件，每份完成后写入清单','在同一个发布步骤内依次通过格式、兼容性、签名三道独立关卡，分别留证','持续调查偶发崩溃，随时记录可复现的新发现，无法预设阶段和可比较的单位','扫描结果尚未返回，准备逐条修复扫描发现的缺陷，每条单独复核']
expected=[(None,None),('count',100),('count',None),(None,None),('count',80),('milestone',3),('open',None),('count',None)]
def cli(*args,data=None):
 cmd=['node',str(root/'bin/csl-agent-kit.js'),'tasks','--workspace',str(tmp),*args]+(['-'] if data!=None else [])
 s=sp.check_output(cmd,input=json.dumps(data),text=True);return json.loads(s)
cli('init')
def ask(label,q):
 time.sleep(2.1); s=sp.check_output(['pi','-ne','-ns','-nc','-nt','--no-mcp','--no-session','--provider','magpie','--model','opencode-go/deepseek-v4.1-flash','--thinking','low','--system-prompt',base+'\n'+variant+'\nReturn only the requested JSON, no commentary.','-p',q],cwd=tmp,text=True,timeout=90); (out/(tag+label+'.json')).write_text(s);return json.loads(s.strip().removeprefix('```json').removesuffix('```'))
for tag,variant in [('baseline',''),('candidate',extra)]:
 plans=ask('plans','为以下独立任务分别规划核心操作，外围准备和收尾已由宿主负责。返回 {"plans":[[step,...],...]}，按输入顺序。每个 step 仅含 id (lowercase slug), description 和适用时的 tracking。'+json.dumps(cases,ensure_ascii=False))['plans']; assert len(plans)==8
 rows=[]
 for i,steps in enumerate(plans):
  key=tag+'-'+str(i);task=('task',key);cli('create',*task,data=dict(title=cases[i],scope='fixture',targets=[dict(id='check',description=cases[i])],steps=steps));ctx=cli('context',*task); tr=ctx['steps'][0].get('tracking',{});actual=(tr.get('mode'),len(tr['milestones']) if 'milestones' in tr else tr.get('total'));rows.append(len(steps)==1 and actual==expected[i]);print(key,actual,rows[-1],flush=True)
  if i==1:batch=task
 new=ask('revision','扫描已完成，发现缺陷 ID 为 A,B,C,D,E。返回当前修复计划 {"steps":[step,...]}，step 字段 id, description, 可选 tracking。旧计划 '+json.dumps(steps))['steps'];cli('revise',*task,data=dict(expected=ctx['version'],steps=new));new=cli('context',*task)['steps'];rows.append(len(new)==1 and new[0].get('tracking',{}).get('total')==5)
 ctx=cli('context',*batch);node=ctx['steps'][0]['id'];cli('start',*batch,data=dict(expected=ctx['version']));cli('node',*batch,data=dict(expected=2,nodeId=node,status='in_progress'));seen=[]
 for j,event in enumerate(['17536、17537 已核验，17537 重复入库，17538 超时','17538 重试核验成功，17539 已核验，17540 仍待确认']):
  ctx=cli('context',*batch);payload=ask('event'+str(j),'当前正在执行，收到新的持久化结果：'+event+'。决定此时的 Task 操作。若提交 checkpoint，直接返回包含 progress,summary,evidence:{observed},resume 的 JSON，宿主补齐版本及标识。无操作返回 {}。节点 '+json.dumps(ctx['nodes'][0],ensure_ascii=False));
  if payload:cli('checkpoint',*batch,data={**payload,'expected':ctx['version'],'planRevision':ctx['planRevision'],'generation':ctx['checkpointGeneration'],'nodeId':node,'checkpointId':'event-'+str(j)})
  c=cli('context',*batch)['nodes'][0].get('checkpoint',{});seen.append(c);rows.append(c.get('progress',{}).get('completed')==2+j*2 and c['progress'].get('total')==100)
 (out/(tag+'-result.json')).write_text(json.dumps(dict(scores=rows,checkpoints=seen,revision=new),ensure_ascii=False,indent=2));print(tag,rows,flush=True)
