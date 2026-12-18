"""Bundle both forms of the viewer, assets and module. The baseline stays in its own archive."""
from pathlib import Path
import hashlib,zipfile
root=Path('release')
files=sorted(p for p in root.rglob('*') if p.is_file() and p.relative_to(root).parts[0]!='v1'
             and p.name not in {'SHA256SUMS.txt','Last_Barricade_Zombie_Full.zip','Zombie_Lab.zip'})
def sha(path):
 with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
manifest=root/'SHA256SUMS.txt'
manifest.write_text(''.join(f'{sha(p)}  {p.relative_to(root).as_posix()}\n' for p in files))
archive=root/'Last_Barricade_Zombie_Full.zip'
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=2) as z:
 for p in files+[manifest]:z.write(p,p.relative_to(root))
for path in root.glob('*.zip'):
 with zipfile.ZipFile(path) as z:assert z.testzip() is None
 print(path.name,path.stat().st_size,sha(path))
