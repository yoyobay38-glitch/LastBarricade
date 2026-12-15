import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
import bpy
from mathutils.bvhtree import BVHTree
texdir=T/'candidate'
base,old=load(src)
for name,dg in read(R/'base.json').items():assert digest(root/name)==dg,name
def bvh(g,b,p):
 pts=arr(g,b,p['attributes']['POSITION'])
 indices=arr(g,b,p['indices']).reshape(-1,3)
 return BVHTree.FromPolygons((pts*1000).tolist(),indices.tolist(),all_triangles=True)
eyetrees=[bvh(base,old,m['primitives'][0]) for m in base['meshes'][4:]]
def verify(tag):
 path=final
 g,b=load(path)
 assert b[:len(old)]==old
 for k in ['skins','nodes','scenes','scene','animations']:assert base.get(k)==g.get(k)
 for k in ['materials','images','textures','accessors','bufferViews','samplers']:
  assert base[k]==g[k][:len(base[k])]
 for i in [1,*range(4,14)]:assert base['meshes'][i]==g['meshes'][i]
 assert len(g['skins'][0]['joints'])==79 and len(g['meshes'][1]['primitives'][0]['targets'])==9
 assert [m['alphaMode'] for m in g['materials'] if m['name'] in ('Silk | Locks','Silk | Veil') and 'alphaMode' in m]==['MASK','BLEND']
 assert not g.get('extensionsRequired')
 for im in g['images'][-6:]:
  view=g['bufferViews'][im['bufferView']]
  offset=view.get('byteOffset',0)
  assert b[offset:offset+view['byteLength']]==(texdir/(im['name']+'.png')).read_bytes()
 geo=read(R/'v06_audit.json')['geometry']
 for row in geo:
  assert not any(row[v] for v in ['bad','degenerate','duplicates','body']),row
  assert row['weight']<1e-5 and row['minWeight']>=0 and row['normal']<1.e-5 and (row['tangent'] or 0)<1.e-4,row
 for group in ('poses','morph_test'):
  results=read(R/('v06_'+group+'.json'))
  assert len(results)==(8 if group=='poses' else 10)
  assert all(r['hits']==0 for test in results.values() for r in test)
 new=[row for row in geo if row['slot']!=2]
 contacts=[]
 for i in (0,2,3):
  for p in g['meshes'][i]['primitives']:
   tr=bvh(g,b,p)
   contacts.append(sum(len(tr.overlap(t)) for t in eyetrees))
 assert not any(contacts)
 assert all(not m['body'] for m in geo)
 counts=dict(new_triangles=sum(x['triangles'] for x in new),hair_triangles=sum(x['triangles'] for x in geo),total=sum(len(arr(g,b,p['indices']))//3 for m in g['meshes'] for p in m['primitives']),materials=len(g['materials']),used=len({p['material'] for m in g['meshes'] for p in m['primitives']}))
 stats=dict(bytes=path.stat().st_size,vertices=sum(m['verts'] for m in geo),glb=sha(path.read_bytes()),original_bin_equal=True,protected_meshes_equal=True,bones=79,morphs=9,eye_hits=contacts,texture_bytes_equal=True,**counts)
 print(tag,counts)
 if '--raw' not in sys.argv:
  for source in ['blend','glb']:
   if source=='blend':
    bpy.ops.wm.open_mainfile(filepath=str(path.with_suffix('.blend')),load_ui=False)
    stats['blend']=sha(path.with_suffix('.blend').read_bytes())
   else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path),merge_vertices=False)
   scene=bpy.context.scene
   assert len(scene.objects['Armature'].data.bones)==79
   assert list(scene.objects['Heroine_Body'].data.shape_keys.key_blocks.keys())[1:]==g['meshes'][1]['extras']['targetNames']
   for name in ['Silk_BaseColor','Silk_Normal','Silk_ORM','Silk_Flow','Silk_Cap','Silk_Ground']:
    im=bpy.data.images[name]
    assert tuple(im.size)==((2048,2048) if name in ("Silk_Cap","Silk_Ground") else (4096,4096)) and im.packed_file
    assert im.packed_file.data==(texdir/(name+'.png')).read_bytes()
   for suffix in ('Locks','Veil','Ground'):
    m=bpy.data.materials['Silk | '+suffix]
    pbr=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    assert pbr.inputs['Alpha'].is_linked and pbr.inputs['Normal'].is_linked and pbr.inputs['Roughness'].is_linked
    assert (m.surface_render_method=='BLENDED')==(suffix=='Veil')
   for i in (0,2,3):
    obj=scene.objects[g['meshes'][i]['name']]
    assert any(m.type=='ARMATURE' for m in obj.modifiers)
    assert len(obj.data.polygons)==sum(m['triangles'] for m in geo if m['slot']==i)
   stats[source+'_check']='passed'
 stats.update(hair_materials=len(g['materials'])-len(base['materials']),protected_bin=len(old),protected_bin_sha=sha(old),animation_count=len(g.get('animations',[])),extensions=g.get('extensionsUsed'),validated=read(R/'v06_validator.json')['issues']['numErrors']==0)
 assert stats['validated']
 for i in [0,2,3]:
  for part in g['meshes'][i]['primitives']:
   m=g['materials'][part['material']]
   assert m['pbrMetallicRoughness']['metallicFactor']==0
   uv=arr(g,b,part['attributes']['TEXCOORD_0'])
   assert np.isfinite(uv).all() and uv.min()>=0 and uv.max()<=1
 print(stats)
 put(R/'verified.json',stats)
verify('v06')
