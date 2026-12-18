import bpy,os,json,numpy as np
from mathutils import Quaternion,Matrix
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps=30
bpy.ops.import_scene.gltf(filepath=os.path.abspath('release/Zombie_Animated.glb'),bone_heuristic='BLENDER')
rig=next(o for o in bpy.data.objects if o.type=='ARMATURE')
print('GLB CHECK',len(rig.data.bones),sum(len(o.data.polygons) for o in bpy.data.objects if o.type=='MESH' and o.find_armature()==rig),len(bpy.data.actions))
assert len(rig.data.bones)==63 and len(bpy.data.actions)==84
base=np.load('motion.npz')
added=np.load('additions.npz')
def verify(arm,name):
 a=added if name.startswith('LB_') else base
 arm.animation_data.action=None
 for bone in arm.pose.bones:bone.matrix_basis=Matrix.Identity(4)
 arm.animation_data.action=next(ac for ac in bpy.data.actions if ac.name.startswith(name))
 print('CHECKING',name)
 scene=bpy.context.scene
 scene.render.fps=30
 print(arm.animation_data.action.frame_range[:]);scene.frame_set(int(arm.animation_data.action.frame_range[0])+11)
 mo=a[name][11]
 g=np.array([np.array(Quaternion([w,x,y,z]).to_matrix()) for x,y,z,w in mo[3:].reshape(-1,4)])
 p=a['rest'];r=a['basis'];v=[mo[:3]]
 for i,j in enumerate(a['parent'][1:],1):
  v.append(v[j]+g[j]@r[j].T@(p[i]-p[j]));g[i]=g[j]@g[i]
 actual=np.array([arm.matrix_world@arm.pose.bones[n].head for n in a['target']])
 diff=abs(actual-np.array(v)[:,[0,2,1]]*[1,-1,1]).max()
 print('POSE DIFF',diff)
 assert diff<.0001
for t in rig.animation_data.nla_tracks:t.mute=True
checks=['IP_Run_Front','LB_Crawl_LR_LR','LB_Crawl_L_R','LB_Collapse']
for name in checks:verify(rig,name)
def curves(action):
 import hashlib
 digest=hashlib.sha256()
 for c in action.fcurves:
  digest.update((c.data_path+str(c.array_index)).encode())
  arr=np.empty(len(c.keyframe_points)*2,dtype=np.float32)
  c.keyframe_points.foreach_get('co',arr)
  digest.update(arr.tobytes())
 return digest.digest()
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('release/v1/Zombie_Retargeted.blend'))
previous={ac.name:curves(ac) for ac in bpy.data.actions}
assert len(previous)==71
for f in ['Original','Retargeted']:
 bpy.ops.wm.open_mainfile(filepath=os.path.abspath('release/Zombie_'+f+'.blend'))
 print(f,len(bpy.data.actions),len(bpy.data.armatures),len([im for im in bpy.data.images if im.packed_file]))
 if f=='Retargeted':
  assert len(bpy.data.actions)==84
  assert all(curves(bpy.data.actions[n])==h for n,h in previous.items())
  print('Original keyframe data unchanged:',len(previous))
  for name in checks:verify(bpy.data.objects['root'],name)
  preview=bpy.data.texts['LB_Preview_Action.py'].as_string()
  for name,n in [('LB_Crawl_LR_LR',6),('LB_Crawl_R_None',13),('IP_Run_Front',0)]:
   bpy.data.objects['root'].animation_data.action=bpy.data.actions[name]
   exec(preview,{})
   assert sum(o.hide_get() for o in bpy.data.collections['BodyParts'].objects)==n
  print('Preview masks PASS')
