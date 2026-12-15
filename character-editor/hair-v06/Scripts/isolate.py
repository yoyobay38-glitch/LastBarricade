"""Rebuild v06 in a temporary directory, using only the review distribution."""
import sys, tempfile, struct, json, zipfile, shutil, runpy, hashlib
from pathlib import Path
if not __debug__:raise RuntimeError('Run without -O')
sys.dont_write_bytecode=True
D=Path(__file__).resolve().parent
A=D.parent
I=A/'Inputs'
out=A if A.name!='hair-v06' else A.parents[1]/'assets/heroine'
release=out/'Heroine_Hair_Prototype_v06_WavyShag.glb'
def digest(path):
 with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def read(path):return json.loads(path.read_text('utf-8-sig'))
def main():
 proof=read(A/'Validation/verified.json')
 assert digest(release)==proof['glb'] and digest(release.with_suffix('.blend'))==proof['blend']
 with tempfile.TemporaryDirectory(prefix='hair06_') as name:
  root=Path(name)
  target=root/'Output/v06_Review/Scripts'
  for d in [target,root/'Source',root/'Scripts',root/'Prototypes/v06',root/'Reports/v06',root/'Transfer/v06',root/'Transfer/v05',root/'Reports/v05']:
   d.mkdir(parents=True)
  for n in ('atlas.py','base.py','guides.py','ctx.py','transfer_v06.py','guard.json','rebuild.py'):
   shutil.copyfile(D/n,target/n)
  shutil.copyfile(D/'data_h.py',root/'Scripts/data_h.py')
  shutil.copyfile(I/'v05.npz',root/'Transfer/v05/v05.npz')
  shutil.copyfile(I/'v05_layout.json',root/'Reports/v05/v05_layout.json')
  # The body buffer is already embedded in v06. Only the original header is needed.
  with release.open('rb') as f:
   f.seek(12);size=struct.unpack('<I',f.read(4))[0];f.seek(28+size)
   data=f.read(proof['protected_bin'])
  assert hashlib.sha256(data).hexdigest()==proof['protected_bin_sha']
  source=root/'Source/Heroine_Eyes_Prototype_v04.glb'
  source.write_bytes((I/'source.header').read_bytes()+data)
  assert digest(source)==read(I/'source.json')['sha256']
  sys.path.insert(0,str(target))
  sys.argv=['isolate','--','i10']
  for n in ['atlas','rebuild']:runpy.run_path(str(target/(n+'.py')),run_name='__main__')
  assert digest(root/'Prototypes/v06/i10.glb')==proof['glb']
  with zipfile.ZipFile(A/'Hair_v06_Textures_4K.zip') as archive:
   assert archive.testzip() is None
   files=[n for n in archive.namelist() if n.endswith('.png')]
   assert len(files)==13
   for n in files:assert archive.read(n)==(root/'Textures/v06/candidate'/n).read_bytes()
  # Exercise the independent package as well. Use only its named payloads.
  transfer=root/'test';transfer.mkdir()
  with zipfile.ZipFile(A/'Hair_v06_package.zip') as z:
   assert z.testzip() is None
   for n in z.namelist():
    assert Path(n).name==n and n not in ('.','..')
    (transfer/n).write_bytes(z.read(n))
  sys.path.insert(0,str(transfer))
  sys.argv=['transfer','--',str(source),str(transfer/'rebuilt.glb')]
  runpy.run_path(str(transfer/'transfer_v06.py'),run_name='__main__')
  assert digest(transfer/'rebuilt.glb')==proof['glb']
  print('PASS: protected BIN, source, generation, 13 maps, transfer',proof['glb'])
if __name__=='__main__':main()
