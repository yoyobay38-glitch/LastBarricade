"""Aggregate only. No subject records are written to the output."""
import csv, numpy as np,json,hashlib,sys,urllib.request
from pathlib import Path
src='https://raw.githubusercontent.com/hkair/anthropometric-stats/d73a3053036fafe50c6cd44aec87ff2c1e5f58bc/data/ansur/ANSUR%20II%20FEMALE%20Public.csv'
raw=Path(sys.argv[2]).read_bytes()if len(sys.argv)>2 else urllib.request.urlopen(src,timeout=60).read()
digest=hashlib.sha256(raw).hexdigest()
assert digest=='4854f4888146c81690b374d07d044008798ae4a21552afb90823ebd64e04b99f'
allrows=list(csv.DictReader(raw.decode('latin1').splitlines()))
rows=[r for r in allrows if 1680<=int(r['stature'])<=1720 and int(r['Age'])>=18]
assert len(rows)==249
def vec(k):return np.array([int(r[k])/10 for r in rows])
a={k:vec(k) for k in ('stature span acromionradialelength radialestylionlength handlength handbreadth palmlength bideltoidbreadth biacromialbreadth hipbreadth footlength chestbreadth trochanterionheight cervicaleheight crotchheight suprasternaleheight lateralfemoralepicondyleheight lateralmalleolusheight kneeheightmidpatella').split()}
a.update(upper_ratio=a['acromionradialelength']/a['radialestylionlength'],total_arm=a['acromionradialelength']+a['radialestylionlength']+a['handlength'],leg_pct=100*a['trochanterionheight']/a['stature'],crotch_pct=100*a['crotchheight']/a['stature'],trunk=a['suprasternaleheight']-a['crotchheight'],thigh=a['trochanterionheight']-a['lateralfemoralepicondyleheight'],shin=a['lateralfemoralepicondyleheight']-a['lateralmalleolusheight'],headneck=a['stature']-a['cervicaleheight'],span_pct=100*a['span']/a['stature'])
ans={k:np.percentile(b,[5,50,95]).tolist()for k,b in a.items()}
# Hsiao et al., Human Factors 2015, Table 2, women (n=88). cm. Mean +/- 1.645 SD.
digits={k:[m-1.645*s,m,m+1.645*s]for k,m,s in [('Thumb',6.48,.41),('Index',7.13,.42),('Middle',7.86,.45),('Ring',7.4,.45),('Pinky',6.04,.43)]}
obj=dict(n=len(rows),N=len(allrows),age=[min(int(r['Age'])for r in rows),max(int(r['Age'])for r in rows)],source=src,sha256=digest,ansur=ans,fingers=digits,span_min=float(a['span'].min()),span_max=float(a['span'].max()))
Path(sys.argv[1],'data','cohort.json').write_text(json.dumps(obj,indent=2))
for k,v in ans.items():print(k,np.round(v,2))
print('min span',a['span'].min(),obj['age'])
