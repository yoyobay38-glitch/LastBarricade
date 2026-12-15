from data_h import *
import copy
home=Path(__file__).resolve().parent
if not __debug__:raise RuntimeError('Run without -O')
def guard(g,b):
 a,f=mesh(g,b,1)
 keep=a['POSITION'][:,1]>.78
 if not g.get('skins') or len(g['skins'][0].get('joints',[]))!=79:raise ValueError('Incompatible skeleton, expected 79 joints')
 if len(g['meshes'][1]['primitives'][0].get('targets',[]))!=9:raise ValueError('Incompatible body, expected 9 corrective targets')
 return dict(skeleton=sha(json.dumps([g['nodes'],g['skins'],g['scenes']],sort_keys=True).encode()),bind=sha(arr(g,b,g['skins'][0]['inverseBindMatrices'])),head=sha(a['POSITION'][keep].tobytes()),hair=[sha(mesh(g,b,i)[0]['POSITION']) for i in (0,2,3)],faces=sha(f),eye=[sha(mesh(g,b,i)[0]['POSITION']) for i in range(4,14)])
def pack(file,dst,folder=home,tag="v07",tex=None):
 if tex is None:tex=folder
 if file.resolve()==dst.resolve():raise ValueError('No overwrite')
 g,b=load(file)
 if len(g['meshes'])!=14:raise ValueError('Incompatible mesh count')
 if len(g.get('buffers',[]))!=1 or 'uri' in g['buffers'][0]:raise ValueError('Incompatible buffer layout, expected one embedded BIN')
 if any(len(m.get('primitives',[]))!=1 for m in g['meshes']):raise ValueError('Incompatible primitive layout, expected v04 before hair replacement')
 try:actual=guard(g,b)
 except (IndexError,KeyError,AssertionError,TypeError) as e:raise ValueError('Incompatible v04 mesh or skeleton data '+str(e)) from e
 for key,val in json.loads((home/'guard.json').read_text()).items():
  if actual[key]!=val:raise ValueError('Incompatible '+key+' (including shoulders for head check)')
 if len(g.get('materials',[]))!=7:raise ValueError('Incompatible material layout, expected 7 materials')
 def add(k,o):
  g[k].append(o);return len(g[k])-1
 def view(d):
  b.extend(bytes(-len(b)%4))
  i=add('bufferViews',dict(buffer=0,byteOffset=len(b),byteLength=len(d)))
  b.extend(d);return i
 def att(v,dt,typ,bounds=False):
  a=v.astype({5126:'<f4',5121:'u1',5125:'<u4'}[dt])
  o=dict(bufferView=view(a.tobytes()),componentType=dt,count=len(a),type=typ)
  if bounds:o.update(min=a.min(0).tolist(),max=a.max(0).tolist())
  return add('accessors',o)
 kit=np.load(folder/(tag+'.npz'),allow_pickle=False)
 ids=[]
 sampler=add('samplers',dict(magFilter=9729,minFilter=9987,wrapS=33071,wrapT=33071))
 for key in ['BaseColor','Normal','ORM','Flow','Cap','Ground']:
  name='Silk_'+key
  i=add('images',dict(name=name,mimeType='image/png',bufferView=view((tex/(name+'.png')).read_bytes())))
  ids.append(add('textures',dict(sampler=sampler,source=i)))
 def spec(k):return dict(KHR_materials_specular=dict(specularFactor=k))
 base=add('materials',dict(name='Root shadow',doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[.0032,.0044,.006,1],metallicFactor=0,roughnessFactor=.72),extensions=spec(.17)))
 g['meshes'][2]['primitives'][0]['material']=base

 mats=[]
 for fine in [False,True]:
  mat=dict(name='Silk | '+('Veil' if fine else 'Locks'),doubleSided=True,alphaMode='BLEND' if fine else 'MASK',
   pbrMetallicRoughness=dict(baseColorTexture=dict(index=ids[0]),metallicRoughnessTexture=dict(index=ids[2]),metallicFactor=0,roughnessFactor=float(kit['rough'])),
   normalTexture=dict(index=ids[1],scale=float(kit.get('normal_strength',.65))),occlusionTexture=dict(index=ids[2],strength=.58),extensions=spec(float(kit['spec'])))
  mat['extensions']['KHR_materials_anisotropy']=dict(anisotropyStrength=float(kit.get('anisotropy',.48)),anisotropyRotation=0,anisotropyTexture=dict(index=ids[3]))
  if 'KHR_materials_anisotropy' not in g['extensionsUsed']:g['extensionsUsed'].append('KHR_materials_anisotropy')
  if not fine:mat['alphaCutoff']=.314
  mats.append(add('materials',mat))
 if '3P' in kit:mats.append(add('materials',dict(name='Silk | Single fibres',doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[.011,.016,.021,1],metallicFactor=0,roughnessFactor=.63),extensions=spec(.24))))
 ground=copy.deepcopy(g['materials'][mats[0]])
 ground.update(name='Silk | Ground',alphaCutoff=.34)
 ground['pbrMetallicRoughness']['baseColorTexture']['index']=ids[5]
 ground['extensions']['KHR_materials_specular']['specularFactor']=.32
 groundIndex=add('materials',ground)
 if 'CapP' in kit:
  attrs={k:att(kit['Cap'+code],dt,t,k=='POSITION') for k,code,dt,t in [('POSITION','P',5126,'VEC3'),('NORMAL','N',5126,'VEC3'),('JOINTS_0','J',5121,'VEC4'),('WEIGHTS_0','W',5126,'VEC4')]}
  attrs['TEXCOORD_0']=att(kit['CapU'],5126,'VEC2')
  if 'CapC' in kit:
   attrs['COLOR_0']=att(kit['CapC'],5126,'VEC3')
   m=g['materials'][base]
   m['pbrMetallicRoughness'].update(baseColorFactor=[1.,1.,1.,1.],roughnessFactor=.615)
   m['extensions']=spec(.27)
   if tag in ['p01','p02','p03']:m.update(alphaMode='MASK',alphaCutoff=.37)
   else:m.update(alphaMode='BLEND')
   m['pbrMetallicRoughness'].update(baseColorTexture={'index':ids[4]},roughnessFactor=.69)
  g['meshes'][2]['primitives']=[dict(attributes=attrs,indices=att(kit['CapF'].ravel(),5125,'SCALAR'),material=base)]
 pending={}
 groups={3:[]}
 groups[0]=[]
 for layer in (4,0,1,2,3):
  key=str(layer)
  if key+'P' not in kit:continue
  F=kit[key+'F']
  template=groundIndex if layer==4 else mats[max(0,layer-1)]
  partition=bool(kit.get('partition',False))
  soft=bool(kit.get('softEnd',False)) and layer in (0,1)
  if layer==4 and bool(kit.get('sheltered',False)):
   F=F[kit[key+'C'][F,3].max(1)>=.34]
   outside=np.zeros(len(F),dtype=bool)
  elif partition and layer!=3:
   # Remove physically invisible MASK triangles, then split the convex crown at row boundaries.
   if layer!=2:
    lim=np.where((kit[key+'U'][F,1].mean(1)>.585)&(kit[key+'P'][F,1].mean(1)<.905),.002,.314) if soft else (.34 if layer==4 else .314)
    F=F[kit[key+'C'][F,3].max(1)>=lim]
   pos=kit[key+'P'][F].mean(1)
   outside=(pos[:,1]>.979)&(np.abs(pos[:,0])<.044)
  else:outside=np.zeros(len(F),dtype=bool)
  terminal=(kit[key+'U'][F,1].mean(1)>.585)&(kit[key+'P'][F,1].mean(1)<.905) if soft else np.zeros(len(F),dtype=bool)
  for upper in (0,1,2):
   subset=F[(outside.astype(int)+terminal.astype(int)*2)==upper]
   if not len(subset):continue
   material=template
   if upper==2:material=mats[1]
   if upper==1:
    m=copy.deepcopy(g['materials'][template])
    m['doubleSided']=False;m['name']+=' | Crown'
    if m['name']=='Silk | Locks | Crown' and any(a['name']==m['name'] for a in g['materials']):material=next(i for i,a in enumerate(g['materials']) if a['name']==m['name'])
    else:material=add('materials',m)
   keys,idx=np.unique(subset,return_inverse=True)
   slot=0 if layer==4 else 3
   group=0 if bool(kit.get('batch',False)) else layer
   pending.setdefault((slot,material,group),[]).append((key,keys,idx.ravel()))
 for (slot,material,group),parts in pending.items():
  formats=[('POSITION','P',5126,'VEC3'),('NORMAL','N',5126,'VEC3'),('TEXCOORD_0','U',5126,'VEC2'),('COLOR_0','C',5126,'VEC4'),('JOINTS_0','J',5121,'VEC4'),('WEIGHTS_0','W',5126,'VEC4')]
  if parts[0][0]!='3':formats.append(('TANGENT','T',5126,'VEC4'))
  attrs={k:att(np.concatenate([kit[key+code][keys] for key,keys,idx in parts]),dt,t,k=='POSITION') for k,code,dt,t in formats}
  indices=[];offset=0
  for key,keys,idx in parts:
   indices.append(idx+offset);offset+=len(keys)
  groups[slot].append(dict(attributes=attrs,indices=att(np.concatenate(indices),5125,'SCALAR'),material=material))
 if bool(kit.get('sheltered',False)):
  # Explicit targets for the new root bed streams only.
  for part in g['meshes'][2]['primitives']:
   for a in part['attributes'].values():g['bufferViews'][g['accessors'][a]['bufferView']]['target']=34962
   g['bufferViews'][g['accessors'][part['indices']]['bufferView']]['target']=34963
 for idx,p in groups.items():
  if not p:
   g['meshes'][idx]['primitives']=[]
   continue
  for part in p:
   for attId in part['attributes'].values():g['bufferViews'][g['accessors'][attId]['bufferView']]['target']=34962
   g['bufferViews'][g['accessors'][part['indices']]['bufferView']]['target']=34963
  g['meshes'][idx]['primitives']=p
 save(dst,g,b)
if __name__=='__main__':
 args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]
 if len(args)!=2:raise ValueError('Usage: transfer_v07.py Input.glb New.glb')
 file,dst=map(Path,args)
 if dst.exists() or dst.suffix.lower()!='.glb':raise FileExistsError('Use a free GLB path')
 if (home/'v07.npz').is_file():pack(file,dst)
 else:
  base=home.parents[2]
  pack(file,dst,base/'Transfer/v07','v07',base/'Textures/v07/candidate')
 sys.stdout.reconfigure(errors="backslashreplace")
 print(dst,sha(dst.read_bytes()))
