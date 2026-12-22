import csv,json,re,hashlib,collections
from pathlib import Path
root=Path(__file__).parent
preview={k:(i,p,n) for k,i,p,n in (x.split() for x in (root/'preview.log').read_text().splitlines())}
annotations=dict(x.split() for x in (root/'labels.txt').read_text().splitlines())
assert len(annotations)==len(preview)==96 and annotations.keys()==preview.keys()
read=lambda k:json.loads((root/(k+'.json')).read_text())
def write(name,rows):
 with (root/name).open('w') as f:
  w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
def truth(k):
 bits=k.split('-')[0][-2:];return {c for c,b in zip('ab',bits) if b=='1'}
claims=[];runs={};stats=collections.Counter()
for k in sorted(preview):
 r=read(k);assert preview[k]==(r['input'],hashlib.sha256(r['prompt'].encode()).hexdigest(),','.join(r['tools']))
 assert r['id']==k and r['model']=='opencode-go/deepseek-v4.1-flash'
 seen={x[1]['file'] for x in r['trace'] if x[0]=='read' and x[2]};full=all(n+'.mjs' in seen for n in ['settings','api','adapter','logic'])
 stats['full']+=int(full);stats['tokens']+=r['tokens'];stats['calls']+=r['calls'];stats['usd']+=r['usd']
 invalid=bool(r.get('error'));labels=annotations[k];assert invalid==(labels=='!')
 findings=[] if invalid else json.loads(r['text'])['findings'];codes=[] if labels in ['-','!'] else labels.split(',');assert len(findings)==len(codes),k
 v=None;decisions={}
 if k[-1]!='D' and findings:
  v=read('verify-'+k);assert json.loads(v['input'])['findings']==findings
  decisions={x['id']:x['verdict'] for x in v.get('rows',[])};stats['verify']+=1;stats['vtokens']+=v.get('tokens') or 0;stats['vusd']+=v.get('usd') or 0
 raw=set();kept=set();pending=invalid
 for item,code in zip(findings,codes):
  assert set(code)<=set('abxyz')
  if not full:assert not set(code)&truth(k),k
  raw.update(code);verdict=decisions.get(item['id'],'pending' if v else 'none')
  if verdict=='keep':kept.update(code)
  if verdict in ['uncertain','pending']:pending=True
  claims.append(dict(id=k,claim=item['id'],code=code,valid=int(set(code)<=truth(k)),verdict=verdict))
 if invalid and k[-1] in 'GH':runs[k,'audit']=(set(),True,r['tokens'],r['usd'],r['calls'])
 for verify in [False,True]:
  if verify and k[-1]=='D':continue
  runs[k,verify]=(kept if verify else raw,(pending if verify else invalid) or not full,r['tokens']+((v.get('tokens') or 0) if verify and v else 0),r['usd']+((v.get('usd') or 0) if verify and v else 0),r['calls']+int(bool(verify and v)))
audits=dict(x.split() for x in (root/'audit-labels.txt').read_text().splitlines())
assert set(audits)=={k for k in annotations if k[-1] in 'GH' and annotations[k]!='!'}
for k,labels in audits.items():
 a=read('audit-'+k);r=read(k);assert json.loads(a['input'])['draft']==json.loads(r['text'])
 assert (labels=='!')==bool(a.get('error'))
 codes=[] if labels in ('-','!') else labels.split(',');assert len(codes)==len(a.get('rows',[])),k
 runs[k,'audit']=(set(''.join(codes)),labels=='!',(a.get('tokens') or 0)+r['tokens'],(a.get('usd') or 0)+r['usd'],1+r['calls'])
 stats['audit_tokens']+=a.get('tokens') or 0;stats['audit_usd']+=a.get('usd') or 0
write('claims.csv',claims);print(stats)
results=[]
for name in ['D','G','H','G+V','H+V','GH','GH+V','GG','G+R','H+R']:
 for key in sorted({k[:-1] for k in preview}):
  if name=='GG' and key[-1]=='2':continue
  ids=[key+c for c in name.split('+')[0]] if name!='GG' else [key+'G',key[:-1]+'2G']
  parts=[runs[k,'audit' if name.endswith('+R') else '+V' in name] for k in ids];got=set.union(*(p[0] for p in parts));expected=truth(key);pending=any(p[1] for p in parts)
  results.append(dict(plan=name,case=key,expected=''.join(sorted(expected)),got=''.join(sorted(got)),hits=len(got&expected),fp=len(got-expected),invalid=int(pending),both=int(len(expected)==2 and expected<=got),exact=int(not pending and got==expected),tokens=sum(p[2] for p in parts),usd=sum(p[3] for p in parts),calls=sum(p[4] for p in parts)))
 rows=[x for x in results if x['plan']==name];print(name,{f:round(sum(x[f] for x in rows),6) for f in list(rows[0])[4:]},'errors',[(x['case'],x['got']) for x in rows if not x['exact']])
write('scores.csv',results)
for a in 'GH':print(a,collections.Counter((r['valid'],r['verdict']) for r in claims if r['id'][-1]==a))
