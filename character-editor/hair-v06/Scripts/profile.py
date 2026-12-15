import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
from collections import Counter
for tag in arg():
 print(tag)
 cards=list(each(tag))
 for zone in sorted(set(c['zone'] for c,d in cards)):
  group=[(c,d['P'].mean(1),d['C'][:,:,3].max(1),d['U'][:,:,1].mean(1)) for c,d in cards if c['zone']==zone]
  P=np.array([[p[0],p[-1]] for _,p,_,u in group])
  print(zone,dict(Counter(c['layer'] for c,p,a,u in group)),np.round(P.min(0)).astype(int).tolist(),np.round(P.max(0)).astype(int).tolist(),np.round([group[0][3][0],group[0][3][-1]],3))
 for x in range(-10,43,3):
  pts=[]
  for c,d in cards:
   p=d['P'];a=d['C'][:,:,3]
   sel=(np.abs(p[:,:,0]-x)<=1.5)&(a>(.33 if c['layer'] in (0,1,4) else .31))
   for q in p[sel]:pts.append([q[1],q[2],c['zone'],c['layer']])
  print(x,[(round(y,1),round(z),n,l) for y,z,n,l in sorted(pts,reverse=True)[:2]])
