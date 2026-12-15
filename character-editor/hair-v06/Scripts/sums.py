"""Hash every shipped file. Use --write only while preparing a new release."""
from pathlib import Path
import hashlib,sys
D=Path(__file__).resolve().parent.parent
manifest=D/'SHA256SUMS.txt'
def sha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def entries():
 for f in D.rglob('*'):
  if f!=manifest and f.is_file() and '__pycache__' not in f.parts and 'node_modules' not in f.parts:
   yield f.relative_to(D).as_posix(),f
 if D.name=='hair-v06':
  for ext in ('.glb','.blend'):
   n='../../assets/heroine/Heroine_Hair_Prototype_v06_WavyShag'+ext
   yield n,D/n
def main():
 lines=[]
 for n,f in sorted(entries()):
  if f.suffix=='.webp':
   with f.open('rb') as stream:s=stream.read(12)
   if s[:4]!=b'RIFF' or s[8:]!=b'WEBP' or int.from_bytes(s[4:8],'little')+8!=f.stat().st_size:
    raise ValueError(n)
  lines.append(sha(f)+'  '+n)
 if sys.argv[1:]==['--write']:
  manifest.write_text('\n'.join(lines)+'\n',encoding='utf8',newline='\n')
 elif sys.argv[1:]:raise ValueError('Expected no arguments or --write')
 else:
  stored=manifest.read_text('utf-8-sig').splitlines()
  if lines!=stored:raise RuntimeError('Missing, changed or unexpected files: '+str(sorted(set(stored)^set(lines))[:10]))
 print(len(lines),'files',sha(manifest))
if __name__=='__main__':main()
