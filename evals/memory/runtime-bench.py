"""Reproduce from a private runtime directory. No access to the user's Memory store."""
import hashlib, json, math, os, subprocess, sys, time
from pathlib import Path
import numpy as np

here = Path(__file__).resolve().parent
cases = json.loads((here/'runtime-cases.json').read_text())
queries = cases['questions']
arms = ['torch','llama','ort','mlx']
files = {'torch':'hf/model.safetensors','mlx':'hf/model.safetensors','llama':'model.gguf','ort':'ort/onnx/model_int8.onnx'}

def digest(path):
    with open(path,'rb') as src:
        return hashlib.file_digest(src,'sha256').hexdigest()

def freeze():
    from tokenizers import Tokenizer
    tokenizer = Tokenizer.from_file('hf/tokenizer.json')
    def tokens(text,limit=1024): return tokenizer.encode(text,add_special_tokens=False).ids[:limit-1]+[151643]
    docs = list(map(tokens,cases['docs']))
    qs = [tokens(cases['task']+q['text']) for q in queries]
    plan = [('cold',[qs[0]])] + [('warmup',[x]) for x in qs[1:4]]
    plan += [('qualityQuery',[x]) for x in qs]
    plan += [('qualityDocs',docs[i:i+16]) for i in range(0,len(docs),16)]
    for r in range(3):
        for count in [[4,16,64],[16,64,4],[64,4,16]][r]:
            for i in range(0,count,16):
                plan.append((f'batch{count}',[docs[(r*11+i+j)%len(docs)] for j in range(min(count,16))]))
        for length in [256,1024]:
            plan.append((f'long{length}',[tokens(('Memory storage policy '+str(r)+' 记忆存储。')*200,length)[:length]]))
    with open(here/'runtime-plan.json','x') as f: json.dump(plan,f,separators=(',',':'))
    lock = {'weights':{a:digest(p) for a,p in files.items()},'tokenizer':digest('hf/tokenizer.json'),'source':{p:digest(here/p) for p in ['runtime-cases.js','runtime-cases.json','runtime-plan.json','runtime-node.mjs','runtime-python.py','runtime-bench.py','runtime-design.json']}}
    with open(here/'runtime-lock.json','x') as f: json.dump(lock,f,indent=2)

def collect():
    # Rotate fresh processes; no retries. First round saves the quality vectors.
    for r in range(3):
        for arm in arms[r:]+arms[:r]:
            tag = f'{r}-{arm}'
            raw = Path(tag+'.jsonl')
            if raw.exists(): raise FileExistsError(raw)
            cmd = (['node',here/'runtime-node.mjs'] if arm in ('llama','ort') else [os.environ['TORCH'] if arm=='torch' else 'env/bin/python',here/'runtime-python.py'])
            begin = time.monotonic()
            with open(tag+'.log','x') as log:
                p=subprocess.run(cmd+[arm,here/'runtime-plan.json',raw],stdout=log,stderr=subprocess.STDOUT,timeout=420)
            print(tag,p.returncode,round(time.monotonic()-begin,2),flush=True)
            if p.returncode: continue
            rows=[json.loads(s) for s in raw.read_text().splitlines()]
            assert [x['name'] for x in rows]==[x[0] for x in plan]
            v=np.array([v for row in rows for v in row.pop('vectors',[])],dtype=np.float32)
            assert v.shape==(len(queries)+len(cases['docs']),1024) and np.isfinite(v).all() and np.all(np.linalg.norm(v,axis=1)>0)
            if not r:
                with open(here/f'runtime-{arm}.npy','xb') as dest: np.save(dest,v,allow_pickle=False)
            with open(here/'runtime-raw.jsonl','a') as out:print(json.dumps(dict(r=r,arm=arm,rows=rows)),file=out)

def pct(v,p=.5): return round(float(sorted(v)[math.ceil(len(v)*p)-1]),4)
def score():
    archive=[json.loads(x) for x in (here/'runtime-raw.jsonl').read_text().splitlines()]
    assert len(archive)==12
    result={}
    for arm in arms:
        runs=[x for x in archive if x['arm']==arm]
        assert [x['r'] for x in runs]==[0,1,2]
        for run in runs: assert [x['name'] for x in run['rows']]==[x[0] for x in plan]
        rows=[x for run in runs for x in run['rows']]
        def ms(name):return [x['ms'] for x in rows if x['name']==name]
        cold=[x['ms']+x['load'] for x in rows if x['name']=='cold']
        a=result[arm]=dict(device=rows[0]['device'],weightSHA256=lock['weights'][arm],coldMs=list(map(lambda x:round(x,2),cold)),rssMiB=pct([max(x['rss'] for x in run['rows'])/2**20 for run in runs]))
        for key in ['qualityQuery','long256','long1024']:
            a[key]=[pct(ms(key)),pct(ms(key),.95)]
        for n in [4,16,64]:
            arr=ms('batch'+str(n));k=max(1,n//16)
            a['docsPerSecond'+str(n)]=pct([n*1000/sum(arr[i:i+k]) for i in range(0,len(arr),k)])
        v=np.load(here/f'runtime-{arm}.npy',allow_pickle=False).astype(np.float64)
        assert v.shape==(len(queries)+len(cases['docs']),1024)
        v/=np.linalg.norm(v,axis=1,keepdims=True)
        sims=v[:len(queries)]@v[len(queries):].T
        ranks=np.argsort(-sims,kind='stable')
        if arm=='torch': ref=v; original=ranks
        cos=(v*ref).sum(1)
        a.update(meanCos=round(float(cos.mean()),6),minCos=round(float(cos.min()),6),overlap15=round(float(np.mean([len(set(x[:15])&set(y[:15]))/15 for x,y in zip(ranks,original)])),4))
        a['sources']=sum(len(q['gold']) for q in queries)
        for n in [1,3,15]:
            hits=[len(set(q['gold'])&set(rank[:n])) for q,rank in zip(queries,ranks)]
            a[f'hits{n}']=sum(hits)
            a[f'complete{n}']=sum(h==len(q['gold']) for h,q in zip(hits,queries))
        a['missed15']=[i for i,(q,rank) in enumerate(zip(queries,ranks)) if set(q['gold'])-set(rank[:15])]
    print(json.dumps(result,indent=2))

if sys.argv[1]=='freeze': freeze()
else:
    lock=json.loads((here/'runtime-lock.json').read_text())
    for name,h in lock['source'].items(): assert digest(here/name)==h,name
    plan=json.loads((here/'runtime-plan.json').read_text())
    if sys.argv[1]=='collect':
        for a,p in files.items(): assert digest(p)==lock['weights'][a]
        if (here/'runtime-raw.jsonl').exists():raise FileExistsError('existing observations')
        collect()
    elif sys.argv[1]=='score': score()
    else: raise ValueError(sys.argv[1])
