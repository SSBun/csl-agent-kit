"""Supplementary balanced run after overlap in original and padding diagnosis."""
import hashlib, json, os, subprocess, sys, time
from pathlib import Path
import numpy as np
base=Path(__file__).resolve().parent
plan=base/'runtime-plan.json'
lock=json.loads((base/'runtime-lock.json').read_text())
order=['torch','llama','ort','mlx']

def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
paths=[Path(__file__),base/'runtime-lock.json',base/'runtime-padding.py',Path('right.py')]
manifest=base/'runtime-serial-lock.json'
if sys.argv[1]=='freeze':
    with manifest.open('x') as f:json.dump({p.name:sha(p) for p in paths},f,indent=2)
    sys.exit()
assert json.loads(manifest.read_text())=={p.name:sha(p) for p in paths}
for name,h in lock['source'].items():assert sha(base/name)==h
with (base/'runtime-serial.jsonl').open('x') as log:
    for r in range(4):
        for arm in order[r:]+order[:r]:
            tag=f'serial-{r}-{arm}'
            raw=Path(tag+'.jsonl')
            cmd={'torch':[os.environ['TORCH'],base/'runtime-python.py'],'mlx':[sys.executable,'right.py']}.get(arm,['node',base/'runtime-node.mjs'])
            start=time.time()
            with open(tag+'.log','x') as f:subprocess.run(cmd+[arm,plan,raw],stdout=f,stderr=subprocess.STDOUT,check=True,timeout=420)
            end=time.time()
            rows=[json.loads(x) for x in raw.read_text().splitlines()]
            assert [x['name'] for x in rows]==[k for k,_ in json.loads(plan.read_text())]
            v=np.array([x for row in rows for x in row.pop('vectors',[])],dtype=np.float32)
            ref=np.load(base/('runtime-'+('mlx-right' if arm=='mlx' else arm)+'.npy'),allow_pickle=False)
            assert v.shape==ref.shape and np.isfinite(v).all() and np.all(np.linalg.norm(v,axis=1)>0)
            v=v.astype(np.float64);v/=np.linalg.norm(v,axis=1,keepdims=True)
            ranks=np.argsort(-(v[:37]@v[37:].T),kind='stable')[:,:15].tolist()
            print(json.dumps(dict(r=r,arm=arm,start=start,end=end,rows=rows,ranks=ranks)),file=log,flush=True)
            print(tag,round(end-start,2),flush=True)
