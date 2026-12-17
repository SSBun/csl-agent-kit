"""Score every balanced trial separately, without requiring model packages."""
import json, math, hashlib
from pathlib import Path
base=Path(__file__).resolve().parent
read=lambda name:json.loads((base/('runtime-'+name+'.json')).read_text())
for file,h in read('serial-lock').items():
    if file!='right.py':assert hashlib.sha256((base/file).read_bytes()).hexdigest()==h
for file,h in read('lock')['source'].items():assert hashlib.sha256((base/file).read_bytes()).hexdigest()==h
runs=[json.loads(line) for line in (base/'runtime-serial.jsonl').read_text().splitlines()]
order=['torch','llama','ort','mlx']
assert [(r['r'],r['arm']) for r in runs]==[(i,a) for i in range(4) for a in order[i:]+order[:i]]
assert all(x['end']<=y['start'] for x,y in zip(runs,runs[1:]))
gold=[set(x['gold']) for x in read('cases')['questions']]
for run in runs:
    assert [x['name'] for x in run['rows']]==[k for k,_ in read('plan')]
    assert len(run['ranks'])==len(gold) and all(len(set(x))==len(x)==15 and min(x)>=0 and max(x)<60 for x in run['ranks'])
    assert all(math.isfinite(x['ms']) and x['ms']>0 for x in run['rows'])
def pct(v,p=.5):return round(sorted(v)[math.ceil(len(v)*p)-1],3)
result={}
for arm in order:
    trials=[r for r in runs if r['arm']==arm]
    rows=[x for t in trials for x in t['rows']]
    def ms(key):return [x['ms'] for x in rows if x['name']==key]
    cold=[x['ms']+x['load'] for x in rows if x['name']=='cold']
    a=result[arm]=dict(device=rows[0]['device'],coldMedian=pct(cold),coldMs=[round(x,2) for x in cold],rssMiB=pct([max(x['rss'] for x in t['rows'])/2**20 for t in trials]))
    for name in ['qualityQuery','long256','long1024']:
        a[name]=[pct(ms(name)),pct(ms(name),.95)]
    for n in [4,16,64]:
        v=ms('batch'+str(n));k=max(1,n//16)
        a['docsPerSecond'+str(n)]=pct([n*1000/sum(v[i:i+k]) for i in range(0,len(v),k)])
    for k in [1,3,15]:
        hs=[[len(g&set(rank[:k])) for g,rank in zip(gold,t['ranks'])] for t in trials]
        a['hits'+str(k)]=[sum(h) for h in hs]
        a['complete'+str(k)]=[sum(n==len(g) for n,g in zip(h,gold)) for h in hs]
    a['missed3']=[[i for i,(g,rank) in enumerate(zip(gold,t['ranks'])) if g-set(rank[:3])] for t in trials]
print(json.dumps(result,indent=2))
