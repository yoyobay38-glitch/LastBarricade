import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
import bpy
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
import transfer_v07
# Shared spline and atlas conventions from v04.
from guides import boxes,norm,smooth,sample,outward
tag=arg()[0];vno=13
rng=np.random.default_rng(4071215)
rand=rng.uniform
g,b=load(src)
body,faces=mesh(g,b,1)
XYZ=body['POSITION']*1000
skin=tree(XYZ,faces)
eyes=[tree(d['POSITION']*1000,f) for d,f in (mesh(g,b,i) for i in range(4,14))]
def unit(x):return x/max(1e-8,np.linalg.norm(x))
def degree(a):return np.rad2deg(a)
C=np.array([0.,945.,-12.])
def edge(a):
 deg=abs((degree(a)+180)%360-180)
 return np.interp(deg,[0,9,20,32,41,49,58,66,74,82,87,91,96,110,116,120,125,133,145,163,180],[966.5,966.25,964.7,961.8,958.,953,946,939,930,922,923,935,943,944,942,938,923,909,899,895,896])+.44*np.sin(a*7)+.21*np.sin(a*17+.52)
def polar(a):
 h=edge(a)
 d=np.array([math.sin(a),0,math.cos(a)])
 p,n,i,dist=skin.ray_cast(np.array([0,h,-12])+d*100,-d,100)
 return math.atan2(100-dist,h-945)
def surf(a,q,dr=0):
 u=polar(a)*q
 d=np.array([math.sin(a)*math.sin(u),math.cos(u),math.cos(a)*math.sin(u)])
 p,n,i,dist=skin.ray_cast(C+100*d,-d,100)
 if p is None:raise ValueError((a,q))
 return np.array(p)+dr*d
def bindSurface(P):
 J=[];W=[]
 for pt in P:
  loc,_,idx,d=skin.find_nearest(pt)
  ids=faces[idx]; a,b,c=XYZ[ids]
  v,w=np.linalg.lstsq(np.stack([b-a,c-a],axis=-1),np.array(loc)-a,rcond=None)[0]
  sums={}
  for ix,f in zip(ids,[1-v-w,v,w]):
   for j,k in zip(body['JOINTS_0'][ix],body['WEIGHTS_0'][ix]):
    if k>0 and f>0:sums[j]=sums.get(j,0)+k*f
  top=sorted(sums,key=sums.get,reverse=True)[:4]
  J.append(top+[0]*(4-len(top)));W.append([sums[j] for j in top]+[0]*(4-len(top)))
 W=np.array(W)
 return np.array(J,'u1'),(W/W.sum(1,keepdims=True)).astype('f')

data={k:v for k,v in kit('v06').items() if k.startswith('Cap') or k in ['partition','sheltered','spec','rough']}
shell=tree(data['CapP']*1000,data['CapF'])
def tangent(p,nn,U):
 d=norm(np.gradient(p,axis=1))
 s=np.sign(U[0,1,0]-U[0,0,0])
 t=norm(d-np.sum(d*nn,axis=2,keepdims=True)*nn)*s
 return np.concatenate([t,np.full((*t.shape[:2],1),s)],2)
def tri(n,k):
 a=np.arange(n*k).reshape(n,k)[:-1,:-1].ravel()
 return np.vstack([np.stack([a,a+1,a+k],1),np.stack([a+1,a+k+1,a+k],1)])
def check(P,N,captest=False):
 F=tri(*P.shape[:2])
 aa,bb,cc=P.reshape(-1,3)[F].transpose(1,0,2)
 if np.min((np.cross(bb-aa,cc-aa)*N.reshape(-1,3)[F].mean(1)).sum(1))<=.00001:return 'flip'
 tr=tree(P.reshape(-1,3),F)
 if tr.overlap(skin) or any(t.overlap(tr) for t in eyes):return 'skin'
 if captest and tr.overlap(shell):return 'shell'
 return ''
layers=[[] for i in range(5)]
reject=[]
def store(c,P,N,U,A,J,W):
 n,k=P.shape[:2]
 A=np.clip(A,0,1)
 W=W/W.sum(2,keepdims=True)
 J[W<1e-7]=0;W[W<1e-7]=0
 layers[c['layer']].append((c,dict(P=P*.001,N=N,U=U,C=A,J=J,W=W,T=tangent(P,N,U))))
def save():
 cards=[]
 for l,group in enumerate(layers):
  if not group:continue
  start=0;fs=[]
  for c,d in group:
   cards.append(c)
   fs.append(tri(c['n'],c['cols'])+start);start+=c['n']*c['cols']
  for key in 'PNUCJWT':
   data[str(l)+key]=np.concatenate([d[key].reshape(-1,d[key].shape[2]) for c,d in group]).astype('u1' if key=='J' else 'f')
  data[str(l)+'F']=np.vstack(fs).astype('u4')
 np.savez_compressed(X/(tag+'.npz'),**data)
 put(R/(tag+'_layout.json'),dict(cards=cards,counts=list(map(len,layers)),reject=reject))
 transfer_v07.pack(src,path(tag),X,tag,T/"candidate")
 print(tag,'counts',list(map(len,layers)),len(reject),path(tag).stat().st_size)
def fit(P):
 for v in P.reshape(-1,3):
  for obj,req in [(skin,1.33),(shell,.61)]:
   p,n,i,dist=obj.find_nearest(v,8)
   if p is None:continue
   n=np.array(n)
   if (v-p)@n<req:v+=n*(req-(v-p)@n)
 return P
def hairnormal(P):
 return norm((P-[0,942,-12])*[1.16,1.0,1.0]+[0,0,0]) if P[:,:,1].min()>910 else norm(np.stack([P[:,:,0]*1.17,np.maximum(P[:,:,1]-942,0),P[:,:,2]+12],axis=2))
def nrm(P):
 cr=norm(np.cross(np.gradient(P,axis=1),np.gradient(P,axis=0)))
 return norm(.34*cr+.66*hairnormal(P))
def add(P,l,z,slot,opacity=1,root=.15,color=1.,uvstart=0.,flip=False):
 n,k=P.shape[:2]
 if vno>=6 and z in ('behindEar','underfall','mantle'):
  m=P.mean(1,keepdims=True)
  t=np.linspace(0,1,n)[:,None,None]
  P=m+(P-m)*(1-.67*smooth((t-.53)/.41))
  if vno>=8:
   P=m+(P-m)*(1-.46*smooth((t-.43)/.34))
   P[:,:,0]+=np.sin(t[:,:,0]*10+P[0,0,1])*1.34*smooth((t[:,:,0]-.49)/.5)
 N=nrm(P)
 F=tri(n,k);p=P.reshape(-1,3)
 a,b,c=p[F].transpose(1,0,2)
 if np.median((np.cross(b-a,c-a)*N.reshape(-1,3)[F].mean(1)).sum(1))<0:
  P=P[:,::-1].copy();N=nrm(P)
 reason=check(P,N,False)
 if reason:
  reject.append([z,reason]);return
 x0,y0,x1,y1=boxes[slot]
 if rng.random()<.5:x0,x1=x1,x0
 u=np.linspace(x0,x1,k)
 dist=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P.mean(1),axis=0),axis=-1))]
 t=(dist/dist[-1])[:,None]
 uv=np.stack([u+t*0,y0+(y1-y0)*(uvstart+(1-uvstart)*t)+u*0],axis=2)/900.
 A=np.ones((n,k,4))
 A[:,:,:3]*=(color*rand(.76,1.06)*(.78+.22*smooth(t/.35)))[:,:,None]
 if l!=3:A[:,:,3]=opacity*(root+(1-root)*smooth(t/.16))*(1-.82*smooth((t-.67)/.34))
 if vno>=4 and z in ('mantle','underfall'):
  A[:,:,3]*=(1-.91*smooth((t-.58)/.36))
 if vno>=4 and z=='forehead':
  A[:,:,3]*=smooth(t/(.21 if vno==4 else .275))
 if vno>=5 and z=='mantle':
  A[:,:,3]*=1-.78*smooth((t-.53)/.41)
 if vno>=6 and z in ('behindEar','underfall','mantle'):
  u=np.linspace(-1,1,k)[None,:]
  v=smooth((t-.49)/.42)
  A[:,:,3]=np.maximum(A[:,:,3],.93*(1.-smooth((t-.55)/.43)))*(1-.41*v*(1+u*math.sin(n+P[-1,0,0])))
 if vno>=6 and z=='forehead':
  A[:,:,3]*=smooth(t/.36)
 if vno>=8 and l==4:
  delta=P[:,:,0]-(6.6+.172*P[:,:,2]+1.12*np.sin(P[:,:,2]*.097))
  # Warm optical depth local to the root, never drawn onto skin.
  warm=smooth((P[:,:,1]-982)/16)*np.exp(-(delta/3.5)**2)
  A[:,:,:3]+=warm[:,:,None]*[.28,.074,0]
  if z in ('mantle','behindEar','underfall'):
   edge=np.cos(P[0,0,1]+np.arange(k)*2)*.08
   A[:,:,3]*=(1.-.91*smooth((t-.55+edge)/.31))
 if vno>=8 and z=='partbank':
  A[:,:,3]*=(.41+.59*smooth(t/.142))
 J=np.zeros((n,k,4));J[:,:,0]=39
 W=np.zeros_like(J);W[:,:,0]=1
 if np.min(P[:,:,1])<895:
  pin=.68*smooth((892-P[:,:,1])/55)
  J[:,:,1]=13;W[:,:,1]=pin;W[:,:,0]-=pin
  if vno>=3:
   y=P[:,:,1];x=P[:,:,0]
   pin=.83*smooth((902-y)/64)
   side=smooth((abs(x)-14)/27)
   J[:,:,2]=np.where(x>0,14,48)
   W[:,:,1]=pin*(1-side);W[:,:,2]=pin*side;W[:,:,0]=1-pin
 store(dict(layer=l,zone=z,slot=int(slot),n=n,cols=k,length=float(dist[-1]),width=float(np.linalg.norm(P[:,0]-P[:,-1],axis=1).max())),P,N,uv,A,J,W)
def guide(path,l,z,width,slot,n=13,k=3,rise=.08,opacity=1,root=.16,color=1.,uvstart=.0,rootwidth=.44):
 p=sample(path,n)
 t=np.linspace(0,1,n)[:,None]
 g=hairnormal(p[:,None])[:,0]
 axis=norm(np.gradient(p,axis=0))
 B=norm(np.cross(axis,g));H=norm(np.cross(B,axis))
 tw=rand(-.18,.18)*np.sin(rand(3,6)*t)
 B=norm(B+tw*H)
 w=width*(rootwidth+(1-rootwidth)*smooth(t/.28))*(1-.94*smooth((t-.54)/.49))
 j=np.linspace(-1,1,k)[None,:,None]
 P=p[:,None]+w[:,None]*(.5*j*B[:,None]-rise*j*j*H[:,None])
 add(fit(P),l,z,slot,opacity,root,color,uvstart)

def split(z):return 6.6+.172*z+1.12*np.sin(z*.097)
