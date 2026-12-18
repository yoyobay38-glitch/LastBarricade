import bpy,os,json,numpy as np
from mathutils import Quaternion
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps=30
bpy.ops.import_scene.gltf(filepath=os.path.abspath('release/Zombie_Animated.glb'),bone_heuristic='BLENDER')
rig=next(o for o in bpy.data.objects if o.type=='ARMATURE')
print('GLB CHECK',len(rig.data.bones),sum(len(o.data.polygons) for o in bpy.data.objects if o.type=='MESH' and o.find_armature()==rig),len(bpy.data.actions))
assert len(rig.data.bones)==63 and len(bpy.data.actions)==71
a=np.load('motion.npz')
def verify(arm):
 scene=bpy.context.scene
 scene.render.fps=30
 print(arm.animation_data.action.frame_range[:]);scene.frame_set(int(arm.animation_data.action.frame_range[0])+11)
 mo=a['IP_Run_Front'][11]
 g=np.array([np.array(Quaternion([w,x,y,z]).to_matrix()) for x,y,z,w in mo[3:].reshape(-1,4)])
 p=a['rest'];r=a['basis'];v=[mo[:3]]
 for i,j in enumerate(a['parent'][1:],1):
  v.append(v[j]+g[j]@r[j].T@(p[i]-p[j]));g[i]=g[j]@g[i]
 actual=np.array([arm.matrix_world@arm.pose.bones[n].head for n in a['target']])
 diff=abs(actual-np.array(v)[:,[0,2,1]]*[1,-1,1]).max()
 print('POSE DIFF',diff)
 assert diff<.0001
for t in rig.animation_data.nla_tracks:t.mute=True
rig.animation_data.action=next(ac for ac in bpy.data.actions if ac.name.startswith('IP_Run_Front'))
verify(rig)
for f in ['Original','Retargeted']:
 bpy.ops.wm.open_mainfile(filepath=os.path.abspath('release/Zombie_'+f+'.blend'))
 print(f,len(bpy.data.actions),len(bpy.data.armatures),len([im for im in bpy.data.images if im.packed_file]))
 if f=='Retargeted':verify(bpy.data.objects['root'])
