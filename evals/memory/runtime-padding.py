"""Post-hoc MLX padding sensitivity. Original dataset and failed attempts remain untouched."""
import hashlib, json, shutil, subprocess, sys, tempfile
from pathlib import Path
import numpy as np

base=Path(__file__).resolve().parent
plan=base/'runtime-plan.json'
original=base/'runtime-python.py'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
left=['[151643]*(n-len(x))+x','[0]*(n-len(x))+[1]*len(x)']
right=['x+[151643]*(n-len(x))','[1]*len(x)+[0]*(n-len(x))']

def probe():
    import mlx.core as mx
    from mlx_embeddings import load
    m,_=load('./hf')
    batches=[x for k,x in json.loads(plan.read_text()) if k=='qualityDocs']
    for i,b in enumerate(batches):
        n=max(map(len,b))
        for side in ['left','right']:
            ids=[]; masks=[]
            for x in b:
                pad=[151643]*(n-len(x));mask=[0]*len(pad);ones=[1]*len(x)
                ids.append(pad+x if side=='left' else x+pad)
                masks.append(mask+ones if side=='left' else ones+mask)
            v=m(mx.array(ids),attention_mask=mx.array(masks)).text_embeds.astype(mx.float32)
            print(json.dumps(dict(batch=i,side=side,invalid=np.where(~np.isfinite(np.asarray(v)).all(1))[0].tolist(),lengths=list(map(len,b)))))

def collect():
    source=original.read_text()
    for a,b in zip(left,right):
        assert source.count(a)==1
        source=source.replace(a,b)
    with open('right.py','x') as out:out.write(source)
    for r in range(3):
        raw=Path(f'{r}-right.jsonl')
        subprocess.run([sys.executable,'right.py','mlx',plan,raw],check=True)
        rows=[json.loads(x) for x in raw.read_text().splitlines()]
        assert [x['name'] for x in rows]==[k for k,_ in json.loads(plan.read_text())]
        v=np.array([v for row in rows for v in row.pop('vectors',[])],dtype=np.float32)
        assert v.shape==(97,1024) and np.isfinite(v).all() and np.all(np.linalg.norm(v,axis=1)>0)
        if not r:
            with open(base/'runtime-mlx-right.npy','xb') as out:np.save(out,v,allow_pickle=False)
        with open(base/'runtime-right.jsonl','a') as out:print(json.dumps(dict(r=r,arm='mlx',rows=rows)),file=out)

def score():
    lock=json.loads((base/'runtime-lock.json').read_text())
    with tempfile.TemporaryDirectory() as d:
        folder=Path(d)
        for name in list(lock['source'])+['runtime-lock.json']:
            shutil.copyfile(base/name,folder/name)
        for arm in ['llama','ort','torch','mlx']:
            name='mlx-right' if arm=='mlx' else arm
            shutil.copyfile(base/f'runtime-{name}.npy',folder/f'runtime-{arm}.npy')
        data=(base/'runtime-raw.jsonl').read_text()+(base/'runtime-right.jsonl').read_text()
        (folder/'runtime-raw.jsonl').write_text(data)
        subprocess.run([sys.executable,folder/'runtime-bench.py','score'],check=True)

if __name__=='__main__':
    if sys.argv[1]=='freeze':
        with open(base/'runtime-padding-lock.json','x') as f:json.dump({'script':sha(Path(__file__)),'original':sha(base/'runtime-lock.json'),'change':'仅 MLX 改右填充，原批次与评分不变。单独三次新进程。'},f,ensure_ascii=False)
    else:
        lock=json.loads((base/'runtime-padding-lock.json').read_text())
        assert sha(Path(__file__))==lock['script'] and sha(base/'runtime-lock.json')==lock['original']
        {'probe':probe,'collect':collect,'score':score}[sys.argv[1]]()
