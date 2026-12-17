"""Publish rank and cosine observations instead of large, model-specific tensor caches."""
import json,math,sys,hashlib
from pathlib import Path
base=Path(__file__).resolve().parent
source=base/'runtime-ranks.json'
arms=['torch','llama','ort','mlx']
if sys.argv[1]=='extract':
    import numpy as np
    data={}
    for arm in arms:
        name='mlx-right' if arm=='mlx' else arm
        path=base/f'runtime-{name}.npy'
        x=np.load(path,allow_pickle=False).astype(float)
        assert x.shape==(97,1024) and np.isfinite(x).all()
        x/=np.linalg.norm(x,axis=1,keepdims=True)
        if arm=='torch':ref=x
        data[arm]=dict(sha256=hashlib.sha256(path.read_bytes()).hexdigest(),cos=[float(a@b) for a,b in zip(x,ref)],ranks=[sorted(range(60),key=lambda i:-float(q@x[37+i]))[:15] for q in x[:37]])
    with source.open('x') as f:json.dump(data,f)
else:
    data=json.loads(source.read_text())
    scores=json.loads((base/'runtime-score.json').read_text())
    gold=[set(q['gold']) for q in json.loads((base/'runtime-cases.json').read_text())['questions']]
    rows=[json.loads(s) for name in ['raw','right'] for s in (base/f'runtime-{name}.jsonl').read_text().splitlines()]
    def pct(v,p=.5):return round(sorted(v)[math.ceil(p*len(v))-1],4)
    for a in arms:
        x=data[a];s=scores[a];ranks=x['ranks'];cs=x['cos']
        assert len(cs)==97 and len(ranks)==len(gold)==37
        assert s['meanCos']==round(sum(cs)/len(cs),6) and s['minCos']==round(min(cs),6)
        assert s['overlap15']==round(sum(len(set(u)&set(v)) for u,v in zip(ranks,data['torch']['ranks']))/555,4)
        for k in [1,3,15]:
            h=[len(g.intersection(rank[:k])) for g,rank in zip(gold,ranks)]
            assert s[f'hits{k}']==sum(h) and s[f'complete{k}']==sum(i==len(g) for i,g in zip(h,gold))
        trials=[row['rows'] for row in rows if row['arm']==a]
        assert len(trials)==3 and all(len(t)==69 for t in trials)
        assert s['rssMiB']==pct([max(x['rss'] for x in t)/2**20 for t in trials])
        assert s['coldMs']==[round(t[0]['load']+t[0]['ms'],2) for t in trials]
        for key in ['qualityQuery','long256','long1024','batch4','batch16','batch64']:
            v=[x['ms'] for t in trials for x in t if x['name']==key]
            if key.startswith('batch'):
                n=int(key[5:]);k=max(1,n//16)
                assert s['docsPerSecond'+str(n)]==pct([1000*n/sum(v[i:i+k]) for i in range(0,len(v),k)])
            else:assert s[key]==[pct(v),pct(v,.95)]
    print('rank, cosine and timing replay OK')
