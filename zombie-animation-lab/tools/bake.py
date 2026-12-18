import sys,os,bpy,numpy as np,json
from mathutils import Matrix
append='--append' in sys.argv
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('release/v1/Zombie_Retargeted.blend' if append else 'release/Zombie_Original.blend'))
motion=np.load('additions.npz' if append else 'motion.npz')
names=motion['target'].tolist();parent=motion['parent'];rest=motion['rest'];basis=motion['basis']
rig=bpy.data.objects['root']
B=np.array([[1.,0,0],[0,0,-1],[0,1,0]])
F=np.array([(rig.matrix_world@rig.data.bones[n].matrix_local).to_quaternion().to_matrix() for n in names])
assert np.max(abs(np.array([rig.matrix_world@rig.data.bones[n].head_local for n in names])-rest@B.T))<1e-5
clips=json.load(open('release/Zombie_Animation_Catalog.json'))['clips']
def matrices(a):
 x,y,z,w=a.transpose(2,0,1)
 return np.stack([1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],axis=-1).reshape(*a.shape[:2],3,3)
for c in clips:
 if append and c['name'] in bpy.data.actions:continue
 a=motion[c['name']];n=len(a);G=matrices(a[:,3:].reshape(n,-1,4))
 for i,j in enumerate(parent[1:],1):G[:,i]=G[:,j]@G[:,i]
 delta=B@G@basis.transpose(0,2,1)@B.T
 local=delta.copy()
 local[:,1:]=delta[:,parent[1:]].transpose(0,1,3,2)@delta[:,1:]
 q=F.transpose(0,2,1)@local@F
 action=bpy.data.actions.new(c['name']);action.use_fake_user=True
 times=np.linspace(1,1+30*c['duration'],n)
 def keyframes(bone,channel,values):
  for i,channel_data in enumerate(values.T):
   fc=action.fcurves.new('pose.bones["'+bone+'"].'+channel,index=i,action_group=bone)
   fc.keyframe_points.add(n)
   fc.keyframe_points.foreach_set('co',np.stack([times,channel_data],axis=1).astype('f').ravel())
   for key in fc.keyframe_points:key.interpolation='LINEAR'
   fc.update()
 keyframes('pelvis','location',(a[:,:3]-rest[0])@B.T@F[0]*100)
 for i,bone in enumerate(names):
  if not append and abs(q[:,i]-np.eye(3)).max()<1e-5:continue
  qs=np.array([list(Matrix(m).to_quaternion()) for m in q[:,i]])
  qs[1:]*=np.cumprod(np.where((qs[:-1]*qs[1:]).sum(-1)<0,-1,1))[:,None]
  keyframes(bone,'rotation_quaternion',qs)
if append:
 from pathlib import Path
 bpy.data.texts.new('LB_Preview_Action.py').write(Path(__file__).with_name('preview_action.py').read_text())
rig.animation_data_create()
rig.animation_data.action=bpy.data.actions['IP_Run_Front']
for ob in bpy.context.scene.objects:ob.select_set(False)
bpy.context.view_layer.objects.active=rig;rig.select_set(True)
scene=bpy.context.scene
scene.frame_end=44;scene.frame_set(12)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('release/Zombie_Retargeted.blend'),compress=True)
print(len(clips),'ACTIONS',len(bpy.data.actions))
