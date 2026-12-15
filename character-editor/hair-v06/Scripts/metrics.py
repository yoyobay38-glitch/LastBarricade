import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
exec((D/'coverage.py').read_text('utf-8-sig').split('def surface(')[0])
outcome={}
for tag in ['v04','v05','v06']:
 m=read(R/(tag+'_full.json'))
 a=m['motion']
 print(tag,m['front'],m['overdraw'],a.keys(),a['diffs'][:2],m['status'].keys())
 q={"slow_pixels":np.percentile(np.array(a["diffs"])[:,2],[5,50,95]),"delta":np.percentile(a["meanDelta"],[5,50,95]),'draws':m['front']['calls'],'draw_triangles':m['front']['triangles'],'layers':m['overdraw']['meanLayersAtHair'],'median':a['median'],'p95':a['p95'],'changes':{}}
 for key,names in [('baseline','reverse wDepth cull both normalOff clip mask blend lowmask solid noAniso noSpec noCap noDetail'),('tips','tip_reverse tip_noMip tip_linear tip_pm tip_mask tip_blend tip_wDepth tip_coverage tip_noFibres tip_noBase tip_noDetail'),('low','lowReverse lowBoth lowCull'),('hairline','crownCheck')]+([('studio','reimport')] if tag=='v06' else []):
  get=lambda f: np.rint(pixels(G/tag/(f+'.png'))[:,:,:3]*255)
  base=get(key)
  for n in names.split():
   d=np.abs(get(n)-base)
   q['changes'][n]=[int((d.max(2)>12).sum()),round(float(d.mean()),4)]
 outcome[tag]=q
outcome['mip']={}
for key,cut in [('BaseColor',.314),('Ground',.34)]:
 a=pixels(T/'candidate'/('Silk_'+key+'.png'))[:,:,3].copy()
 levels=[]
 while len(a)>=32:
  levels.append([len(a),round(float(a.mean()),5),round(float((a>=cut).mean()),5)])
  a=a.reshape(len(a)//2,2,len(a)//2,2).mean((1,3))
 outcome['mip'][key]=levels
outcome['uv']={}
z=kit('v06')
for i in [0,1,2,4]:
 k=0;density=[];sl=[];short=0;bad=0;ds=[]
 for c in lay('v06'):
  if c['layer']!=i:continue
  n=c['n']*c['cols']
  u=z[str(i)+'U'][k:k+n].reshape(c['n'],c['cols'],2);k+=n
  bad+=int(np.min(np.diff(u[:,:,1],axis=0))<0)
  sl.append(c['slot']);short+=int(c['length']<=120)
  density.append(float(np.ptp(u[:,:,1]))*(2048 if i==4 else 4096)/c['length'])
  if c['length']>120:ds.append(density[-1])
 assert k==len(z[str(i)+'U'])
 outcome['uv'][i]=dict(count=len(sl),slots=sorted(set(sl)),short=short,reverseV=bad,px_per_mm=np.percentile(density,[5,50,95]),longMedian=float(np.median(ds)) if ds else None)
put(R/'metrics.json',outcome)
print(outcome)
