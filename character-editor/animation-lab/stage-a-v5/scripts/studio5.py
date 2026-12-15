"""Generate orthographic plates from V4 on a separate scene. The source path is read only."""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from base5 import *
from math import sin,cos,radians as d
import bpy_extras.object_utils as utils
def studio(samp=7):
 sc.render.engine='CYCLES';sc.cycles.samples=samp;sc.cycles.max_bounces=2;sc.cycles.diffuse_bounces=2;sc.cycles.glossy_bounces=2
 sc.cycles.use_denoising=True;sc.cycles.use_adaptive_sampling=True;sc.render.use_persistent_data=True
 sc.cycles.seed=11
 sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=96
 sc.render.film_transparent=False;sc.render.threads_mode='FIXED';sc.render.threads=3
 sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=-.18
 world=bpy.data.worlds.new('Studio slate');world.use_nodes=True;sc.world=world
 w=world.node_tree.nodes.get('Background');w.inputs[0].default_value=(.165,.181,.205,1);w.inputs[1].default_value=.75
 nt=world.node_tree;lp=nt.nodes.new('ShaderNodeLightPath');mx=nt.nodes.new('ShaderNodeMixRGB');mx.inputs[1].default_value=(.165,.181,.205,1);mx.inputs[2].default_value=(.043,.054,.074,1)
 nt.links.new(lp.outputs['Is Camera Ray'],mx.inputs[0]);nt.links.new(mx.outputs[0],w.inputs[0])
 def light(n,pt,at,watts,sz,color):
  data=bpy.data.lights.new(n,'AREA');data.energy=watts;data.shape='DISK';data.size=sz;data.color=color
  ob=bpy.data.objects.new(n,data);sc.collection.objects.link(ob);ob.location=pt;ob.rotation_euler=(V(at)-V(pt)).to_track_quat('-Z','Y').to_euler()
 light('Main',(-1.04,-1.28,1.56),(0,-.10,.68),47,.97,(1,.85,.77))
 light('Fill',(1.0,-.9,1.22),(0,-.05,.60),34,1.05,(.73,.85,1.))
 light('Kicker',(-.4,.85,1.65),(0,0,.8),61,.63,(.74,.83,1.))
 light('Softbox',(.74,.52,.86),(0,0,.6),17,.65,(1,.8,.67))
 bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.00012));floor=bpy.context.object
 floor.name='Stage sweep';ma=bpy.data.materials.new('V5 · backplate');ma.use_nodes=True
 p=ma.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(.045,.056,.076,1);p.inputs['Roughness'].default_value=.86;p.inputs['Emission Color'].default_value=(.032,.04,.055,1);p.inputs['Emission Strength'].default_value=1.0;floor.data.materials.append(ma)
 cam=bpy.data.cameras.new('Pose camera');ob=bpy.data.objects.new('V5 camera',cam);sc.collection.objects.link(ob);sc.camera=ob
 cam.clip_start=.004;cam.clip_end=160;cam.lens=76;cam.sensor_fit='HORIZONTAL'
 return ob
def camera(az,el,target,width,dim=(864,1152),persp=0,aim=True):
 cam=sc.camera
 h=d(az);v=d(el);target=V(target)
 vec=V((sin(h)*cos(v),-cos(h)*cos(v),sin(v)))
 if persp:
  cam.data.type='PERSP';cam.data.lens=persp;dist=width*persp/36
 else:cam.data.type='ORTHO';cam.data.ortho_scale=width;dist=2.3
 cam.location=target+vec*dist;cam.rotation_euler=(-vec).to_track_quat('-Z','Y').to_euler()
 sc.render.resolution_x,sc.render.resolution_y=dim
 bpy.context.view_layer.update()
def shot(tag,az,el,ct,w,dim):
 camera(az,el,ct,w,dim)
 r=sc.render
 cameras[tag]=dict(matrix=np.array(sc.camera.matrix_world.inverted()).tolist(),width=w,w=dim[0],h=dim[1],bones=rig())
 sc.render.filepath=str(out/'images'/(tag+'.jpg'))
 bpy.ops.render.render(write_still=True)
 write('scale_camera' if tag=='scale' else 'cameras',cameras)
 print('SHOT',tag)
cameras={}
if 'save' in args[2:]:
 import base5 as lib
 original=sc
 v4sum=extent();orig=geo(body)[0];oldbody=body
 bpy.ops.scene.new(type='FULL_COPY')
 sc=lib.sc=bpy.context.scene
 sc.name='V5 | 170 cm + 120 cm'
 def copyof(n):
  return next(o for o in sc.objects if o.name.startswith(n+'.') and o.name[len(n)+1:].isdigit())
 arm=lib.arm=copyof('Armature');body=lib.body=copyof('Heroine_Body')
 prop=lib.prop=copyof('LB_Prop');scale=lib.scale=copyof('LB_Prop_Scale')
 P=lib.P={short(o.name):o for o in arm.pose.bones}
 assert oldbody.data!=body.data and len(P)==72
 for o in (prop,scale):
  if o.animation_data:o.animation_data.use_nla=False
 pose(**variants['neutral'])
 fct=120/v4sum['length']
 prop.rotation_mode='QUATERNION'
 prop.rotation_quaternion=Q((0,0,1),rad(90))@Q((1,0,0),rad(-90))
 prop.location=(0,0,0)
 scale.scale=tuple(x*fct for x in v4sum['scale'])
 refresh()
 a=np.vstack([geo(o)[0]for o in propmeshes()])
 prop.location=(.259-(a[:,0].max()+a[:,0].min())*.5,0,-a[:,2].min())
 refresh();a=np.vstack([geo(o)[0]for o in propmeshes()])
 print('TARGET',np.ptp(a,axis=0)*cm,extent(),a.min(0),a.max(0))
 assert abs(np.ptp(a[:,2])*cm-120)<.001
 sc.unit_settings.system='METRIC';sc.unit_settings.scale_length=cm*.01;sc.unit_settings.length_unit='CENTIMETERS'
 sc['V5 certification']='Scale only. Static duplicate. Select original scene for V4, frame 700.'
 sc['V5 prop cm']=120.;sc['V4 prop cm']=v4sum['length'];sc['V4 SHA256']=sha
 sc['V5 cm per unit']=cm
 sc.use_preview_range=False
 studio(6);camera(0,0,(.046,0,.512),.87,(900,1140))
 for area in bpy.context.screen.areas:
  if area.type=='VIEW_3D':
   x=area.spaces.active;x.overlay.show_overlays=False;x.shading.type='SOLID';x.shading.color_type='TEXTURE'
   x.region_3d.view_distance=1.38;x.region_3d.view_location=(.045,0,.514);x.region_3d.view_perspective='ORTHO';x.region_3d.view_rotation=V((0,1,0)).to_track_quat('-Z','Y')
 target=Path(args[3]).resolve()
 assert source!=target and not target.exists()
 orig_name=original.name;new_name=sc.name;gn=body.name;tn=[o.name for o in propmeshes()]
 sc.render.filepath='//V5_'
 bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
 print('BLEND bytes',target.stat().st_size)
 bpy.ops.wm.open_mainfile(filepath=str(target),use_scripts=False)
 sc=lib.sc=bpy.context.scene
 assert sc.name==new_name
 body=bpy.data.objects[gn];a=np.vstack([geo(bpy.data.objects[o])[0]for o in tn])
 assert abs(np.ptp(a[:,2])*cm-120)<.001 and abs(np.ptp(geo(body)[0][:,2])*cm-170)<.001
 arm=next(o for o in sc.objects if o.type=='ARMATURE')
 lib.P={short(o.name):o for o in arm.pose.bones}
 assert len(lib.P)==72
 print('READ',sc.name,len(lib.P),np.ptp(a[:,2])*cm, np.ptp(geo(body)[0][:,2])*cm)
 shot('scale',0,0,(.046,0,.512),.87,(900,1140))
 bpy.context.window.scene=bpy.data.scenes[orig_name];refresh()
 v=geo(bpy.data.objects['Heroine_Body'])[0]
 print('V4 restored',np.max(abs(orig-v)),bpy.context.scene.frame_current)
 assert np.max(abs(orig-v))<1e-5
else:
 for ob in propmeshes():ob.hide_render=True
 studio(5)
 pose(**variants['neutral'])
 for tag,az in [('front',0),('back',180),('side',-90)]:shot(tag,az,0,(0,0,.515),.739,(700,1060))
 pose()
 shot('T',0,0,(0,0,.51),.991,(1150,1280))
 for side,sg in [('left',1),('right',-1)]:
  shot(side+'_hand',0,89.99,(sg*.337,.031,.8),.142,(850,642))
 for tag in ('e45','e90','step'):
  pose(**variants[tag])
  shot(tag,40,4,(0,-.035,.518),.748,(670,996))
  if tag!='step':
   ct=(P['LeftForeArm'].head+P['LeftArm'].head*.5+P['LeftHand'].head*.5)*.5
   shot(tag+'_elbow',68,6,ct,.283,(796,650))
  else:
   shot('knee',86,4,P['LeftLeg'].head,.37,(710,630))
