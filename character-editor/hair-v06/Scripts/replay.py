import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
import runpy,ctx,tempfile
if not __debug__:raise RuntimeError('No -O')
with tempfile.TemporaryDirectory(prefix='replay_',dir=P) as tmp:
 d=Path(tmp);ctx.P=ctx.T=ctx.X=ctx.R=d
 sys.argv=['replay','--','i10']
 runpy.run_path(str(D/'atlas.py'),run_name='__main__')
 maps=sorted((T/'candidate').glob('Silk_*.png'))
 assert len(maps)==13 and all(digest(f)==digest(d/'candidate'/f.name) for f in maps)
 runpy.run_path(str(D/'rebuild.py'),run_name='__main__')
 assert digest(d/'i10.glb')==digest(final)
 assert read(d/'i10_layout.json')==read(R/'v06_layout.json')
 with np.load(d/'i10.npz') as v, np.load(X/'v06.npz') as old:
  assert set(v.files)==set(old.files) and all(np.array_equal(v[k],old[k]) for k in v.files)
 check=dict(geometry=True,textures=len(maps),layout=True,glb=digest(final))
put(R/'replay.json',check)
print(check)
