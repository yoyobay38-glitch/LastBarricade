"""Pack the two glTF resources for offline use, without a local HTTP server."""
from pathlib import Path
import base64,zipfile,sys
root=Path('release')
dst=Path('portable')
dst.mkdir(exist_ok=True)
html=(root/'Zombie_Animation_Lab.html').read_text()
css=(root/'lab.css').read_text()
for f in (root/'fonts').glob('*.woff2'):
 css=css.replace('fonts/'+f.name,'data:font/woff2;base64,'+base64.b64encode(f.read_bytes()).decode())
html=html.replace('<link rel="stylesheet" href="lab.css">','<style>'+css+'</style>')
html=html.replace('Для локального запуска распакуйте архив и откройте лабораторию через HTTP.','Обе модели и анимации встроены в HTML. Подключение к сети не требуется.')
script='''function embeddedGLB(str){
 const blocks=[];
 for(let i=0;i<str.length;i+=65536){
  const decoded=atob(str.slice(i,i+65536)),b=new Uint8Array(decoded.length);
  for(let k=0;k<b.length;k++)b[k]=decoded.charCodeAt(k);
  blocks.push(b);
 }
 return URL.createObjectURL(new Blob(blocks,{type:'model/gltf-binary'}));
}
'''
for name,file in [('localZombie','Zombie_Animated.glb'),('localBase','Zombie_BaseGeometry.glb')]:
 script+='window.'+name+'=embeddedGLB("'+base64.b64encode((root/file).read_bytes()).decode()+'");\n'
script+=(root/'lab.js').read_text().replace('</script','<\\/script')
html=html.replace('<script defer src="lab.js"></script>','<script>'+script+'</script>')
(dst/'Zombie_Animation_Lab.html').write_text(html)
for file in ['Zombie_Integration.js','Zombie_Animation_Catalog.json','Zombie_Technical_Report.md','FBX_Audit.json','licenses.txt']:
 if (root/file).exists():(dst/file).write_bytes((root/file).read_bytes())
with zipfile.ZipFile(root/'Zombie_Lab.zip','w',zipfile.ZIP_DEFLATED,compresslevel=2) as z:
 for f in dst.iterdir():z.write(f,f.name)
print('zip', (root/'Zombie_Lab.zip').stat().st_size)
