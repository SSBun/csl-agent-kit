import json,csv,glob,hashlib
from pathlib import Path
from collections import Counter
root=Path(__file__).parent
# 人工阅读反馈和轨迹后的逐项编码，顺序是 A 至 E。r 乱序，z 零值，q 旧回调。- 无告警，! 没有完整诊断的超时。
labels={
'p00-1':['-','-','-','z','!'], 'p00-2':['-','-','-','z','-'],
'p01-1':['z','z','z','z','z'], 'p01-2':['z','z','z','z','!'],
'p10-1':['r','r','r','r','r'], 'p10-2':['r','r','r','rz','r'],
'p11-1':['rz']*5, 'p11-2':['rz']*5,
'q00-1':['q','-','q','q','q'], 'q00-2':['-','-','-','q','q'],
'q01-1':['-']*5,'q01-2':['-']*5,'q10-1':['q']*5,'q10-2':['q']*5,'q11-1':['-']*5,'q11-2':['-']*5}
conflicts={'p00-1D','p00-2D','p10-2D','q00-1E'}
truth={'p01':'z','p10':'r','p11':'rz','q10':'q'}
preview={k:(i,p,n) for k,i,p,n in (s.split() for s in (root/'preview.log').read_text().splitlines())}
rows=[]
for arm in 'ABCDE':
 for key,judgments in labels.items():
  id=key+arm
  data=json.loads((root/(id+'.json')).read_text());assert data['id']==id and data['model']=='codex/gpt-5.6-luna'
  assert preview[id]==(data['input'],hashlib.sha256(data['prompt'].encode()).hexdigest(),','.join(data['tools']))
  seen={x[1].get('file') for x in data['trace'] if x[0]=='read' and x[2]}
  need='api queue session runner tickets clock policy lifecycle finish' if key[0]=='q' else 'api items input output catalog channel voucher select'
  assert all(n+'.mjs' in seen for n in need.split())
  actual=set(truth.get(key[:3],''));raw=judgments[ord(arm)-65];signals=set(raw)-set('-!');ok='error' not in data
  if arm in 'BD':assert len(json.loads(data['text'])['findings'])==len(signals)
  if arm=='E':assert len(data['findings'])==len(signals)
  delivered=signals if ok else set()
  rows.append(dict(id=id,arm=arm,expected=''.join(sorted(actual)),observed=raw,raw_hit=len(actual&signals),hit=len(actual&delivered),fp=len(delivered-actual),safe_alert=int(not actual and bool(delivered)),conflict=int(id in conflicts),failed=int(not ok),exact=int(ok and actual==delivered),calls=data['calls'],tools=len(data['trace'])+len(data['findings']),tokens=data['tokens'],ms=data['ms'],usd=data['usd']))
assert len(rows)==len(preview)==80
with (root/'scores.csv').open('w') as out:
 w=csv.DictWriter(out,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
for arm in 'ABCDE*':
 rr=[r for r in rows if arm=='*' or r['arm']==arm];s={k:sum(r[k] for r in rr) for k in list(rr[0])[4:]};print(arm,s,round(s['ms']/len(rr)/1000,2))
for a,b in ['AB','CD','AC','BD','DE']:
 z={r['id']:r['exact'] for r in rows};print(a,b,Counter(z[key+b]-z[key+a] for key in labels))
