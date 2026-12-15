import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
import subprocess, tempfile
if not __debug__:raise RuntimeError('No -O')
folder=T/'candidate'
instruction="""# Hair v06 · локальный перенос
Извлеките всё в отдельную папку. Нужен Python 3.11+ с NumPy. Из этой папки выполните
    python -B transfer_v06.py "путь/Heroine_Eyes_Prototype_v04.glb" "путь/Heroine_Custom.glb"
Выходной путь должен быть свободным. Источник — версия с глазами v04 до замены волос.
Допустимы локальные коррекции ниже плеч с прежними индексами и ригом. Изменение позы привязки,
узлов, положения головы, верхней части плеч или топологии требует повторного согласования.
После переноса на другое тело заново проверить деформации и контакты. Для отмены используйте
сохранённый входной файл. Соблюдайте условия THIRD_PARTY_LICENSES.md. Только для проекта.
"""
def archive(suffix,files):
 out=dest/('Hair_v06_'+suffix+'.zip')
 with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=5) as z:
  for f in files+[dest/'THIRD_PARTY_LICENSES.md']:
   z.write(f,f.name,compress_type=zipfile.ZIP_STORED if f.suffix in ('.png','.npz') else zipfile.ZIP_DEFLATED)
  if suffix=='package':z.writestr('README.md',instruction)
 with zipfile.ZipFile(out) as z:
  assert z.testzip() is None
  for f in files:assert z.read(f.name)==f.read_bytes()
 return out
maps=sorted(folder.glob('Silk_*.png'))
assert len(maps)==13
textures=archive('Textures_4K',maps)
module=archive('package',[X/'v06.npz',D/'transfer_v06.py',D/'data_h.py',D/'guard.json']+[folder/('Silk_'+s+'.png') for s in 'BaseColor Normal ORM Flow Cap Ground'.split()])
report={p.name:[p.stat().st_size,digest(p)] for p in [module,textures]}
with tempfile.TemporaryDirectory(dir=P) as td:
 d=Path(td)
 with zipfile.ZipFile(module) as z:z.extractall(d)
 def run(source,name,fail=None):
  target=d/(name+'.glb')
  result=subprocess.run([sys.executable,'-I','-B','-c',"import sys,runpy;sys.path.insert(0,'.');sys.argv=sys.argv[1:];runpy.run_path(sys.argv[0],run_name='__main__')",'transfer_v06.py',str(source),str(target)],cwd=d,capture_output=True)
  if fail:
   assert result.returncode!=0 and fail.encode() in result.stderr,result.stderr
   if 'free' not in fail:assert not target.exists()
   report[fail]='rejected'
  else:assert result.returncode==0,result.stderr
  return target
 target=run(src,'rebuilt')
 run(src,'rebuilt','free GLB path')
 assert digest(target)==digest(final)
 report['clean']=digest(target)
 g,b=load(src)
 pos=mesh(g,b,1)[0]['POSITION']
 i=pos[:,1].argmin()
 pos[i,0]+=.00014
 copy=d/'variant.glb';save(copy,g,b)
 new=run(copy,'lower')
 gg,bb=load(new)
 assert bb[:len(b)]==b and g['meshes'][1]==gg['meshes'][1]
 report['lower_vertex']=int(i)
 pos[pos[:,1].argmax(),0]+=.0003
 save(copy,g,b);run(copy,'head','Incompatible head')
 g['skins'][0]['joints'].pop()
 save(copy,g,b);run(copy,'rig','Incompatible skeleton')
 run(final,'repeat','Incompatible primitive layout')
put(R/'package.json',report)
print(report)
