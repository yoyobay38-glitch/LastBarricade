import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
import bpy
from mathutils import Vector
from mathutils.geometry import barycentric_transform
# Test outward coverage on the shared protected surface at the positions of v06 cap vertices.
# No camera, no backface tricks, LOD0 nearest samples. Exclude last 11 percent where growth deliberately fades.
def pixels(p):
 im=bpy.data.images.load(str(p),check_existing=False);im.colorspace_settings.name='Non-Color'
 w,h=im.size
 a=np.empty((h,w,4),'f');im.pixels.foreach_get(a.ravel());bpy.data.images.remove(im)
 return a[::-1].copy()
def surface(tag):
 g,b=load(path(tag))
 models=[];imgs={}
 for meshid in (0,2):
  for p in g['meshes'][meshid]['primitives']:
   m=g['materials'][p['material']]
   d={k:arr(g,b,v) for k,v in p['attributes'].items()}
   pts=d['POSITION']*1000;f=arr(g,b,p['indices']).reshape(-1,3)
   alpha=None
   if 'baseColorTexture' in m['pbrMetallicRoughness']:
    ti=m['pbrMetallicRoughness']['baseColorTexture']['index']
    name=g['images'][g['textures'][ti]['source']]['name']
    if name not in imgs:
     imgs[name]=pixels((tex/'v04' if tag=='v04' else tex/'v05/candidate' if tag=='v05' else T/'candidate')/(name+'.png'))[:,:,3].copy()
    alpha=imgs[name]
   models.append((meshid,tree(pts,f),pts,f,d,alpha,m))
 return models
def opacity(model,pt,dir):
 mid,tr,X,F,d,a,m=model
 origin=Vector(pt);D=Vector(dir)
 for _ in range(24):
  h,n,i,dist=tr.ray_cast(origin,D,46)
  if i is None:return 0
  if not m.get('doubleSided',False) and n.dot(D)<=0:
   origin=h+D*.005;continue
  if a is None:return 1.
  ids=F[i]
  texcoords=[Vector((*d['TEXCOORD_0'][ix],float(d['COLOR_0'][ix,3]) if d['COLOR_0'].shape[1]>3 else 1.)) for ix in ids]
  u,v,alpha=barycentric_transform(h,*[Vector(x) for x in X[ids]],*texcoords)
  v1=max(0,min(a.shape[0]-1,int(v*a.shape[0])))
  u1=max(0,min(a.shape[1]-1,int(u*a.shape[1])))
  val=alpha*a[v1,u1]
  if m['alphaMode']=='BLEND':return float(val)
  if val>=m.get('alphaCutoff',.5):return 1
  origin=h+D*.005
 return 0
test=arg()[0] if arg() else 'v06'
k=kit(test)
X=k['CapP'].astype(float)*1000
DIR=norm(X-[0,945,-12]);pts=X-DIR*.93
stats={}
for tag in ['v04','v05',test]:
 mods=surface(tag)
 mask=np.array([[opacity(mod,p,d) for mod in mods] for p,d in zip(pts,DIR)])
 card=mask[:,[k[0]==0 for k in mods]].max(1)
 cap=mask[:,[k[0]==2 for k in mods]].max(1)
 inner=np.arange(len(X))<=31*120
 pair=np.maximum(card,cap)
 stats[tag]={}
 phi=np.abs(np.rad2deg(np.arctan2(DIR[:,0],DIR[:,2])))
 for name,v in [('all',inner),('front',phi<45),('temple_L',(DIR[:,0]<0)&(phi>=45)&(phi<121)),('temple_R',(DIR[:,0]>0)&(phi>=45)&(phi<121)),('rear',phi>=121),('vertex',X[:,1]>989)]:
  sel=v&inner
  stats[tag][name]=dict(n=int(sel.sum()),base_cards=int((card[sel]>=.5).sum()),cap=int((cap[sel]>=.5).sum()),combined=int((pair[sel]>=.5).sum()))
 print(tag,stats[tag])
 c=np.select([(card>=.5)&(cap>=.5),card>=.5,cap>=.5],[3,2,1],default=0)
 # Pixel cells per radial sample. First row is the near-pole ring.
 lut=np.array([[202,73,55],[221,171,89],[83,166,235],[57,156,135]],'u1')
 img=lut[c[1:].reshape(35,120)]
 img=np.roll(img,60,axis=1)
 img=np.repeat(np.repeat(img,8,0),8,1);img[31*8]=235
 (G/tag).mkdir(exist_ok=True)
 (G/tag/'coverage.png').write_bytes(png(img))
put(R/(test+'_coverage.json'),stats)
