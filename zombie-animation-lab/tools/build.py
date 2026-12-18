"""Run from folder containing assets, Animations/InPlace, maps and FBX exports."""
from psa import *
from glb import Glb
import json,sys,io
from PIL import Image
from scipy.sparse import csr_matrix
from scipy.ndimage import maximum_filter1d,gaussian_filter1d
src=Path('Animations/InPlace');out=Path('basic' if '--basic' in sys.argv else 'release')
out.mkdir(exist_ok=True)
groups={'Idle':'Ожидание','Walk':'Ходьба','Run':'Бег','Sprint':'Спринт','Attacks':'Атаки','Hits':'Попадания','Falls':'Падения','Get_Up':'Подъём','Dead':'Смерть','Idle_Ground':'На земле','Get_Down':'Опускание','Scream':'Крики','Detections':'Обнаружение','Bite':'Укусы','Jumps':'Прыжки'}
def group(f):return f.stem.split('_')[1] if f.parent.name=='Locomotion' else f.parent.name
files=sorted(src.rglob('*.psa'),key=lambda f:(list(groups).index(group(f)),f.stem.split('_')[-1]!='Front',f.stem))
if '--basic' in sys.argv:files=[x for x in files if x.stem in ('IP_Idle_01','IP_Run_Front','IP_Sprint_Front','IP_Walk_Front')]
names,t,q,clips=validate(files)
def vec(a):return a[..., [0,2,1]]*.01
def quat(a):return a[..., [0,2,1,3]]*[-1,-1,-1,1]
def acc(a,typ='VEC3',dtype='f',bounds=False,normalized=False):
 a=np.ascontiguousarray(a,dtype='<'+dtype)
 buf.extend(bytes(-len(buf)%4))
 i=len(D['accessors'])
 D['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=a.nbytes))
 buf.extend(a.tobytes())
 d=dict(bufferView=len(D['bufferViews'])-1,componentType={'f':5126,'H':5123,'B':5121}[dtype],count=len(a),type=typ)
 if bounds:d.update(min=np.atleast_1d(a.min(0)).tolist(),max=np.atleast_1d(a.max(0)).tolist())
 if normalized:d['normalized']=True
 D['accessors'].append(d)
 return i
def usage(f):
 s=f.stem
 suffix=next((v for k,v in {'LeftShoulder':'левое плечо','RightShoulder':'правое плечо','LeftLeg':'левая нога','RightLeg':'правая нога','Head':'голова','Spine':'корпус','Front':'вперёд','Back':'назад','Left':'влево','Right':'вправо','Neck':'шея','Leg':'нога','Start':'отрыв','Loop':'полёт','End':'приземление'}.items() if k in s),'')
 if 'Attack_' in s and ('Left' in s or 'Right' in s):suffix=('усиленная ' if 'Charged' in s else '')+('левой рукой' if 'Left' in s else 'правой рукой')
 return groups[group(f)]+(' · '+suffix if suffix else '')
audit=json.load(open('audit.json'))
assert audit['BodyParts']['bones']==audit['Base']['bones']
keys=['Body','Head','Shirt','LowerBody','Eyes','Teeth']
def texture(file,png=False):
 img=Image.open(file)
 buf.extend(bytes(-len(buf)%4));offset=len(buf)
 encoded=io.BytesIO()
 if png:img.save(encoded,'PNG')
 else:img.convert('RGB').save(encoded,'JPEG',quality=94,subsampling=0)
 buf.extend(encoded.getvalue())
 view=len(D['bufferViews']);D['bufferViews'].append(dict(buffer=0,byteOffset=offset,byteLength=len(buf)-offset))
 j=len(D['images']);D['images'].append(dict(bufferView=view,mimeType='image/png' if png else 'image/jpeg',name=Path(file).stem))
 D['textures'].append(dict(source=j))
 return dict(index=j)
def mat(key):
 info=dict(name=key);pbr=info['pbrMetallicRoughness']={}
 if key=='Teeth':pbr.update(metallicFactor=0,roughnessFactor=.65,baseColorFactor=[.31,.371,.432,1]);return info
 def image(kind):
  pattern='*_'+('Head' if key=='Body' else key)+'_MAT_'+kind+'_'+dict(Body='V7_1' if kind.startswith('Albedo') else 'V7_3',Head='V2',Eyes='V5' if kind.startswith('Albedo') else 'V1').get(key,'V7')+'.png'
  return next(Path('assets/Textures').glob(pattern))
 alpha=key in ('Shirt','LowerBody')
 pbr['baseColorTexture']=texture(image('AlbedoTransparency'),alpha)
 if alpha:info.update(alphaMode='MASK',alphaCutoff=.055 if key=='Shirt' else .081,doubleSided=True)
 info['normalTexture']=texture(image('Normal'))
 info['occlusionTexture']=pbr['metallicRoughnessTexture']=texture('maps/'+key+'.png')
 return info
def region(name):
 if name=='Head_01':return 'head'
 side=name[-1].lower()
 if name.endswith(('ForeArm_L','ForeArm_R','Hand_L','Hand_R')):return 'forearm_'+side
 if name.endswith(('Arm_L','Arm_R')):return 'arm_'+side
 if 'Knee' in name or 'Foot_' in name:return 'leg_'+side
 return 'core'
def save(file):
 buf.extend(bytes(-len(buf)%4));D['buffers']=[dict(byteLength=len(buf))]
 meta=json.dumps(D,separators=(',',':'),allow_nan=False).encode()
 meta+=b' '*(-len(meta)%4)
 (out/file).write_bytes(struct.pack('<4sIII4s',b'glTF',2,len(meta)+len(buf)+28,len(meta),b'JSON')+meta+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
def geometry(label):
 global D,buf
 o=Glb(label+'.glb');d=o.d;buf=bytearray()
 skin=d['skins'][0];nodes=[d['nodes'][i] for i in skin['joints']]
 target=[n['name'] for n in nodes];N=len(target)
 mapping=np.array([names.index(x) if x in names else -1 for x in target])
 parent=[target.index(audit[label]['bones'][name][0]) if i else -1 for i,name in enumerate(target)]
 assert all(j<i for i,j in enumerate(parent))
 for i,j in enumerate(mapping):
  if j>1:assert names[parents[j]]==target[parent[i]]
 bind=np.linalg.inv(o.get(skin['inverseBindMatrices']).astype(float).reshape(-1,4,4).transpose(0,2,1))
 rest=bind[:,:3,3].copy();basis=R.from_matrix(bind[:,:3,:3]*100).as_matrix()
 bind[:,:3,:3]=basis
 D=dict(asset=dict(version='2.0',generator='LAST BARRICADE | '+label),scene=0,scenes=[{'nodes':[0]}],nodes=[],meshes=[],accessors=[],bufferViews=[])
 offset=np.zeros_like(rest)
 for i,name in enumerate(target):
  j=parent[i]
  offset[i]=(rest[i]-rest[j])@basis[j] if i else rest[i]
  loc=basis[j].T@basis[i] if i else basis[i]
  node=dict(name=name,translation=offset[i].tolist(),rotation=R.from_matrix(loc).as_quat().tolist())
  children=[k for k,h in enumerate(parent) if h==i]
  if children:node['children']=children
  D['nodes'].append(node)
 D['skins']=[dict(inverseBindMatrices=acc(np.linalg.inv(bind).transpose(0,2,1),'MAT4'),joints=list(range(N)),skeleton=0)]
 bykey={k:[] for k in keys}
 for n in d['nodes']:
  if 'mesh' not in n:continue
  name=n['name']
  for j,prim in enumerate(d['meshes'][n['mesh']]['primitives']):
   key=next(k for k in keys if '_'+k+'_' in audit[label]['meshes'][name]['materials'][j])
   a={k:o.get(z) for k,z in prim['attributes'].items()}
   bykey[key].append((name,a,o.get(prim['indices']).ravel()))
 vs=[];js=[];ws=[];maxLoss=0
 for m,key in enumerate(keys):
  records=bykey[key];count=0;inds=[];parts=[]
  for name,a,index in records:
   parts.append(dict(part=region(name),name=name,start=len(inds),count=len(index)))
   inds.extend(index.astype(int)+count);count+=len(a['POSITION'])
   if 'WEIGHTS_1' in a:maxLoss=max(maxLoss,a['WEIGHTS_1'].sum(1).max())
  atr={}
  for k,typ in [('POSITION','VEC3'),('NORMAL','VEC3'),('TANGENT','VEC4'),('TEXCOORD_0','VEC2'),('WEIGHTS_0','VEC4'),('JOINTS_0','VEC4')]:
   arr=np.concatenate([a[k] for _,a,_ in records])
   if k=='POSITION':vs.append(arr)
   if k=='JOINTS_0':js.append(arr)
   if k=='WEIGHTS_0':
    arr/=arr.sum(axis=1,keepdims=True)
    ws.append(arr)
   atr[k]=acc(arr,typ,'B' if k=='JOINTS_0' else 'f',bounds=k=='POSITION')
   D['bufferViews'][atr[k]]['target']=34962
  idx=acc(inds,'SCALAR','H');D['bufferViews'][idx]['target']=34963
  D['meshes'].append(dict(name=key,primitives=[dict(attributes=atr,indices=idx,material=m)]))
  D['scenes'][0]['nodes'].append(len(D['nodes']))
  D['nodes'].append(dict(name='Z_'+key,mesh=m,skin=0,extras=dict(parts=parts)))
 D['materials']=[dict(name=k) for k in keys]
 v=np.concatenate(vs);jj=np.concatenate(js).astype(int);ww=np.concatenate(ws)
 print(label,len(v),maxLoss)
 # Precompute the linear map from joint world matrices to deformed vertex heights.
 points=np.concatenate([np.einsum('vki,vkij->vkj',v[:,None,:]-rest[jj],basis[jj]),np.ones((*jj.shape,1))],axis=2)
 support=csr_matrix(((points*ww[:,:,None]).ravel(),(np.repeat(np.arange(len(v)),16),(jj[:,:,None]*4+np.arange(4)).ravel())),shape=(len(v),N*4))
 support.eliminate_zeros()
 return target,parent,mapping,rest,basis,offset,support,len(v)
base=geometry('Base')
save('Zombie_BaseGeometry.glb')
target,parent,mapping,rest,basis,offset,support,nverts=geometry('BodyParts')
assert np.max(abs(base[3]-rest))<1e-6
D.update(animations=[],images=[],textures=[])
D['materials']=[mat(k) for k in keys]
sourceP,sourceG=fk(t,q)
valid=mapping>=0
# Y/Z exchange changes handedness from UE to glTF. Convert the delta as a matrix.
def axes(g):return g[..., [0,2,1],:][...,:,[0,2,1]]
def world(tr,r):
 G=R.from_quat(r.reshape(-1,4)).as_matrix().reshape(*r.shape[:-1],3,3)
 P=np.empty((*r.shape[:-1],3));P[:,0]=tr
 for i,j in enumerate(parent[1:],1):
  P[:,i]=P[:,j]+G[:,j]@offset[i]
  G[:,i]=G[:,j]@G[:,i]
 return P,G
def floor(tr,r):
 P,G=world(tr,r)
 M=np.concatenate([G[:,:,1],P[:,:,1,None]],axis=2).reshape(len(P),-1)
 return np.minimum((support@M.T).min(0),(base[6]@M.T).min(0))
def convert(pos,rot):
 _,G=fk(pos,rot)
 delta=axes(G@sourceG.transpose(0,2,1))
 W=delta[:,mapping]@basis
 for i in np.where(~valid)[0]:W[:,i]=delta[:,mapping[parent[i]]]@basis[i]
 L=W.copy()
 L[:,1:]=W[:,parent[1:]].transpose(0,1,3,2)@W[:,1:]
 r=R.from_matrix(L.reshape(-1,3,3)).as_quat().reshape(len(pos),-1,4)
 r[1:]*=np.cumprod(np.where((r[:-1]*r[1:]).sum(-1)<0,-1,1),axis=0)[...,None]
 tr=rest[0]+vec(pos[:,1]-t[1])*(rest[0,1]/(t[1,2]/100))
 return tr,r
def gait(tr,r,fps):
 P,_=world(tr,r);vx=[];conf=[]
 for foot in ['ball_l','ball_r','foot_l','foot_r']:
  v=P[:,target.index(foot)]
  h=v[:,1]-v[:,1].min()
  vx.append(np.diff(v[:,[0,2]],axis=0)*fps)
  conf.append(np.exp(-((h[1:]+h[:-1])/.045)**2))
 conf=np.array(conf);v=np.array(vx)
 direction=-np.median(v[conf>.43],axis=0)
 # Contact-weighted horizontal pelvis correction with periodic closure.
 w=conf*np.exp(-np.linalg.norm(v+direction,axis=2)**2/(.22+np.linalg.norm(direction)*.36)**2)
 n=len(tr)-1;L=(np.roll(np.eye(n),-1,axis=0)-np.eye(n))*fps
 A=L.T@(w.sum(0)[:,None]*L)+np.eye(n)*16+.14*(L.T@L@L.T@L)/(fps**2)
 b=-L.T@((v+direction)*w[...,None]).sum(0)
 change=np.linalg.solve(A,b)
 tr[:,[0,2]]+=np.vstack([change,change[0]])
 residual=np.linalg.norm(v+direction+L@change,axis=2)
 return round(float(np.linalg.norm(direction)),4),round(float(np.median(residual[w>.3])),4)
cat=dict(model='ZombieMale_AAB_BodyParts',bones=len(target),vertices=nverts,triangles=21145,clips=[])
blender=dict(target=np.array(target),rest=rest,basis=basis,parent=parent)
for f,(pos,rot,duration) in clips.items():
 n=len(pos);fps=(n-1)/duration
 tr,r=convert(pos,rot);speed=slip=None
 if group(f) in ['Walk','Run','Sprint']:
  tr[-1]=tr[0];r[-1]=np.where(((r[0]*r[-1]).sum(1)<0)[:,None],-r[0],r[0])
  speed,slip=gait(tr,r,fps)
 low=floor(tr,r)
 mode='wrap' if speed else 'nearest'
 # Keep flight phases. Standing motions are lowered onto the floor if both feet float.
 if group(f) not in ('Falls','Jumps','Sprint','Run'):
  lift=.0018-low
 else:lift=np.maximum(0,.0018-low)
 lift=np.maximum(lift,gaussian_filter1d(lift,1,mode=mode))
 for a in [.5,.25,.75]:
  mid=r[1:]*a+r[:-1]*(1-a)
  bottom=floor(tr[1:]*a+tr[:-1]*(1-a),mid)
  gap=np.maximum(0,.0015-bottom-lift[:-1]*(1-a)-lift[1:]*a)
  lift+=np.maximum(np.r_[0,gap],np.r_[gap,0])
 if speed:lift[0]=lift[-1]=max(lift[0],lift[-1])
 tr[:,1]+=lift
 cat['clips'].append(dict(name=f.stem,path=f.relative_to(src).as_posix(),category=group(f),label=groups[group(f)],purpose=usage(f),frames=n,fps=round(fps,6),duration=round(duration,7),speed=speed,medianSupportSlip=slip,verticalCorrectionCm=[round(float(lift.min()*100),3),round(float(lift.max()*100),3)],status='retargeted'))
 blender[f.stem]=np.concatenate([tr,r.reshape(n,-1)],axis=1)
 anim=dict(name=f.stem,samplers=[],channels=[])
 times=acc(np.linspace(0,duration,n),'SCALAR',bounds=True)
 def track(i,kind,a):
  idx=len(anim['samplers'])
  anim['channels'].append(dict(sampler=idx,target=dict(node=i,path=kind)))
  anim['samplers'].append(dict(input=times,output=acc(a,'VEC4' if kind=='rotation' else 'VEC3')))
 track(0,'translation',tr)
 for i in range(len(target)):
  if not valid[i] or abs(r[:,i]@np.array(D['nodes'][i]['rotation'])).min()>1-1e-10:continue
  track(i,'rotation',r[:,i])
 D['animations'].append(anim)
 if speed or abs(lift).max()>.12:print(f.stem,speed,slip,lift.min(),lift.max())
save('Zombie_Animated.glb')
np.savez('motion.npz',**blender)
(out/'Zombie_Animation_Catalog.json').write_text(json.dumps(cat,ensure_ascii=False,indent=2,allow_nan=False))
