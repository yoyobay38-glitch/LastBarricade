"""Exact anchored changes on the supplied game. Never edit inputs or base64 blocks."""
from pathlib import Path
import shutil,hashlib,sys,re,json
root=Path(__file__).resolve().parents[1]
src,dst=map(lambda x:Path(x).resolve(),sys.argv[1:3])
assert src!=dst and not src.is_relative_to(dst)
dst.mkdir(exist_ok=True)
def sha(b):return hashlib.sha256(b).hexdigest()
def once(s,old,new):
 assert s.count(old)==1,old[:60]
 return s.replace(old,new,1)
s=(src/'game.mjs').read_bytes()
h=(src/'index.html').read_bytes()
assert sha(s)=='7c761cb45e2dabf8ddbf168ddea9e9667c739e9aedf8248f97179f112c320a99'
assert sha(h)=='f6d0c122b618783831295e70ced1780c93d50aa09569abdfa66e87690d8809cc'
game=s.decode()
html=once(h.decode(),'</head>','<style>\n'+(root/'foyer/menu.css').read_text()+'\n</style></head>')
html=once(html,'<title>LAST BARRICADE</title>','<title>LAST BARRICADE · V8.3</title>')
html=once(html,'SHOTGUN BALANCE LAB · V7','LAST BARRICADE · V8.3')
html=once(html,'<script type="module" src="./game.mjs"></script>',"""<script>
function bootError(e){
 const t=document.getElementById('btn');
 t.disabled=true;t.textContent='V8.3 · '+e;
}
if(location.protocol==='file:')bootError('Нужен локальный HTTP. Запустите START.bat');
else import('./game.mjs').catch(e=>bootError(e.message));
</script>""")
game="""import {GameZombie} from './GameZombie.js';
import {mountDebug} from './ZombieDebug.js';
import {createPhysics} from './Zombie_Physics.js';
"""+game
rules=game[game.index(" if(cut.startsWith('leg_'))"):game.index(" for(const h of z.v8Boxes)if(a.parts.removed")]
bridge=(root/'foyer/bridge.inc.js').read_text()
game=game[:game.index('let v8Asset=null,')]+once(bridge,' /*HOST_CRAWL_RULES*/',rules)
game=once(game,'requestAnimationFrame(frame);const elapsed=Math.min(clk.getDelta(),.05);',"""requestAnimationFrame(frame);const raw83=clk.getDelta();if(debugPanel){debug83(raw83);return;}const elapsed=Math.min(raw83,.05);""")
game=once(game,'if(v8World)v8World.step(dt);','step83(dt);')
game=once(game,'if(Z[i].v8)Z[i].v8.model.visible=false;','freeActor83(Z[i]);')
game=once(game,'if(z.hp<=0)die(z);}',"if(z.hp<=0)die(z);else react83(z,h.object,false);}")
game=once(game,'limb.distance,limb.d);}',"limb.distance,limb.d);react83(z,h.obj,true);}")
game=once(game,'<b>V7.4 · Конструктор','<b>V8.3 · Конструктор')
game=once(game,'uniforms:{tDiffuse:{value:null},t:{value:0},hurt:{value:0}}','uniforms:{tDiffuse:{value:null},t:{value:0},hurt:{value:0},frameGain:{value:1}}')
game=once(game,'uniform float t,hurt;','uniform float t,hurt,frameGain;')
game=once(game,'c=aces(c*.55);','c=aces(c*.55*frameGain);')
# r180 auto-detects skinning. Remove only the ignored constructor key.
for key in ["map:tx('body_d',1)","map:tx('head_d',1)","map:tx('hair_da',1)","color:0x050100,alphaMap","color:0xffffff,transparent:true,opacity:.04"]:
 game=once(game,'skinning:true,'+key,key)
report={}
for name,old,out in [('game.mjs',s,game.encode()),('index.html',h,html.encode())]:
 def embedded(b):return [sha(m[1]) for m in re.finditer(rb'(?:;base64,|["\x27`])([A-Za-z0-9+/=\r\n]{64,})',b)]
 original=embedded(old);after=embedded(out)
 assert original and original==after
 report[name]=dict(before=sha(old),after=sha(out),resources_before=original,resources_after=after)
 (dst/name).write_bytes(out)
(dst/'CHECKSUMS.json').write_text(json.dumps(report,indent=2))
for name in ['GameZombie.js','Zombie_Integration.js','Zombie_Physics.js','ZombieDebug.js','Seams.js','Zombie_Animation_Catalog.json']:
 shutil.copy(root/name,dst/name)
shutil.copytree(src/'vendor',dst/'vendor',dirs_exist_ok=True)
print('verified',[(k,len(v['resources_before'])) for k,v in report.items()])

shutil.copy(root/'foyer/launch.py',dst/'launch.py')
(dst/'START.bat').write_bytes((root/'foyer/START.bat').read_text().replace('\n','\r\n').encode())
