"""After observing the ranking gap, vary only ORT document batching."""
import json, subprocess
from pathlib import Path
import numpy as np
base=Path(__file__).resolve().parent
plan=json.loads((base/'runtime-plan.json').read_text())
docs=[x for k,b in plan if k=='qualityDocs' for x in b]
with open('single.json','x') as out:json.dump([['qualityDocs',[x]] for x in docs],out)
subprocess.run(['node',base/'runtime-node.mjs','ort','single.json','single.jsonl'],check=True)
def norm(x):return x/np.linalg.norm(x,axis=1,keepdims=True)
x=norm(np.array([json.loads(s)['vectors'][0] for s in Path('single.jsonl').read_text().splitlines()],dtype=np.float32).astype(float))
a=norm(np.load(base/'runtime-ort.npy',allow_pickle=False).astype(float))
ref=norm(np.load(base/'runtime-torch.npy',allow_pickle=False).astype(float))
gold=[set(q['gold']) for q in json.loads((base/'runtime-cases.json').read_text())['questions']]
assert x.shape==(60,1024) and np.isfinite(x).all()
ranks=np.argsort(-(a[:37]@x.T),kind='stable')[:,:15].tolist()
print(json.dumps(dict(cosBatch=(x*a[37:]).sum(1).tolist(),cosTorch=(x*ref[37:]).sum(1).tolist(),ranks=ranks,missed3=[i for i,(g,r) in enumerate(zip(gold,ranks)) if g-set(r[:3])],hits3=sum(len(g.intersection(r[:3])) for g,r in zip(gold,ranks)))))
