import csv, hashlib, json, statistics, collections
from pathlib import Path
root=Path(__file__).resolve().parent
preview={k:(i,p,t) for k,i,p,t in (line.split() for line in (root/'paired.log').read_text().splitlines())}
assert len(preview)==96 and sorted((root/'paired.log').read_text().splitlines())==sorted((root/'../../flash-multipass/evidence/preview.log').read_text().splitlines())
labels=dict(line.split() for line in (root/'labels.txt').read_text().splitlines())
seen=set(); sessions=set(); rows=[]
def read(b,k,retry=False):
 name=('retry-' if retry else '')+str(b)+'-'+k
 r=json.loads((root/(name+'.json')).read_text());seen.add(name)
 assert r['sessionId'] not in sessions;sessions.add(r['sessionId'])
 assert r['model']=='opencode-go/deepseek-v4.1-flash' and r['id']==k
 assert r['parent']==(b if retry else None) and r['budget']==(max(8192,b) if retry else b)
 assert preview[k]==(r['input'],hashlib.sha256(r['prompt'].encode()).hexdigest(),','.join(r['tools']))
 label=labels[name];assert (label=='!')==bool(r.get('error'))
 if label!='!':
  assert {'logic.mjs','api.mjs','adapter.mjs','settings.mjs'}<={x[1]['file'] for x in r['trace'] if x[0]=='read' and x[2]}
  assert len(json.loads(r['text'])['findings'])==(0 if label=='-' else len(label.split(','))),name
 r['got']=set(label)&set('abxyz');return r
for b in (2300,4096,8192,16384):
 for k in sorted(preview):
  if not k.endswith('G'):continue
  exp={x for x,v in zip('ab',k.split('-')[0][-2:]) if v=='1'};attempts=[read(b,k)]
  for stage in ['first','policy']:
   if stage=='policy' and attempts[0].get('error'):attempts.append(read(b,k[:-1]+'H',True))
   r=attempts[-1];got=r['got'];valid=int(not r.get('error'))
   rows.append(dict(budget=b,stage=stage,id=k,valid=valid,exact=valid*int(got==exp),hits=len(got&exp),fp=len(got-exp),both=int(len(exp)==2 and got==exp),error=r.get('error',''),**{f:sum(a[f] for a in attempts) for f in ('ms','calls','tokens','usd')}))
 for stage in ['first','policy']:
  s=[x for x in rows if x['budget']==b and x['stage']==stage];assert len(s)==32
  print(b,stage,*(round(sum(x[f] for x in s),6) for f in 'valid exact hits fp both calls tokens usd'.split()),round(statistics.mean(x['ms'] for x in s)/1000,2),collections.Counter(x['error'] for x in s if x['error']),[x['id'] for x in s if x['valid'] and not x['exact']])
assert seen==set(labels)=={f.stem for f in root.glob('*.json')}
with (root/'scores.csv').open('w') as f:
 w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
