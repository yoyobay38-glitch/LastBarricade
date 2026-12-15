import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
import shutil,struct
I=dest/'Inputs';I.mkdir(exist_ok=True)
for f in [root/'Transfer/v05/v05.npz',rep/'v05/v05_layout.json']:
 shutil.copyfile(f,I/f.name)
with src.open('rb') as f:
 f.seek(12);size=struct.unpack('<I',f.read(4))[0];f.seek(0)
 (I/'source.header').write_bytes(f.read(size+28))
put(I/'source.json',{'sha256':digest(src)})
