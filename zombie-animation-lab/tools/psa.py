"""Specific to UModel's UE4_Mannequin_Skeleton export. Native UE coordinates in cm."""
import numpy as np
from scipy.spatial.transform import Rotation as R
from pathlib import Path
import struct,re,hashlib
# Validated by independent IK branches. Do not apply to other skeletons by bone count alone.
parents=[-1,0,1,2,3,4,5,6,7]+sum(([8,j,j+1] for j in range(9,24,3)),[])+[7,6,4,26,27,28]+sum(([29,j,j+1] for j in range(30,45,3)),[])+[28,27,4,47,1,49,50,50,52,49,1,55,56,56,58,55,0,61,61,0,64,65,65]
def data(file):
 a=Path(file).read_bytes()
 off=0
 chunks={}
 while off<len(a):
  key,_,size,n=struct.unpack_from('<20siii',a,off)
  assert size>=0 and n>=0 and off+32+size*n<=len(a)
  off+=32
  chunks[key.rstrip(b'\0').decode()]=(size,n,a[off:off+size*n])
  off+=size*n
 assert chunks['BONENAMES'][:2]==(120,68) and chunks['ANIMINFO'][:2]==(168,1)
 assert chunks['SCALEKEYS'][1]==0
 b=list(struct.iter_unpack('<64s3i11f',chunks['BONENAMES'][2]))
 assert [x[3] for x in b]==[-1]+[0]*67
 name=[x[0].split(b'\0')[0].decode() for x in b]
 t=np.array([x[8:11] for x in b])
 q=np.array([x[4:8] for x in b])
 info=struct.unpack('<64s64s4i3f3i',chunks['ANIMINFO'][2])
 assert info[0].rstrip(b'\0').decode()==file.stem and info[2]==68
 assert chunks['ANIMKEYS'][:2]==(32,68*info[-1])
 k=np.frombuffer(chunks['ANIMKEYS'][2],'<f').reshape(-1,68,8).astype(float)
 assert np.isfinite(k).all() and np.allclose(k[:,:,7],1) and np.abs(k[:,0,:6]).max()<1e-5
 assert np.max(abs(np.linalg.norm(k[:,:,3:7],axis=-1)-1))<.001
 props=file.with_suffix('.props.txt').read_text()
 assert 'UE4_Mannequin_Skeleton' in props and 'bEnableRootMotion = false' in props
 assert int(re.search(r'NumFrames = (\d+)',props)[1])==len(k)
 length=float(re.search(r'SequenceLength = ([\d.]+)',props)[1])
 assert abs(len(k)/info[8]-length)<.0001
 return name,t,q,k,len(k)/info[8]
def fk(t,q):
 g=R.from_quat(q.reshape(-1,4)).as_matrix().reshape(q.shape[:-1]+(3,3))
 p=np.broadcast_to(t,q.shape[:-1]+(3,)).copy()
 for i,j in enumerate(parents):
  if j<0:continue
  p[...,i,:]=p[...,j,:]+(g[...,j,:,:]@p[...,i,:,None])[...,0]
  g[...,i,:,:]=g[...,j,:,:]@g[...,i,:,:]
 return p,g
def validate(paths):
 names,t,q,_,_=data(paths[0])
 assert hashlib.sha256(','.join(names).encode()).hexdigest()=='f80eacda77cb219c8d0becfb6b60b3ea10d05dfb1e413f6092feeb58de05aadd'
 p,g=fk(t,q)
 for i,j in [(62,52),(63,58),(66,8),(67,29)]:
  assert np.linalg.norm(p[i]-p[j])<1e-5 and abs(g[i]-g[j]).max()<1e-6
 clips={}
 for path in paths:
  n,tt,qq,k,duration=data(path)
  assert n==names and np.array_equal(tt,t) and np.array_equal(qq,q)
  # UModel reflects the animated channels in Y. BONENAMES retains the native frame.
  rot=k[:,:,3:7]*[1,-1,1,1]
  rot[:,0]=q[0]
  rot/=np.linalg.norm(rot,axis=-1,keepdims=True)
  rot[1:]*=np.cumprod(np.where((rot[:-1]*rot[1:]).sum(-1)<0,-1,1),axis=0)[...,None]
  pos=np.broadcast_to(t,(len(k),68,3)).copy()
  pos[:,1]=k[:,1,:3]*[1,-1,1]
  clips[path]=(pos,rot,duration)
 return names,t,q,clips
