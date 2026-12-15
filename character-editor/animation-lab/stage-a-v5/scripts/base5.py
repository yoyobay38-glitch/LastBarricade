"""Common read-only extraction routines, Blender 5.0. Requires V4 at the pinned hash."""
import bpy,numpy as np,sys,json,math,hashlib
from pathlib import Path
from mathutils import Vector as V,Quaternion as Q,Matrix
from mathutils.bvhtree import BVHTree as BV
from math import radians as rad,degrees
args=sys.argv[sys.argv.index('--')+1:]
source=Path(args[0]).resolve()
out=Path(args[1]).resolve();out.mkdir(exist_ok=True,parents=True)
(out/'images').mkdir(exist_ok=True);(out/'data').mkdir(exist_ok=True)
sha=hashlib.sha256(source.read_bytes()).hexdigest()
assert sha=='e9e21d6b8233729cc5d5463e6001831cb1a98d2c8713981728e0e19e6d27c5b9','V4 source checksum'
bpy.ops.wm.open_mainfile(filepath=str(source),use_scripts=False)
sc=bpy.context.scene
sc.frame_set(700)
arm=bpy.data.objects['Armature'];body=bpy.data.objects['Heroine_Body']
prop=bpy.data.objects['LB_Prop'];scale=bpy.data.objects['LB_Prop_Scale']
sides=('Left','Right');fingers=('Thumb','Index','Middle','Ring','Pinky')
def short(n):return n.replace('mixamorig:','')
B={short(o.name):o for o in arm.data.bones}
P={short(o.name):o for o in arm.pose.bones}
H={k:np.array(o.head_local)for k,o in B.items()}
def refresh():bpy.context.view_layer.update()
def geo(o):
 u=o.evaluated_get(bpy.context.evaluated_depsgraph_get());m=u.data;m.calc_loop_triangles()
 v=np.empty(len(m.vertices)*3,'f');m.vertices.foreach_get('co',v);e=np.empty(len(m.loop_triangles)*3,'i');m.loop_triangles.foreach_get('vertices',e)
 return (v.reshape(-1,3)@np.array(u.matrix_world.to_3x3()).T+np.array(u.matrix_world.translation)),e.reshape(-1,3)
def tree(v,t):return BV.FromPolygons(v.tolist(),t.tolist(),all_triangles=True)
def write(n,d):
 (out/'data'/(n+'.json')).write_text(json.dumps(d,ensure_ascii=False,indent=1,default=lambda a:a.tolist()),encoding='utf-8')
def norm(v):return float(np.linalg.norm(v))
names=[short(g.name)for g in body.vertex_groups]
cats=np.array([names[max(v.groups,key=lambda g:g.weight).group]for v in body.data.vertices])
p=np.empty(len(cats)*3,'f');body.data.vertices.foreach_get('co',p);p=p.reshape(-1,3).astype(float)
m=body.matrix_world
p=p@np.array(m.to_3x3()).T+np.array(m.translation)
assert np.allclose(np.array(arm.matrix_world),np.eye(4)) and len(P)==72
floor=float(p[:,2].min());h=float(np.ptp(p[:,2]));cm=170./h
assert cats[p[:,2].argmax()]=="Head" and any(n in cats[p[:,2].argmin()] for n in ("Foot","Toe"))
def propmeshes():
 return [o for o in sc.objects if o.type=='MESH' and o.name.startswith('Object') and not o.hide_render]
def extent():
 # Project evaluated vertices in world space onto orthonormal root axes.
 a=np.vstack([geo(o)[0]for o in propmeshes()])
 M=prop.matrix_world;local=(a-np.array(M.translation))@np.array(M.to_quaternion().to_matrix())
 extent=np.ptp(local,axis=0);i=int(np.argmax(extent))
 return dict(axes=extent*cm,axis=i,lo=local.min(0),hi=local.max(0),length=float(extent[i])*cm,ratio=float(extent[i])/h,scale=list(scale.scale),parts=len(propmeshes()),vertices=len(a),cm_per_unit=cm,root=list(prop.scale))
def pose(down=0,el=0,knee=0,hip=0,wrist=0):
 arm.animation_data.use_nla=False
 for b in P.values():b.matrix_basis=Matrix.Identity(4)
 for s,sig in zip(sides,[1,-1]):
  for part,axis,angle in [('Arm','Y',down*sig),('ForeArm','Z',-el*sig),('Hand','Z',-wrist*sig),('UpLeg','X',-hip if sig==1 else 0),('Leg','X',knee if sig==1 else 0)]:
   n=s+part;r=B[n].matrix_local.to_quaternion()
   P[n].rotation_quaternion=r.inverted()@Q(np.eye(3)['XYZ'.index(axis)],rad(angle))@r
 refresh()
def rig():
 return {k:[list(b.head),list(b.tail)]for k,b in P.items()}
def residual():
 return dict(length_cm=max(abs(b.length-B[k].length) for k,b in P.items())*cm,scale=max(abs(x-1)for b in P.values() for x in b.scale),matrix_scale=max(abs(x-1)for b in P.values()for x in b.matrix.to_scale()),morphs={k.name:round(k.value,4)for k in list(body.data.shape_keys.key_blocks)[1:] if abs(k.value)>.001})
variants=dict(T={},neutral=dict(down=73),e45=dict(down=68,el=45),e90=dict(down=68,el=90),step=dict(down=67,el=25,knee=65,hip=40,wrist=22),armrest=dict(down=85))
