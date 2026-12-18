"""Pack the lab as self-contained HTML and make the two smaller distribution archives."""
from pathlib import Path
import base64,zipfile
root=Path('release')
dst=Path('portable')
source=Path(__file__).resolve().parents[1]
dst.mkdir(exist_ok=True)
def encode(f):
 return base64.b64encode(f.read_bytes()).decode('ascii')
module=['Zombie_Integration.js','Zombie_Physics.js','Seams.js','Zombie_Animation_Catalog.json',
        'package.json','package-lock.json','licenses.txt','README.md']
with zipfile.ZipFile(root/'Zombie_Integration.zip','w',zipfile.ZIP_DEFLATED) as z:
 for name in module:z.write(source/name,name)
html=(source/'Zombie_Animation_Lab.html').read_text()
css=(source/'lab.css').read_text()
for f in (source/'fonts').glob('*.woff2'):
 css=css.replace('fonts/'+f.name,'data:font/woff2;base64,'+encode(f))
html=html.replace('<link rel="stylesheet" href="lab.css">','<style>'+css+'</style>')
html=html.replace('Для автономного запуска распакуйте ZIP и откройте HTML в браузере.','Обе модели и анимации встроены в HTML. Подключение к сети не требуется.')
script="""function embeddedFile(str,type='application/octet-stream'){
 const blocks=[];
 for(let i=0;i<str.length;i+=65536){
  const decoded=atob(str.slice(i,i+65536)),b=new Uint8Array(decoded.length);
  for(let k=0;k<b.length;k++)b[k]=decoded.charCodeAt(k);
  blocks.push(b);
 }
 return URL.createObjectURL(new Blob(blocks,{type}));
}
window.offlineFiles={};
"""
for name,file in [('localZombie','Zombie_Animated.glb'),('localBase','Zombie_BaseGeometry.glb')]:
 script+=f'window.{name}=embeddedFile("{encode(root/file)}","model/gltf-binary");\n'
for file in ['Zombie_Integration.zip','Zombie_Technical_Report.md','Zombie_Animation_Catalog.json']:
 script+=f'window.offlineFiles["{file}"]=embeddedFile("{encode(root/file)}");\n'
script+=(source/'lab.js').read_text().replace('</script','<\\/script')
html=html.replace('<script defer src="lab.js"></script>','<script>'+script+'</script>')
name='Zombie_Animation_Lab.html'
(dst/name).write_text(html)
(root/name).write_text(html)
files=['Zombie_Integration.zip','Zombie_Animation_Catalog.json','Zombie_Technical_Report.md','FBX_Audit.json','licenses.txt']
with zipfile.ZipFile(root/'Zombie_Lab.zip','w',zipfile.ZIP_DEFLATED,compresslevel=2) as z:
 z.write(dst/name,name)
 for file in files:z.write(root/file,file)
print('zip', (root/'Zombie_Lab.zip').stat().st_size)
