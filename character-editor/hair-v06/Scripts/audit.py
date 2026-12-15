import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
import bpy
from collections import Counter
tag=arg()[0]
g,b=load(path(tag))
a,f=mesh(g,b,1)
body=tree(a['POSITION']*1000,f)
k=kit(tag);layout=lay(tag)
cap=tree(k['CapP']*1000,k['CapF'])
result={}
def scan(t,h):
 q=np.deg2rad(t)
 x=np.array([np.sin(q),0,np.cos(q)])
 v=np.array([0,h,-12])
 def hit(obj):
  p,n,i,d=obj.ray_cast(v+105*x,-x,105)
  return None if p is None else round(105-d,2)
 return [hit(body),hit(cap)]
result['profile']={str(i):[scan(i,j) for j in range(888,1001,4)] for i in range(-180,180,5)}
for i in [0,20,40,55,65,75,90,105,125,155,180]:
 a1=[scan(i,j) for j in range(888,1001,2)]
 print(i,next((888+l*2 for l,r in enumerate(a1) if r[1]),None),[r[0] for r in a1[::5]])
result['zones']={}
for z in sorted(set(h['zone'] for h in layout)):
 group=[h for h in layout if h['zone']==z]
 result['zones'][z]=[len(group),[sum(c['layer']==i for c in group) for i in range(5)],np.round(np.percentile([c['width'] for c in group],[10,50,95]),2).tolist()]
print(result['zones'])
result['materials']=[m for m in g['materials'] if m.get('name','').startswith(('Silk','Root','Under'))]
results=[];ts=[]
for i in (0,2,3):
 for prim in g['meshes'][i]['primitives']:
  d={j:arr(g,b,u) for j,u in prim['attributes'].items()};p=d['POSITION']*1000;f=arr(g,b,prim['indices']).reshape(-1,3)
  n=d['NORMAL'];t=d.get('TANGENT')
  tri=p[f];cr=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
  dot=(cr*n[f].mean(1)).sum(1)
  wt=d['WEIGHTS_0']
  tr=tree(p,f)
  dup=len(f)-len(np.unique(np.sort(np.unique(p,axis=0,return_inverse=True)[1].ravel()[f],1),axis=0))
  assert np.isfinite(p).all() and f.max()<len(p) and d['JOINTS_0'].max()<79
  results.append(dict(slot=i,material=g['materials'][prim['material']]['name'],verts=len(p),triangles=len(f),body=len(tr.overlap(body)),cap=len(tr.overlap(cap)) if i!=2 else 0,duplicates=dup,bad=int((dot<=0).sum()),degenerate=int((np.linalg.norm(cr,axis=1)<1e-6).sum()),minWeight=float(wt.min()),weight=float(abs(wt.sum(1)-1).max()),normal=float(abs(np.linalg.norm(n,axis=1)-1).max()),tangent=None if t is None else float(max(abs(np.linalg.norm(t[:,:3],axis=1)-1).max(),abs((t[:,:3]*n).sum(1)).max(),abs(abs(t[:,3])-1).max()))))
  ts.append(tr)
result['geometry']=results
result['cross_pairs']={str(i)+'_'+str(j):len(t.overlap(ts[j])) for i,t in enumerate(ts) for j in range(i) if results[i]['slot']!=2 and results[j]['slot']!=2}
result['total']=sum(len(arr(g,b,r['indices']))//3 for m in g['meshes'] for r in m['primitives'])
result['animations']=len(g.get('animations',[]))
print([(r['body'],r['bad'],r['cap']) for r in results])
if tag=='v04':
 with zipfile.ZipFile(ref/'RealTimeHair.zip') as ar:
  result['images']={f.filename:f.file_size for f in ar.infolist() if f.filename.lower().endswith(('.tga','.png','.exr','.jpg','.tif'))}
  result['readme']=[ar.read(i).decode('utf-8','replace')[:400] for i in ar.namelist() if i.lower().endswith('.txt')]
 result['maps']={}
 for h in proto.glob('Hair_*.npy'):
  v=np.load(h,mmap_mode='r')
  result['maps'][h.stem]=[v.shape,v.min().item(),v.max().item(),np.round(v[::4,::4].mean((0,1)),2).tolist()]
 for name in [src.with_suffix('.blend'),hist.with_suffix('.blend')]:
  bpy.ops.wm.open_mainfile(filepath=str(name),load_ui=False)
  print(name.name,len(bpy.data.objects),len(bpy.data.armatures[0].bones))
put(R/(tag+'_audit.json'),result)
