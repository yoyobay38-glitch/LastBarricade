import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
import bpy
from mathutils import Matrix,Vector
from mathutils.bvhtree import BVHTree
tag='v06'
path=final
results={}
def evaluate():
 bpy.context.view_layer.update()
 graph=bpy.context.evaluated_depsgraph_get()
 def coords(i):
  ob=bpy.context.scene.objects[g['meshes'][i]['name']].evaluated_get(graph)
  me=ob.data
  p=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',p)
  f=np.empty(len(me.polygons)*3,'i');me.polygons.foreach_get('vertices',f)
  M=np.asarray(ob.matrix_world)
  return 1000*(p.reshape(-1,3)@M[:3,:3].T+M[:3,3]),f.reshape(-1,3)
 body=tree(*coords(1));cap,F=coords(2);base=tree(*coords(0))
 a=np.array([body.find_nearest(pt)[3] for pt in cap])
 # For each face centroid, shoot along the current outward direction. This check is geometric, without texture discard.
 p,q,r=cap[F].transpose(1,0,2);N=norm(np.cross(q-p,r-p))
 cent=(p+q+r)/3
 hits=np.array([base.ray_cast(pt-.25*d,d,48)[0] is not None for pt,d in zip(cent,N)])
 results[name]=dict(cap_to_body_mm=np.percentile(a,[0,50,95,100]).tolist(),base_geometric=int(hits.sum()),tests=len(cent))
 return []
srcpose=capture('pose')
exec("for tag in ['v06']:\n"+srcpose[srcpose.index(" g,b=load(path)"):srcpose.index(" def evaluate():")]+srcpose[srcpose.index(" poses={}"):srcpose.index("  print(tag,name")])
put(R/'pose_coverage.json',results)
for k,v in results.items():print(k,v)
