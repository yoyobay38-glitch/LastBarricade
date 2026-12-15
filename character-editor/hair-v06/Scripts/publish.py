import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
import shutil,transfer_v06
chosen='i10'
# Do not replace unrelated versions with the same display name.
for source,target in [(path(chosen),final),(X/(chosen+'.npz'),X/'v06.npz'),(R/(chosen+'_layout.json'),R/'v06_layout.json')]:
 if target.exists():
  if digest(source)!=digest(target):raise FileExistsError(target)
 else:shutil.copyfile(source,target)
(G/'v06').mkdir(exist_ok=True)
for f in (T/'candidate').glob('Silk_*.png'):shutil.copyfile(f,dest/'Textures'/f.name)
print(chosen,digest(final))
