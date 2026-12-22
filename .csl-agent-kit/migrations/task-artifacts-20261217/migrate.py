from pathlib import Path as P
from hashlib import sha256
import collections,json,os,re,shutil,stat,sys
base=P(__file__).resolve().parent
root=P('.csl-agent-kit/tasks'); old=root/'artifacts'; tasks=root/'tasks'
assert base.parent.parent==root.absolute().parent and not sys.flags.optimize
manifest=base/'manifest.jsonl'; phase=sys.argv[1]
assert phase in ('preview','apply','verify')
def safe(p):
    assert p.resolve()==p.absolute() and not p.is_symlink(),p
    return p
def info(p):
    s=safe(p).lstat(); assert stat.S_ISREG(s.st_mode)
    return (sha256(p.read_bytes()).hexdigest(),stat.S_IMODE(s.st_mode),s.st_size)
def encode(o): return json.dumps(o,ensure_ascii=False,separators=(',',':'))+'\n'
paths={}; owners={}; kinds=collections.Counter(); targets=set()
for parent in [old,*sorted(tasks.glob('*/artifacts'))]:
    for p in sorted(safe(parent).rglob('*')):
        if safe(p).is_dir(): continue
        parts=p.relative_to(parent).parts
        if p.name=='.DS_Store':
            paths[p]=(p,'系统元数据','系统');continue
        if parent!=old and (len(parts)!=1 or p.suffix=='.md' and p.parent.parent.name!='migration-analysis'):continue
        key=parts[0] if parent==old else parent.parent.name
        assert re.fullmatch('[a-z0-9]+(-[a-z0-9]+)*',key)
        home=tasks/key; rec=safe(home/'task.json'); legacy=safe(tasks/(key+'.md'))
        if key not in owners:
            if rec.exists():
                data=json.loads(rec.read_bytes()); assert data['id']==key and data['status'] in ('historical','completed'); owners[key]='结构化任务'
            else:
                assert legacy.is_file() and 'artifacts/'+key in legacy.read_text() and '](tasks/'+key+'.md)' in (root/'tasks.md').read_text(); owners[key]='旧版任务'
        rel=parts[1:] if parent==old else parts; group=rel[0]; name=p.name
        if group=='reviews' or (len(rel)==2 and group=='evidence' and re.fullmatch('[0-9a-f]{64}\\.json',name)):
            dest=p; kind='历史审查或快照'
        elif parent!=old and p.suffix=='.md':dest=p;kind='已就位'
        elif p.suffix=='.md' and (group in ('specs','discussions','plan.md') or group=='reports' and not name.startswith(('adversarial-review','task-review-')) or group=='evidence' and len(rel)==2 and name in ('report.md','protocol.md','rubric.md','supplement.md','assessment.md','authority-map.md','cli-resource-example.md','task-review-install-guide.md','pre-style-outline.md')):
            dest=home/'artifacts'/((p.parent.name+'-' if len(rel)>2 else '')+name);kind='阅读文档'
        else:
            dest=home/'evidence'/P(*(rel[1:] if group=='evidence' else rel));kind='辅助材料'
        if dest!=p:
            assert str(dest).casefold() not in targets,dest
            targets.add(str(dest).casefold());safe(dest)
            if phase=='preview':assert not dest.exists(),dest
        paths[p]=(dest,kind,owners[key])
links=[]; missing=[]
def migrate(p,dest,kind):
    raw=p.read_bytes()
    if kind!='阅读文档':return raw
    def fix(m):
        value=m[1]; url,sep,frag=value.partition('#')
        if not url or re.match(r'(?:[A-Za-z]+:|/|<)',url):return m[0]
        ref=P(os.path.normpath(p.parent/url))
        if ref in paths:actual=paths[ref][0]
        elif ref==old/'hard-review/evidence/extra':actual=tasks/'hard-review/evidence/extra'
        elif ref.exists():actual=ref
        else:
            missing.append([str(p),value]);return m[0]
        links.append((ref,actual))
        return ']('+os.path.relpath(actual,dest.parent)+sep+frag+')'
    text=raw.decode()
    if p.name=='authority-map.md':text=text.replace('本目录 `contract-before.md`','`../evidence/contract-before.md`')
    if p.parent.name=='evidence' and p.name=='report.md' and (p.parent/'bench.mjs').is_file():
        text=text.replace('本目录','`../evidence/` 目录')
    return re.sub(r'\]\(([^)\n]+)\)',fix,text).encode()
rows=[]
for p,(dest,kind,owner) in paths.items():
    h,mode,size=info(p); out=migrate(p,dest,kind); new=sha256(out).hexdigest()
    rows.append({'来源':str(p),'目标':str(dest),'归属':owner,'类型':kind,'字节':size,'权限':mode,'原摘要':h,'目标摘要':new,'引用':'保留原路径，调整副本链接或命令目录' if h!=new else '保留原路径及内容','操作':'原位保留' if p==dest else '独立副本'})
    kinds[kind]+=1
body=''.join(map(encode,rows));digest=sha256(body.encode()).hexdigest()
summary={'任务':len(owners),'分类':dict(kinds),'新增':len(targets),'相对链接':len(links),'调整文档':sum(r['原摘要']!=r['目标摘要'] for r in rows),'历史未解析链接':len(missing),'清单摘要':digest}
print(phase,summary,flush=True)
if phase=='preview':
    with manifest.open('x') as f:f.write(body)
    print('历史未解析链接',missing[:4]);sys.exit()
assert manifest.read_text()==body
if phase=='apply':
    for r in rows:
        p=P(r['来源']);dest=P(r['目标']);assert p==dest or not safe(dest).exists(),dest
    for r in rows:
        p=P(r['来源']);dest=P(r['目标']);backup=base/'backup'/p.relative_to(root)
        safe(backup).parent.mkdir(parents=True,exist_ok=True);assert not backup.exists()
        shutil.copy2(p,backup); assert info(backup)==(r['原摘要'],r['权限'],r['字节'])
        if dest==p:continue
        stage=base/'staging'/dest.relative_to(root);safe(stage).parent.mkdir(parents=True,exist_ok=True)
        with stage.open('xb') as f:f.write(migrate(p,dest,r['类型']))
        del links[summary['相对链接']:];del missing[summary['历史未解析链接']:]
        shutil.copystat(backup,stage);assert info(stage)[:2]==(r['目标摘要'],r['权限'])
    for r in rows:
        p=P(r['来源']);dest=P(r['目标']);assert info(p)==(r['原摘要'],r['权限'],r['字节'])
        if dest==p:continue
        stage=base/'staging'/dest.relative_to(root);safe(dest).parent.mkdir(parents=True,exist_ok=True,mode=0o700)
        os.link(stage,safe(dest));stage.unlink()
for r in rows:
    p=P(r['来源']);dest=P(r['目标']);assert info(p)==info(base/'backup'/p.relative_to(root))==(r['原摘要'],r['权限'],r['字节'])
    assert info(dest)[:2]==(r['目标摘要'],r['权限']),dest
for src,dst in links:assert src.exists() and dst.exists()
if phase=='apply':
    with (base/'state.json').open('x') as f:f.write(encode({**summary,'结果':'清单内所有源、备份、目标的内容及权限已核对。旧记录依赖原路径，原件原位保留。','恢复':'仅在停止写入并核实清单、目标摘要和权限没有变化时撤销新增副本。保留变动文件及原件。','未解析':missing}))
print('已验证',len(rows))
