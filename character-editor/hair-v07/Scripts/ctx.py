from pathlib import Path
import sys
sys.dont_write_bytecode=True
D=Path(__file__).resolve().parent
S=D.parents[2]/'Scripts'
sys.path.insert(0,str(S))
from data_h import *
dest=D.parent
hist=out/'v04_Review/Heroine_Hair_Prototype_v04_WavyShag.glb'
final=dest/'Heroine_Hair_Prototype_v07_WavyShag.glb'
G=renders/'v07';R=rep/'v07';P=proto/'v07';T=tex/'v07';X=root/'Transfer/v07'
def read(p):return json.loads(p.read_text('utf-8-sig'))
v5=out/"v05_Review/Heroine_Hair_Prototype_v05_WavyShag.glb"
V=D.parents[1]/"v05_Review/Scripts"
old6=out/'v06_Review/Heroine_Hair_Prototype_v06_WavyShag.glb'
def path(tag):return old6 if tag=='v06' else v5 if tag=="v05" else hist if tag=='v04' else final if tag=='v07' else P/(tag+'.glb')
def lay(tag):return read(dest/'Inputs/v06_layout.json' if tag=='v06' else rep/'v05/v05_layout.json' if tag=='v05' else rep/'v04/Review_layout.json' if tag=='v04' else R/(tag+'_layout.json'))['cards']
def kit(tag):return dict(np.load(dest/'Inputs/v06.npz' if tag=='v06' else root/'Transfer/v05/v05.npz' if tag=='v05' else root/'Transfer/v04/Hair_Review.npz' if tag=='v04' else X/(tag+'.npz'),allow_pickle=False))
def norm(x):return x/np.maximum(np.linalg.norm(x,axis=-1,keepdims=True),1.e-10)
def smooth(t):
 t=np.clip(t,0,1);return t*t*(3-2*t)
def arg():return sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]
def capture(name):return (S/(name+'_v04.py')).read_text('utf-8-sig')
def tree(x,f):
 from mathutils.bvhtree import BVHTree
 return BVHTree.FromPolygons(x.tolist(),f.tolist(),all_triangles=True)
def digest(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def each(tag):
 z=kit(tag); offsets=[0]*5
 for c in lay(tag):
  i=c['layer'];n,k=c['n'],c['cols'];a=offsets[i];b=a+n*k;offsets[i]=b
  v={l:z[str(i)+l][a:b].reshape(n,k,-1).astype(float) for l in 'PNUCJW'}
  v['P']*=1000
  yield c.copy(),v
