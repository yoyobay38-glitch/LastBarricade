"""Blender Text Editor. Select an Action on root, then Run Script to match the visible limbs and timeline."""
import bpy
from mathutils import Matrix

rig=bpy.data.objects['root']
action=rig.animation_data.action
if action is None:raise ValueError('Выберите действие на арматуре root')
rig.animation_data.action=None
for bone in rig.pose.bones:bone.matrix_basis=Matrix.Identity(4)
rig.animation_data.action=action
legs,arms='','LR'
if action.name.startswith('LB_Crawl_'):
 _,_,legs,arms=action.name.split('_')
for obj in bpy.data.collections['BodyParts'].objects:
 if obj.type!='MESH':continue
 name=obj.name
 side=name[-1]
 lower=name.startswith(('Foot_','Knee_','Trousers_Knee_'))
 upper=name.startswith(('Arm_','ForeArm_','Hand_','Shirt_Open_Arm_','Shirt_Open_ForeArm_'))
 hide=(lower and side in legs) or (upper and side not in arms)
 obj.hide_set(hide)
 obj.hide_render=hide
scene=bpy.context.scene
scene.frame_start,scene.frame_end=map(round,action.frame_range)
scene.frame_set(scene.frame_start)
