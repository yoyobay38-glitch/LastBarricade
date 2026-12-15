"""Audit preserved scene and new static comparison after re-opening the saved project."""
import os,sys,hashlib
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from base5 import *
def digest(o):
 def h(x):return hashlib.sha256(x).hexdigest()
 m=o.data
 def read(a,k,dim=3,dt='f'):
  v=np.empty(dim*len(a),dt);a.foreach_get(k,v);return v.tobytes()
 weights=b''.join(__import__('struct').pack('<If',w.group,w.weight) for v in m.vertices for w in v.groups)
 items=dict(vertices=h(read(m.vertices,'co')),indices=h(read(m.loops,'vertex_index',1,'i')),UV=h(b''.join(read(k.data,'uv',2)for k in m.uv_layers)),weights=h(weights),groups=[g.name for g in o.vertex_groups])
 if m.shape_keys:items['shapes']={k.name:h(read(k.data,'co')) for k in m.shape_keys.key_blocks}
 return items
def armature(a):
 return [(b.name,b.parent.name if b.parent else '',list(b.head_local),list(b.tail_local),list(np.array(b.matrix_local).ravel()))for b in a.data.bones]
def sig(s):
 af=s.objects['Armature']
 objs=[o for o in s.objects if o.type=='MESH']
 gp={o.name:digest(o)for o in objs}
 frames={}
 for i in [1,318,350,363,460,604,619,670,700]:
  s.frame_set(i);refresh()
  frames[i]=np.array([np.array(b.matrix)for b in af.pose.bones]+[np.array(s.objects[n].matrix_world)for n in sorted(gp)])
 return frames,gp,armature(af),[(k.name,[(q.name,q.frame_start,q.frame_end,q.action.name)for q in k.strips])for k in af.animation_data.nla_tracks]
old=sc.name
F,G,R,L=sig(sc)
file=Path(args[2]).resolve()
bpy.ops.wm.open_mainfile(filepath=str(file),use_scripts=False)
new=bpy.context.scene
assert new.name.startswith('V5')
a=next(o for o in new.objects if o.type=='ARMATURE')
assert armature(a)==R and len(R)==72
for n,ref in G.items():
 dup=next(o for o in new.objects if o.name.startswith(n+'.') and o.type=='MESH')
 assert digest(dup)==ref,n
bb=next(o for o in new.objects if o.name.startswith('Heroine_Body.'))
assert len(bb.data.shape_keys.animation_data.drivers)==22 and all(d.driver.is_valid for d in bb.data.shape_keys.animation_data.drivers)
z0=geo(bb)[0][:,2];z1=np.concatenate([geo(o)[0][:,2]for o in new.objects if o.type=='MESH' and o.name.startswith('Object') and not o.hide_render])
test=dict(height_cm=float(np.ptp(z0)*cm),prop_cm=float(np.ptp(z1)*cm))
assert abs(test['height_cm']-170)<.001 and abs(test['prop_cm']-120)<.001
bpy.context.window.scene=bpy.data.scenes[old]
F2,G2,R2,L2=sig(bpy.context.scene)
assert G==G2 and R==R2 and L==L2
err={k:float(np.max(abs(F[k]-F2[k])))for k in F}
assert max(err.values())<.00001
assert hashlib.sha256(source.read_bytes()).hexdigest()==sha
test.update(original_sha256=sha,output_sha256=hashlib.sha256(file.read_bytes()).hexdigest(),matrices_max_delta=err,mesh_count=len(G),data_identical=True,NLA=L,body=G['Heroine_Body'],bones=len(R),morphs=len(G['Heroine_Body']['shapes'])-1)
write('verification',test)
print('VERIFIED',test['output_sha256'],test['prop_cm'],test['height_cm'],test['matrices_max_delta'])
