import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
import shutil,ast
result={}
if not __debug__:raise ValueError('Run without -O')
for tag in ('v04','v05','v06'):
 g,b=load(path(tag))
 metrics=read(R/(tag+'_full.json'))
 assert metrics['sha256']==digest(path(tag))
 assert all(metrics[k+'_grid']['count']==88 for k in ('all','base','game','near','bright','rim'))
 assert len(metrics['motion']['times'])==180
 sec=read(R/(tag+'_section.json'))
 assert sec['sha256']==digest(path(tag)) and all(sec[k]['count']==88 for k in ['insideOnly','section','sectionBase'])
 if tag=='v04':continue
 data=read(R/(tag+'_film.json'));assert data['sha256']==digest(path(tag))
 noaa=read(R/(tag+'_noaa.json'))
 assert noaa['sha256']==digest(path(tag)) and noaa['status']['samples']==0
 assert all(v[2]>0 for x in data['tests'].values() for v in x)
 assert all(p.stat().st_size>100000 for p in (dest/'Videos').glob(tag+'*.webp'))
 data['tests']['noaa']=noaa['tests']['all']
 result[tag]={k:np.round(np.mean(np.array(a)[:,1:],axis=0),5).tolist() for k,a in data['tests'].items()}
print(result)
put(dest/'Measurements/temporal.json',result)
g,b=load(final);c=read(R/'verified.json')
assert c['glb']==digest(final)==read(R/'replay.json')['glb']==read(R/'package.json')['clean']
assert digest(final.with_suffix('.blend'))==c['blend']
stats=read(R/'v06_coverage.json')
for zone,v in stats['v06'].items():
 assert v['combined']==v['n']==stats['v05'][zone]['combined'] and v['base_cards']>=stats['v05'][zone]['base_cards']
assert not read(R/'v06_validator.json')['issues']['numErrors']
assert len(g['skins'][0]['joints'])==79
assert read(R/'v06_don.json')['sha256']==c['glb'] and read(R/'v06_don.json')['canvas']
for i in [0,2,3]:
 for p in g['meshes'][i]['primitives']:
  d={k:arr(g,b,v) for k,v in p['attributes'].items()}
  if 'TANGENT' not in d:continue
  f=arr(g,b,p['indices']).reshape(-1,3)
  a,z,w=d['POSITION'][f].astype(float).transpose(1,0,2)
  u,v,s=d['TEXCOORD_0'][f].astype(float).transpose(1,0,2)
  v-=u;s-=u
  det=v[:,0]*s[:,1]-s[:,0]*v[:,1]
  assert (abs(det)>1.e-14).all()
  t=norm(((z-a)*s[:,1:2]-(w-a)*v[:,1:2])/det[:,None])
  b1=norm(((w-a)*v[:,0:1]-(z-a)*s[:,0:1])/det[:,None])
  T1=d['TANGENT'][f];B1=np.cross(d['NORMAL'][f],T1[:,:,:3])*T1[:,:,3:]
  assert (np.sum(T1[:,:,:3].mean(1)*t,1)>0).all() and (np.sum(B1.mean(1)*b1,1)>0).all()
assert len(list((dest/'Textures').glob('*.png')))==13
for f in (dest/'Textures').glob('*.png'):assert digest(f)==digest(T/'candidate'/f.name)
for f in D.glob('*.py'):ast.parse(f.read_text('utf-8-sig'))
for f in dest.glob('*.zip'):
 with zipfile.ZipFile(f) as z:
  assert z.testzip() is None
  for x in z.namelist():
   if x=='README.md':continue
   name=(dest/'Textures' if x.endswith('.png') else dest if x.endswith('.md') else X if x.endswith('.npz') else D)/x
   assert z.read(x)==name.read_bytes()
for tag in ['v04','v05','v06']:
 for n in 'front back left right L45 R45 backProfile backProfileR top under nape temple templeR hairline studio studio_bright studio_soft studio_rim studio_side studio_crown studio_parting studio_bangs studio_strands tips tipsLight third_person over_shoulder rear_close rear_three_quarter flashlight dark_corridor hospital emergency day fluorescent'.split():
  p=G/tag/(n+'.png')
  v=p.read_bytes()
  assert v.startswith(b'\x89PNG') and v.endswith(b'IEND\xaeB\x60\x82')
  assert v[16:24]==(G/'v06'/(n+'.png')).read_bytes()[16:24],n
for n in 'verified package replay v06_validator v06_morph_test v06_poses pose_coverage v06_audit v06_coverage metrics v06_don v06_full v06_section v06_film v06_noaa v05_film v05_noaa v05_full v04_full gallery'.split():
 f=R/(n+'.json')
 if f.exists():shutil.copyfile(f,dest/'Validation'/f.name)
print('Integrity and tangent checks passed')
