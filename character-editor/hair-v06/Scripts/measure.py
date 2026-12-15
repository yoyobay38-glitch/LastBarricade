import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
import bpy
exec((V/'coverage.py').read_text('utf-8-sig').split('def surface(')[0])
def analyze(tag):
 tp=tex/'v04' if tag=='v04' else tex/'v05/candidate' if tag=='v05' else T/'candidate'
 A=pixels(tp/'Silk_BaseColor.png')[:,:,3].copy()
 counts={};mixed={};cloud=[];lines=[];rootmap=[];soft=bool(kit(tag).get("softEnd",False))
 for j,(c,d) in enumerate(each(tag)):
  l=c['layer'];zone=c['zone']
  if l in [3,4]:continue
  p=d['P'];h=p.mean(1);al=d['C'][:,:,3]
  u=d['U'];n,k=al.shape
  # Sample across a card, including transparent subintervals.
  ss=np.linspace(.015,k-1-.015,91);ii=ss.astype(int);r=ss-ii
  a=al[:,ii]*(1-r)+al[:,ii+1]*r
  uv=u[:,ii]*(1-r[:,None])+u[:,ii+1]*r[:,None]
  x,y=np.clip(uv*len(A),0,len(A)-1).astype(int).transpose(2,0,1)
  weight=A[y,x]*a
  blended=weight.mean(1)
  if l<2:weight=(weight>=.314).astype(float)
  valid=weight.mean(1)>.14
  length=np.r_[0,np.cumsum(np.linalg.norm(np.diff(h,axis=0),axis=1))]
  if not valid.any():continue
  if h[0,1]>970:rootmap.append([*h[0],*h[valid][0],l,zone])
  for row in np.where(valid)[0]:
   cloud.extend([(*v,j) for v in p[row]])
  if l>=2 or zone not in ('fall','nape'):continue
  idx=np.where(valid)[0][-1]
  a=h[-1]
  area='nape' if zone=='nape' else 'front' if a[2]>27 else 'temple' if a[2]>4 else 'side' if a[2]>-54 else 'rear'
  # Primary comparison uses a fixed threshold for all versions. Also record effective mixed endpoints.
  blend=(u[:,:,1].mean(1)>.585)&(h[:,1]<905)&soft
  actual=np.where(np.where(blend,blended,weight.mean(1))>.14)[0][-1]
  mixed.setdefault(area,[]).append([length[actual],h[actual,1]])
  counts.setdefault(area,[]).append([length[-1],length[idx],a[1],h[idx,1],np.linalg.norm(p[idx,0]-p[idx,-1])])
 xyz=np.array(cloud)[:,:3]
 result={'mixed':{k:np.round(np.median(v,axis=0),2) for k,v in mixed.items()},'zones':{},'width':float(np.ptp(xyz[:,0])),'height':float(np.ptp(xyz[:,1])),'ymax':float(xyz[:,1].max()),'roots':rootmap}
 for area,values in counts.items():
  result['zones'][area]=[len(values),np.round(np.percentile(values,[10,50,90],axis=0),2)]
 print(tag,[(k,v[0],v[1][1].tolist()) for k,v in result['zones'].items()],result['width'],result['height'])
 for axis in [0,2]:
  # Max height by 2 mm bins. Interpolate sparse gaps for plotting only.
  result['curve'+str(axis)]=[[q,round(float(xyz[abs(xyz[:,axis]-q)<1,1].max()),2)] for q in range(-95,95,2) if (abs(xyz[:,axis]-q)<1).any()]
 put(dest/'Measurements'/(tag+'.json'),result)
for tag in arg():analyze(tag)
g,b=load(src);p=mesh(g,b,1)[0]['POSITION']*1000
for y in range(780,903,4):
 q=p[(p[:,1]>y)&(p[:,1]<y+4)&(abs(p[:,0])<7)]
 if len(q):print(y,round(float(q[:,2].max()),1),round(float(q[:,2].min()),1))
for i,j in enumerate(g['skins'][0]['joints']):
 if i in (13,14,39,48):print(i,g['nodes'][j]['name'],np.linalg.inv(arr(g,b,g['skins'][0]['inverseBindMatrices'])[i].reshape(4,4).T)[:3,3]*1000)
