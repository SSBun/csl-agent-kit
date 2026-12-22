from pathlib import Path as P
import sys,json,os,stat,shutil,hashlib,collections
base=P('.csl-agent-kit/migrations/task-attachments-20261217'); prior=base.with_name('task-artifacts-20261217');root=P('.csl-agent-kit/tasks');tasks=root/'tasks'
mode=sys.argv[1];assert not sys.flags.optimize and mode in ('preview','apply','verify')
def safe(p):
    assert not p.is_symlink() and p.absolute()==p.resolve(),p
    return p
def sha(p):return hashlib.sha256(safe(p).read_bytes()).hexdigest()
def check(p,h,m):
    s=safe(p).lstat();assert stat.S_ISREG(s.st_mode) and stat.S_IMODE(s.st_mode)==m and sha(p)==h,p
source=prior/'manifest.jsonl';assert sha(source)=='51001e2ac064507d99bdb64f113fd10e01a7fd5f1ff5b4ddfa4c5104cf341211'
rows=list(map(json.loads,source.read_text().splitlines())); targets=set();added=[];counts=collections.Counter(); owners=set(); old=set()
for r in rows:
    p=P(r['来源']);d=P(r['目标']);kind=r['类型'];h=r['原摘要'];m=r['权限']
    if kind=='系统元数据':continue
    check(p,h,m);check(prior/'backup'/p.relative_to(root),h,m)
    if p.parts[2]=='artifacts':old.add(p)
    key=p.parts[3];home=tasks/key;record=safe(home/'task.json')
    if key not in owners:
        if record.exists():
            t=json.loads(record.read_text());assert t['id']==key and t['status'] in ('completed','historical')
        else:assert 'artifacts/'+key in safe(tasks/(key+'.md')).read_text()
        owners.add(key)
    if kind=='历史审查或快照':
        assert p==d and len(p.parts)==6
        if p.parent.name=='reviews':
            assert p.suffix=='.md';d=home/'evidence/reviews'/p.name;kind='旧审查'
        else:
            assert p.parent.name=='evidence' and p.name==h+'.json';d=home/'evidence'/p.name;kind='快照'
        r.update({'目标':str(d),'类型':kind,'引用':'历史引用保留，副本按原字节归档','操作':'补齐任务内副本'});added.append((p,d,h,m))
        if mode!='verify':assert not safe(d).exists(),d
    assert d.is_relative_to(home) and d.parts[4] in ('artifacts','evidence') and str(d).casefold() not in targets,d
    targets.add(str(d).casefold());counts[kind]+=1
    if mode=='verify' or kind not in ('旧审查','快照'):check(d,r['目标摘要'],m)
assert old=={x for x in (root/'artifacts').rglob('*') if safe(x).is_file() and x.name!='.DS_Store'}
assert len(old)==5591 and len(added)==540 and len(targets)==5608
manifest=base/'manifest.jsonl';data=''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in rows)
if mode=='preview':
    with manifest.open('x') as f:f.write(data)
assert safe(manifest).read_text()==data
summary={'旧树附件':len(old),'任务内文件':len(targets),'归属任务':len(owners),'本轮任务':len({p.parts[3] for p,d,h,m in added}),'本轮补齐':len(added),'分类':dict(counts),'清单摘要':sha(manifest),'说明':'原始任务记录、审查快照及历史导入清单按路径引用旧文件，原件保留。系统元数据三份不计入附件。','恢复':'在任务锁下逐项核对清单、备份和目标摘要及权限，仅撤销未变动的本轮新增副本。'}
if mode=='apply':
    for p,d,h,m in added:
        for folder in ('backup','staging'):
            q=safe(base/folder/d.relative_to(tasks));q.parent.mkdir(parents=True,exist_ok=True)
            with q.open('xb') as f:f.write(p.read_bytes())
            shutil.copystat(p,q);check(q,h,m)
    for p,d,h,m in added:
        q=base/'staging'/d.relative_to(tasks);check(p,h,m);check(q,h,m);safe(d).parent.mkdir(mode=0o700,parents=True,exist_ok=True);os.link(q,safe(d));q.unlink()
if mode!='preview':
    for p,d,h,m in added:
        check(p,h,m);check(d,h,m);check(base/'backup'/d.relative_to(tasks),h,m);assert not p.samefile(d)
    state=base/'state.json'
    if mode=='apply':
        with state.open('x') as f:json.dump(summary,f,ensure_ascii=False,indent=2)
    assert json.loads(state.read_text())==summary
print(mode,summary)
