"""Append new animation data to the approved GLB. No rewrites of existing buffers."""
from glb import Glb
from pathlib import Path
import numpy as np,json,struct
from scipy.spatial.transform import Rotation as R
from scipy.sparse import csr_matrix
from scipy.ndimage import gaussian_filter1d
src=Path('release/v1')
out=src.parent
obj=Glb(src/'Zombie_Animated.glb')
D,buf=obj.d,obj.buf
catalog=json.loads((src/'Zombie_Animation_Catalog.json').read_text())
N=63
names=[n['name'] for n in D['nodes'][:N]]
parent=np.array([next((i for i,n in enumerate(D['nodes'][:N]) if k in n.get('children',[])),-1) for k in range(N)])
offset=np.array([n['translation'] for n in D['nodes'][:N]])
def fk(tr,r):
 G=R.from_quat(r.reshape(-1,4)).as_matrix().reshape(len(tr),N,3,3)
 P=np.zeros((len(tr),N,3));P[:,0]=tr
 for i,j in enumerate(parent[1:],1):
  P[:,i]=P[:,j]+G[:,j]@offset[i]
  G[:,i]=G[:,j]@G[:,i]
 return P,G
neutral=np.array([n['rotation'] for n in D['nodes'][:N]])
rest,basis=[x[0] for x in fk(offset[:1],neutral[None])]
def raw(name):
 a=next(x for x in D['animations'] if x['name']==name)
 n=D['accessors'][a['samplers'][0]['input']]['count']
 rot=np.tile(neutral,(n,1,1))
 for c in a['channels']:
  data=obj.get(a['samplers'][c['sampler']]['output'])
  if c['target']['path']=='translation':tr=data
  else:rot[:,c['target']['node']]=data
 return tr,rot
def skin(obj):
 rows=[];labels=[]
 for node in obj.d['nodes'][N:]:
  prim=obj.d['meshes'][node['mesh']]['primitives'][0];a=prim['attributes']
  v=obj.get(a['POSITION']);js=obj.get(a['JOINTS_0']).astype(int);ws=obj.get(a['WEIGHTS_0'])
  pts=np.concatenate([np.einsum('vki,vkij->vkj',v[:,None,:]-rest[js],basis[js]),np.ones((*js.shape,1))],axis=2)
  rows.append(csr_matrix(((pts*ws[:,:,None]).ravel(),(np.repeat(np.arange(len(v)),16),(js[:,:,None]*4+np.arange(4)).ravel())),shape=(len(v),N*4)))
  inds=obj.get(prim['indices']).ravel()
  group=np.full(len(v),'',dtype='<U32')
  for item in node['extras']['parts']:
   group[inds[item['start']:item['start']+item['count']]]=item['name']
  labels.extend(group)
 from scipy.sparse import vstack
 s=vstack(rows).tocsr();s.eliminate_zeros()
 return s,np.array(labels)
S,labels=skin(obj)
B,_=skin(Glb(src/'Zombie_BaseGeometry.glb'))
def ys(p,g):
 a=np.concatenate([g[:,:,1],p[:,:,1,None]],axis=2).reshape(len(p),-1)
 return (S@a.T).T,(B@a.T).T
def lengths(v):return np.linalg.norm(v,axis=-1,keepdims=True)
def unit(v):return v/np.maximum(lengths(v),1e-8)
def tri(v,u):
 x=unit(v);z=unit(np.cross(x,u));return np.stack([x,np.cross(z,x),z],axis=-1)
def align(a,b):
 x=unit(a);y=unit(b)
 xyz=np.cross(x,y);w=1+np.sum(x*y,axis=-1,keepdims=True)
 return R.from_quat(np.concatenate([xyz,w],axis=-1)).as_matrix()
def turn(axis,v):return R.from_rotvec(np.array(v)[:,None]*np.eye(3)[axis]).as_matrix()
def local(g):
 l=g.copy();l[:,1:]=g[:,parent[1:]].transpose(0,1,3,2)@g[:,1:]
 q=R.from_matrix(l.reshape(-1,3,3)).as_quat().reshape(len(g),N,4)
 q[1:]*=np.cumprod(np.where((q[:-1]*q[1:]).sum(-1)<0,-1,1),axis=0)[...,None]
 return q
def col(x,y,z):return np.stack(np.broadcast_arrays(x,y,z),axis=-1)
def smooth(t):return t*t*(3-2*t)
ground=raw('IP_Ground_01')
def crawl(loss,arms,period,speed):
 # Interpolate closed source tracks to retain neck, spine and clavicle micro-motion.
 u=np.linspace(0,1,period+1);phase=u*2*np.pi
 t=u*(len(ground[0])-1);idx=t.astype(int).clip(0,len(ground[0])-2)
 w=(t-idx)[:,None,None]
 r=ground[1][idx]*(1-w)+ground[1][idx+1]*w
 tr=col(.029*np.sin(phase+.3),.15,.016*np.sin(phase*2-.5))
 p,g=fk(tr,r)
 side=(loss=='R')-(loss=='L')
 def rotate(i,rot):
  g[:,i]=rot@g[:,i]
 def point(i):
  j=parent[i];p[:,i]=p[:,j]+g[:,j]@offset[i]
 def follow(i):
  j=parent[i];g[:,i]=g[:,j]@basis[j].T@basis[i]
 sway=.085*np.sin(phase)+(0 if arms=='LR' else .08*np.sin(phase+.7))
 rotate(0,turn(1,sway*.6+side*.035)@turn(2,.055*np.sin(phase+.2)))
 for i in [1,2,3,4,25,46,47]:
  point(i)
  bend=.14 if arms else .27
  rotate(i,turn(1,-sway*.82)@turn(2,.11*np.sin(phase-.65))@turn(0,(bend if i!=47 else .04)+.048*np.cos(2*phase-.6)))
 for i in [48,49,50]:follow(i);point(i)
 # Drag the affected thigh. Flex, splay and extend the remaining knee, in opposition to the hand.
 for i,s,key in [(51,1,'L'),(57,-1,'R')]:
  point(i)
  intact=loss!=key and loss!='LR'
  drive=.5+.5*np.cos(phase+(0 if s==1 else np.pi))
  spread=(.21+.53*drive if intact else .17+.047*drive)
  d=col(s*np.sin(spread),(.092-p[:,i,1])/.433,-np.cos(spread))
  ref=turn(0,1.52+u*0)@basis[i]
  g[:,i]=align(ref@offset[i+1],d)@ref
  point(i+1)
  calf=col(-s*(.04+(.47*drive if intact else 0)),.118+(.12*drive if intact else 0),-1.)
  ref=turn(0,1.55+u*0)@basis[i+1]
  g[:,i+1]=align(ref@offset[i+3],calf)@ref
  point(i+3)
  # Plantar flexion of the trailing foot, toes point backwards.
  g[:,i+3]=turn(1,-s*(.24+.12*drive))@turn(0,2.13+.14*drive)@basis[i+3]
  for j in [i+2,i+4,i+5]:follow(j);point(j)
 # Ground trunk and legs before solving the shoulder-to-wrist chains.
 y,_=ys(p,g)
 core=np.isin(labels,['Torso','Chest_01','Trousers_Hips','Shirt_Open_Torso','Trousers_Leg_L','Trousers_Leg_R','Leg_L','Leg_R'])
 dy=.0019-y[:,core].min(1)
 tr[:,1]+=dy;p[:,:,1]+=dy[:,None]
 for i,s,key in [(5,1,'L'),(26,-1,'R')]:
  point(i)
  a=p[:,i];el=i+1;hand=i+2
  f=(u+(.5 if key=='R' else 0))%1
  duty=.58 if arms=='LR' else .68
  travel=speed*period/30
  ret=np.clip((f-duty)/(1-duty),0,1)
  lift=np.sin(ret*np.pi)**2
  # The hand moves backwards at exactly the actor's forward speed in the support phase.
  z=.881-travel*f+travel*smooth(ret)
  x=s*(.267+.085*lift)
  if key not in arms:
   x=.32*s+.02*np.sin(phase);z=.70+.018*np.sin(phase)
   lift=lift*.18
  height=.055+.094*lift
  def solve():
   b=col(x,height,z)
   l1=np.linalg.norm(offset[el]);l2=np.linalg.norm(offset[hand])
   d=unit(b-a);dist=np.clip(lengths(b-a),.103,l1+l2-.003)
   along=(l1*l1-l2*l2+dist**2)/(2*dist)
   h=np.sqrt(np.maximum(l1*l1-along**2,0))
   mid=a+d*along
   # Rotate the elbow pole about the reach direction to keep the sleeve above the ground.
   right=unit(np.cross(d,[0,1,0]))*(-s)
   down=unit(np.cross(d,right))*(-s)
   if down[0,1]>0:down=-down
   k=np.clip((mid[:,1]-(.083+.066*lift))/(-down[:,1]*h[:,0]+.00001),-.92,.92)[:,None]
   e=mid+h*(right*np.sqrt(1-k*k)+down*k)
   normal=unit(np.cross(e-a,d))
   ref=np.cross(rest[el]-rest[i],rest[hand]-rest[el])
   g[:,i]=tri(e-a,normal)@tri(rest[el]-rest[i],ref).T@basis[i]
   point(el)
   fore=b-e
   # Roll forearm toward pronation, not the shoulder. The inner side of the palm faces the floor.
   across=rest[hand+1]-rest[hand+7]
   refhand=tri(rest[hand+4]-rest[hand],across)
   target=tri(col(-s*.23,-.15+.16*lift,1),[-s,0,0])@refhand.T
   g[:,el]=align((target@basis[el])@offset[hand],fore)@target@basis[el]
   point(hand)
   g[:,hand]=target@basis[hand]
   for j in range(hand+1,hand+16):
    follow(j);point(j)
    if (j-hand-1)%3==0:
     direction=col(-s*(.19+.105*(1-(j-hand-1)//3)), -.13+.14*lift,1)
     if j==hand+13:direction=col(-s*.84,-.09,1)
     g[:,j]=align(g[:,j]@offset[j+1],direction)@g[:,j]
   for j in [i+18,i+19]:follow(j);point(j)
  mask=S[labels=='Hand_'+key]
  for _ in range(3):
   solve()
   mat=np.concatenate([g[:,:,1],p[:,:,1,None]],axis=2).reshape(len(p),-1)
   low=(mask@mat.T).min(0)
   height+=.002+.096*lift-low
  solve()
 y,yb=ys(p,g)
 print(loss,arms,'low',[(l,round(float(y[:,labels==l].min()),3)) for l in ['Torso','Shirt_Open_Torso','Hand_L','Hand_R','Foot_L','Knee_L','Trousers_Knee_L','Shirt_Open_ForeArm_L','Shirt_Open_Arm_L']])
 return tr,local(g)
def acc(data,kind):
 buf.extend(bytes(-len(buf)%4));a=np.ascontiguousarray(data,dtype='<f4')
 meta=dict(bufferView=len(D['bufferViews']),count=len(a),type=kind,componentType=5126)
 if kind=='SCALAR':meta.update(min=[0],max=[float(a[-1])])
 D['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=a.nbytes));buf.extend(a.tobytes())
 D['accessors'].append(meta);return len(D['accessors'])-1
new={}
def add(name,tr,q,purpose,speed=None,loop=True):
 n=len(tr);duration=(n-1)/30
 if loop:
  tr[-1]=tr[0];q[-1]=q[0]
 assert np.isfinite(q).all()
 p,g=fk(tr,q)
 y,yb=ys(p,g)
 low=np.minimum(y.min(1),yb.min(1))
 lift=.0016-low
 if not loop:lift=np.maximum(0,lift)
 for alpha in [.5,.25,.75]:
  py,gy=fk((1-alpha)*tr[:-1]+alpha*tr[1:],(1-alpha)*q[:-1]+alpha*q[1:])
  y,yb=ys(py,gy)
  gap=np.maximum(0,.0013-np.minimum(y.min(1),yb.min(1))-(1-alpha)*lift[:-1]-alpha*lift[1:])
  lift+=np.maximum(np.r_[0,gap],np.r_[gap,0])
 if loop:lift[0]=lift[-1]=max(lift[0],lift[-1])
 tr[:,1]+=lift
 print(name,'correction cm',np.round([lift.min()*100,lift.max()*100],2))
 times=acc(np.linspace(0,duration,n),'SCALAR')
 anim=dict(name=name,samplers=[],channels=[])
 def channel(i,path,values):
  anim['channels'].append(dict(sampler=len(anim['samplers']),target=dict(node=i,path=path)))
  anim['samplers'].append(dict(input=times,output=acc(values,'VEC3' if path=='translation' else 'VEC4')))
 channel(0,'translation',tr)
 for i in range(N):
  if np.abs(q[:,i]@neutral[i]).min()<1-1e-9:channel(i,'rotation',q[:,i])
 D['animations'].append(anim)
 catalog['clips'].append(dict(name=name,category='Crawl' if loop else 'Recovery',label='Ползание' if loop else 'Переходы',purpose=purpose,frames=n,fps=30,duration=duration,speed=speed,status='authored',loop=loop))
 new[name]=np.c_[tr,q.reshape(n,-1)]
for loss in ['L','R','LR']:
 for arms in ['LR','L','R','']:
  paired=loss=='LR'
  speed=([0,.187,.342] if paired else [.064,.154,.289])[len(arms)]
  n=([60,55,47] if paired else [66,60,54])[len(arms)]
  title={'L':'Без левой голени','R':'Без правой голени','LR':'Без обеих голеней'}[loss]+' · '+{'LR':'две руки','L':'левая рука','R':'правая рука','':'без рук'}[arms]
  tr,q=crawl(loss,arms,n,speed)
  add('LB_Crawl_'+loss+'_'+(arms or 'None'),tr,q,title,speed)
# Retain the useful contact portion of the forward fall. Remove the long local displacement
# from the pelvis, distributing the impact over the frame sequence without moving gameplay root.
tr,q=raw('IP_Fall_02');tr=tr[8:].copy();q=q[8:].copy()
tr[:,0]=(tr[:,0]-tr[0,0])*.28
tr[:,2]=(tr[:,2]-tr[0,2])*.23
tr[:,0:3:2]*=(1-.84*smooth(np.linspace(0,1,len(tr))))[:,None]
add('LB_Collapse',tr,q,'Падение вперёд с опорой на руки',loop=False)
buf.extend(bytes(-len(buf)%4));D['buffers'][0]['byteLength']=len(buf)
meta=json.dumps(D,separators=(',',':'),allow_nan=False).encode()
meta+=b' '*(-len(meta)%4)
(out/'Zombie_Animated.glb').write_bytes(struct.pack('<4sIII4s',b'glTF',2,len(meta)+len(buf)+28,len(meta),b'JSON')+meta+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
(out/'Zombie_Animation_Catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2,allow_nan=False))
np.savez('additions.npz',target=names,rest=rest,basis=basis,parent=parent,**new)
