import os,glob,bpy,numpy as np, json
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
data={}
def material(m):
 key=next(k for k in ['Body','LowerBody','Head','Shirt','Teeth','Eyes'] if '_'+k+'_' in m.name)
 m.use_nodes=True
 tree=m.node_tree; tree.nodes.clear()
 shader=tree.nodes.new('ShaderNodeBsdfPrincipled')
 output=tree.nodes.new('ShaderNodeOutputMaterial');output.location=(420,0)
 tree.links.new(shader.outputs[0],output.inputs[0])
 shader.inputs['Roughness'].default_value=.65
 if key=='Teeth':
  shader.inputs['Base Color'].default_value=(.31,.371,.432,1)
  return
 def tex(file,x,y,srgb=False):
  image=bpy.data.images.load(str(Path(file).resolve()),check_existing=True)
  image.colorspace_settings.name='sRGB' if srgb else 'Non-Color'
  node=tree.nodes.new('ShaderNodeTexImage');node.image=image;node.location=(x,y)
  return node
 c=tex(glob.glob('assets/Textures/*_'+('Head' if key=='Body' else key)+'_MAT_AlbedoTransparency_'+dict(Body='V7_1',Head='V2',Eyes='V5').get(key,'V7')+'.png')[0],-670,430,True)
 tree.links.new(c.outputs[0],shader.inputs['Base Color'])
 if key in ['Shirt','LowerBody']:
  cut=tree.nodes.new('ShaderNodeMath');cut.operation='GREATER_THAN';cut.location=(-300,300);cut.inputs[1].default_value=.055 if key=='Shirt' else .081
  tree.links.new(c.outputs[1],cut.inputs[0]);tree.links.new(cut.outputs[0],shader.inputs['Alpha'])
 normal=tex(glob.glob('assets/Textures/*_'+('Head' if key=='Body' else key)+'_MAT_Normal_'+dict(Body='V7_3',Head='V2',Eyes='V1').get(key,'V7')+'.png')[0],-670,-500)
 nm=tree.nodes.new('ShaderNodeNormalMap');nm.location=(-300,-500)
 tree.links.new(normal.outputs[0],nm.inputs['Color']);tree.links.new(nm.outputs[0],shader.inputs['Normal'])
 orm=tex('maps/'+key+'.png',-680,-40)
 sep=tree.nodes.new('ShaderNodeSeparateColor');sep.location=(-300,-50)
 tree.links.new(orm.outputs[0],sep.inputs[0]);tree.links.new(sep.outputs[1],shader.inputs['Roughness']);tree.links.new(sep.outputs[2],shader.inputs['Metallic'])
for f in sorted(glob.glob('assets/*.fbx'),reverse=True):
 label='BodyParts' if 'Parts' in f else 'Base'
 bpy.ops.object.select_all(action='DESELECT')
 bpy.ops.import_scene.fbx(filepath=os.path.abspath(f),use_anim=False,ignore_leaf_bones=False,automatic_bone_orientation=False,use_image_search=False)
 objs=list(bpy.context.selected_objects)
 col=bpy.data.collections.new(label);bpy.context.scene.collection.children.link(col)
 rig=next(o for o in objs if o.type=='ARMATURE')
 stats=dict(bones={b.name:[b.parent.name if b.parent else None,list(rig.matrix_world@b.head_local)] for b in rig.data.bones},meshes={})
 materials=set()
 for o in objs:
  for c in list(o.users_collection):c.objects.unlink(o)
  col.objects.link(o)
  if o.type!='MESH':continue
  if 'Head_01' in o.name: print('SLOTS',[(m.name,sum(1 for tri in o.data.loop_triangles if tri.material_index==k)) for k,m in enumerate(o.data.materials)])
  materials.update(o.data.materials)
  poses=np.array([list(o.matrix_world@v.co) for v in o.data.vertices])
  weights=[[e.weight for e in v.groups if e.weight>0] for v in o.data.vertices]
  stats['meshes'][o.name]=dict(vertices=len(weights),faces=len(o.data.polygons),tri=len(o.data.loop_triangles),hist=np.bincount([len(x) for x in weights],minlength=5).tolist(),err=max(abs(sum(x)-1) for x in weights),bounds=[poses.min(0).tolist(),poses.max(0).tolist()],materials=[m.name for m in o.data.materials])
 data[label]=stats
 for m in materials:material(m)
 rig.show_in_front=False;rig.data.display_type='STICK'
 import bmesh
 originals={}
 for obj in objs:
  if obj.type=='MESH' and any(len(p.vertices)>4 for p in obj.data.polygons):
   originals[obj]=obj.data;obj.data=obj.data.copy()
   bm=bmesh.new();bm.from_mesh(obj.data)
   bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4])
   bm.to_mesh(obj.data);bm.free();obj.data.update()
 bpy.ops.export_scene.gltf(filepath=os.path.abspath(label+'.glb'),export_format='GLB',use_selection=True,export_animations=False,export_all_influences=True,export_def_bones=False,export_tangents=True,export_yup=True,export_materials='PLACEHOLDER')
 for obj,orig in originals.items():obj.data=orig
 if label=='Base':col.hide_viewport=True;col.hide_render=True
json.dump(data,open('audit.json','w'),indent=2)
for im in list(bpy.data.images):
 if not im.has_data and not im.users:bpy.data.images.remove(im);continue
 if im.users and im.source=='FILE' and os.path.isfile(bpy.path.abspath(im.filepath)):im.pack()
bpy.context.scene.render.fps=30
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('release/Zombie_Original.blend'),compress=True)
