from harness import *
with sync_playwright() as p:
 b,page,q=launch(p,'game',1152,648)
 page.screenshot(path='menu.png')
 print(q("[$('btn').getBoundingClientRect().y,openLab.getBoundingClientRect().y,document.body.scrollHeight,grade.uniforms.frameGain.value]"))
 q("lightRows83[0].slider.value=6.5;lightRows83[0].slider.dispatchEvent(new Event('input'));openLab.click();void 0")
 def shot(n,code=''):
  print(n,q(code+";frame();[state,labActors.length,labActors[0]?.v8.name,fault83.textContent,v8World.dynamic.length]"),flush=True)
  page.screenshot(path=n+'.png')
 shot('stand83')
 q("window.ctrl=document.querySelector('aside').shadowRoot;window.zzel=id=>ctrl.getElementById(id);window.zzsel=(id,v)=>{zzel(id).value=v;zzel(id).dispatchEvent(new Event('change'))};zzel('pause').click();zzsel('run','Sprint');void 0")
 shot('debug83',"zzel('boxes').click();zzel('skeleton').click();zzel('frame').click()")
 q("zzsel('model','original');void 0")
 page.wait_for_function("q('debugAsset!==v8Asset||!!fault83.textContent')",timeout=70000)
 print(q("debugAsset.animations.length"))
 for n in [5,10,20,40]:
  q(f"zzel('counts').querySelectorAll('button')[{[1,5,10,20,40].index(n)}].click();void 0")
  print(n,q("zzel('frame').click();frame();[v8Actors.size,labActors.length,v8World.dynamic.length]"))
 page.screenshot(path='crowd83.png')
 q("zzel('counts').firstChild.click();void 0")
 for key in ['leg_l','leg_r','arm_r']:
  print(q(f"zzsel('zone','{key}');zzel('cut').click();labActors[0].v8.name"))
  q("for(let i=0;i<46;i++){v8Sync(labActors[0],1/60);step83(1/60)};void 0")
 shot('crawl83')
 shot('rag83',"zzel('death').click();zzel('frame').click()")
 print(q("closeLab.click();[v8Actors.size,v8World.dynamic.length,state]"))
 b.close()
