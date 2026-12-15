"""Static body-only deformation probes. Signed volumes use the SAME patch and closing rings in every posture."""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from base5 import *
from collections import Counter
for o in propmeshes():o.hide_render=True
pose()
_,f=geo(body)
u,rep,ids=np.unique(p,axis=0,return_index=True,return_inverse=True)
ids=ids.ravel()
tf=ids[f]
def border(t):
 e=np.vstack((t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]))
 _,i,k=np.unique(np.sort(e,axis=1),axis=0,return_index=True,return_counts=True)
 return e[i[k==1]],int((k>2).sum())
def signed(t):
 return float(np.einsum('ij,ij->',t[:,0],np.cross(t[:,1],t[:,2]))/6)*cm**3
def patch(q,a,b):
 k=tf[(q[tf].min(1)>0)&(q[tf].mean(1)>a)&(q[tf].mean(1)<b)]
 edges,multi=border(k);groups=(q[edges].mean(1)>(a+b)*.5)
 def vol(v):
  vs=v[rep];V0=signed(vs[k]);cycles=[]
  for g in [True,False]:
   edge=edges[groups==g];ring=vs[edge];center=ring.mean((0,1))
   cycles.append(len(edge));V0+=signed(np.concatenate([ring[:,::-1],np.broadcast_to(center,(len(edge),1,3))],1))
  return abs(V0)
 return vol,dict(faces=len(k),edges=len(edges),non_manifold=multi,edge_planes_error_cm=np.max(np.minimum(abs(q[edges]-a),abs(q[edges]-b)))*cm,balanced=bool(np.all(np.bincount(edges[:,0],minlength=len(u))==np.bincount(edges[:,1],minlength=len(u)))))
patches={}
for sd,sign in zip(['L','R'],[1,-1]):
 patches[sd+'_elbow']=patch(u[:,0]*sign,.126,.242)
 patches[sd+'_knee']=patch(np.where(sign*u[:,0]>0,u[:,2],-1),.247,.404)
def probe(v):
 b=tree(v,f);q=np.array(b.overlap(b),dtype=int).reshape(-1,2)
 q=q[q[:,0]<q[:,1]];pairs=q[~(tf[q[:,0],:,None]==tf[q[:,1],None,:]).any((1,2))]
 i=f[pairs]
 c=v[i].mean((1,2))
 ctr=p[i].mean((1,2)) if len(i) else np.empty((0,3))
 r=abs(ctr[:,0]);z=ctr[:,2]
 counts={};which={}
 for n,sel in dict(shoulders=(r<.128)&(z>.68),elbows=(r>=.128)&(r<.242)&(z>.705),hands=(r>=.242)&(z>.69),knees=(z>.246)&(z<.404),pelvis=(z>.42)&(z<.63)).items():
  counts[n]=int(sel.sum())
 # Separate same-section folds from cross-body collisions. Zones of both triangle centroids must match.
 tri=p[i].mean(2);xx=tri[:,:,0];zz=tri[:,:,2]
 for sd,sign in [('L',1),('R',-1)]:
  for name,k in [('elbow',(xx*sign>.126)&(xx*sign<.242)&(zz>.73)),('knee',(xx*sign>0)&(zz>.247)&(zz<.404)),('shoulder',(xx*sign>.005)&(xx*sign<.126)&(zz>.68))]:
   which[sd+'_'+name]=int(k.all(1).sum())
 return len(i),counts,which,c
def bend(n1,n2,n3):
 return degrees((P[n2].head-P[n1].head).angle(P[n3].head-P[n2].head))
def measure(k):
 v,ff=geo(body);assert np.array_equal(f,ff)
 n,c,w,pt=probe(v)
 vol={key:F(v) for key,(F,meta) in patches.items()}
 # also test integrity of the matched duplicated vertices at the original UV seams
 err=np.linalg.norm(v[rep[ids]]-v,axis=1).max()*cm
 widths={}
 for l,sig in zip(['Left','Right'],[1,-1]):
  for part in ('Arm','ForeArm','UpLeg','Leg'):
   n1=l+part;b=P[n1];r=v[cats==n1]-np.array(b.head);d=np.array(b.tail-b.head)
   h=(r@d)/(d@d);zone=np.abs(h-.5)<.065
   widths[n1]=np.median(np.linalg.norm((r-h[:,None]*d)[zone],axis=1))*cm
 zone=((p[:,2]>.761)&(p[:,2]<.86)&(abs(p[:,0])<.123))
 out0=dict(**residual(),total=n,regional=c,within=w,patch_volume=vol,median_radius=widths,duplicates_error_cm=err,shoulder_envelope=np.ptp(v[zone,0])*cm,elbows=[bend(s+'Arm',s+'ForeArm',s+'Hand')for s in sides],knees=[bend(s+'UpLeg',s+'Leg',s+'Foot')for s in sides])
 print(k,n,w,np.round(list(vol.values()),2),'width',out0['shoulder_envelope'],'err',err,flush=True)
 if k in ('neutral','e45','e90','step'):cloud[k]=np.round(pt*cm,3)
 return out0
cloud={};records={}
if __name__=='__main__':
 for k,angles in variants.items():pose(**angles);records[k]=measure(k)
 # Ablation only in memory. Loading or saving the original file never mutes a driver.
 for k in ('neutral','e90','step'):
  pose(**variants[k]);blocks=list(body.data.shape_keys.key_blocks)[1:]
  for b in blocks:b.mute=True
  refresh();records[k+'_off']=measure(k+'_off')
  for b in blocks:b.mute=False
  refresh()
 write('bends',dict(poses=records,caps={k:a[1] for k,a in patches.items()},body_edges=len(border(tf)[0]),body_nonmanifold=border(tf)[1],mesh_vertices=len(p),triangles=len(f),max_groups=max(len(v.groups) for v in body.data.vertices),weight_error=max(abs(sum(g.weight for g in v.groups)-1)for v in body.data.vertices)))
 write('folds_cm',cloud)
