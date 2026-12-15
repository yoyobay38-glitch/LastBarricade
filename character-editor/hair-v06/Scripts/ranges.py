import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
for tag in arg():
 print(tag)
 g,b=load(src);body=mesh(g,b,1)[0]['POSITION']*1000
 z=kit(tag)
 items=[body,z['CapP']*1000,z['4P']*1000]+[np.concatenate([d['P'].reshape(-1,3) for c,d in each(tag) if c['zone'] in zones]) for zones in [('fall','nape','sweep','crown','occiput','arch','root'),('partbank','crest')]]
 def top(p,x,z):
  a=p[(abs(p[:,0]-x)<3.8)&(abs(p[:,2]-z)<4)]
  return round(float(a[:,1].max())-1000,1) if len(a) else '-'
 for q in (-48,-34,-16,0,15,32):
  print('Z',q)
  for p in items:print([top(p,x,q) for x in range(0,51,5)])
