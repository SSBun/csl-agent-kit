import csv,json,collections
from pathlib import Path
root=Path(__file__).parent
read=lambda f:json.loads((root/f).read_text())
rows=[r for s in ('screen','confirm','replay') for r in csv.DictReader((root/(s+'.csv')).open()) if r['arm']=='D']
assert len(rows)==32
# 对照主实验的人工判分。只有下列条目属于误报。
wrong={'70-2D':{2},'71-2D':{1,2,3},'p00-2D':{1},'p10-1D':{2},'q00-1D':{1},'q00-2D':{1}}
output=[]
for mode in ('verify','compare'):
 total=collections.Counter();counts=collections.Counter()
 for row in rows:
  k=row['id'];r=read(k+'.json');claims=json.loads(r['text'])['findings'];valid=True;kept=[]
  if claims:
   v=read(mode+'-'+k+'.json');total.update({x:v[x] for x in ('tokens','usd','ms')});total['calls']+=1
   assert json.loads(v['input'])['findings']==claims and v['input']==read('verify-'+k+'.json')['input']
   valid='rows' in v;total['failed']+=int(not valid)
   for i,c in enumerate(claims,1):
    truth=i not in wrong.get(k,set());result=next((x['verdict'] for x in v.get('rows',[]) if x['id']==c['id']),'pending')
    if result=='keep':kept.append(truth)
    counts[(truth,result)]+=1;output.append([mode,k,c['id'],int(truth),result])
  total['hit']+=int(any(kept));total['exact']+=int(valid and (all(kept) and bool(kept)==bool(int(row['bad']))));total['flagged_versions']+=int(False in kept)
 print(mode,total,counts)
with (root/'verification.csv').open('w') as f:
 w=csv.writer(f,lineterminator='\n');w.writerow(['mode','id','claim','true','decision']);w.writerows(output)
