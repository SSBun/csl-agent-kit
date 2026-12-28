import json,csv,sys,hashlib
from pathlib import Path
root=Path(__file__).parent
stage=sys.argv[1]
assert stage in ('screen','confirm','replay')
preview={k:(i,p,t) for k,i,p,t in (line.split() for line in (root/(stage+'.preview')).read_text().splitlines())}
labels=dict(line.split() for line in (root/(stage+'.labels')).read_text().splitlines())
assert set(labels)==set(preview)
rows=[]
for k in sorted(labels):
 d=json.loads((root/(k+'.json')).read_text());arm=k[-1];bad=k[1]=='0';verdict=labels[k]
 assert d['id']==k and (d['input'],hashlib.sha256(d['prompt'].encode()).hexdigest(),','.join(d['tools']))==preview[k]
 assert d['model']=='codex/gpt-5.6-luna'
 seen={x[1]['file'] for x in d['trace'] if x[0]=='read' and x[2]};full={'api.mjs','settings.mjs','logic.mjs','adapter.mjs'}<=seen
 if stage=='replay':
  bad=k[1]=='1'
  modules='api queue session runner tickets clock policy lifecycle finish' if k[0]=='q' else 'api items input output catalog channel voucher select'
  full=all(name+'.mjs' in seen for name in modules.split())
 assert verdict in ('hit','safe','miss','fp','invalid','unsupported','extra')
 assert bool(d.get('error'))==(verdict=='invalid')
 if verdict in ('hit','safe','extra'):assert full and bad==(verdict!='safe')
 if arm!='A' and not d.get('error'):
  x=json.loads(d['text']);assert (len(x['findings'])>0)==(verdict in ('hit','fp','extra','unsupported')),(k,x['outcome'])
 rows.append(dict(id=k,arm=arm,verdict=verdict,bad=int(bad),full=int(full),hit=int(verdict in ('hit','extra')),fp=int(verdict in ('fp','extra')),invalid=int(verdict=='invalid'),correct=int(verdict in ('hit','safe')),calls=d['calls'],tokens=d['tokens'],usd=d['usd'],ms=d['ms'],preload=len(d['preloaded']),tools=len(d['trace'])-len(d['preloaded'])))
with (root/(stage+'.csv')).open('w') as f:
 w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
ranks=[]
for arm in sorted(set(r['arm'] for r in rows)):
 rr=[r for r in rows if r['arm']==arm];s={k:sum(r[k] for r in rr) for k in list(rr[0])[3:]};pairs=sum(r['correct'] and labels[r['id'][0]+('0' if stage=='replay' else '1')+r['id'][2:]]=='safe' for r in rr if r['bad']);print(arm,'pairs',pairs,s,'avg',round(s['ms']/len(rr)/1000,2));
 if arm not in 'AD':ranks.append((-pairs,-s['hit'],-s['correct'],s['tokens'],arm))
if stage=='screen':print('AD'+''.join(v[-1] for v in sorted(ranks)[:2]))
