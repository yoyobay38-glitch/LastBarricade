from harness import *
with sync_playwright() as p:
 b,page,q=launch(p,sys.argv[1] if len(sys.argv)>1 else 'game',704,396)
 setup(q)
 print(q("""window.drawGame=comp.render.bind(comp);comp.render=()=>{};clk.getDelta=()=>.05;
 window.aimAt=point=>{for(let i=0;i<7;i++){parkingCamera();const d=point.clone().sub(cam.position);orbit=Math.atan2(-d.x,-d.z);parkPitch=Math.atan2(d.y,Math.hypot(d.x,d.z))-recoilPitch;clampView();}parkingCamera();};
 window.auto=()=>{
   adsT=1;frame();if(state!=='play'||reload>0||cd>0)return;
   const live=Z.filter(z=>!z.dead).sort((a,b)=>b.root.position.z-a.root.position.z);
   const muzzle=muz.getWorldPosition(new T.Vector3());
   for(const z of live){
    const c=z.v8.boxes.live.find(c=>c.key==='head');if(!c)continue;
    const center=c.a.clone().lerp(c.b,.58);aimAt(center);
    if(aaCover(cam.position,center)||aaCover(muzzle,center))continue;
    ray.setFromCamera(safeAim,cam);const h=ray.intersectObjects(live.map(a=>a.root),true)[0];if(!h||!h.object.userData.head)continue;
    shoot();break;
   }
 };
 window.stats=()=>[state,kills,toSpawn,Z.length,v8World.dynamic.length,telemetry?.shots,telemetry?.hits,phaseClock,ci,phaseSpawn];beginPlay();grade.uniforms.frameGain.value=64;stats()"""))
 for f in range(32):
  a=q("for(let i=0;i<80&&state==='play';i++)auto();stats()")
  print(f,a,flush=True)
  if f in [1,4,7] or a[0]!='play':
   q("drawGame(0);void 0")
   page.screenshot(path=f'battle{f}.png')
  if a[0]!='play':break
 with page.expect_download() as dl:q("telExport()")
 dl.value.save_as('stats.json')
 print('export',q("telemetryHistory.map(h=>[h.status,h.kills,h.shots])"))
 print('restart',q("beginPlay();[stats(),v8Actors.size,v8World.joints.length,fragmentAge.size]"))
 print('traps',q("""const trigger=t=>trapHit({object:trapTargets.find(o=>o.userData.trap.type===t),point:new T.Vector3()});
 trigger('tank');trapTick(4);trigger('panel');trigger('cylinder');trapTick(.6);[wet,waterUsed,liveWater,signFall,traps[0].used]"""))
 print('shotgun',q("""beginPlay();toSpawn=0;setW(0);let victim=mkZ(false);Z.push(victim);victim.root.position.set(0,0,-5);victim.sp=1.8;v8Sync(victim,0);
 for(let i=0;i<8;i++)frame();aimAt(victim.v8.boxes.live[2].a);shoot();[ammo,victim.hp,victim.stagger,victim.v8.name,telemetry.events.filter(e=>e.type==='shotgun_group')]"""))
 print('pistol',q("""beginPlay();toSpawn=0;const a=mkZ(false);Z.push(a);a.root.position.set(0,0,-3);a.sp=1.8;v8Sync(a,0);for(let i=0;i<7;i++)frame();aimAt(a.v8.boxes.live[1].a);shoot();[ammo,a.hp,a.v8.name,a.hit,telemetry.shots]"""))
 print('nonlethal shotgun',q('''beginPlay();toSpawn=0;setW(0);let v=mkZ(false);Z.push(v);v.root.position.set(0,0,-8);v.sp=1.8;v8Sync(v,0);
 for(let i=0;i<8;i++)frame();aimAt(v.v8.boxes.live[2].a);shoot();[ammo,v.hp,v.stagger,v.v8.name,v.v8.reaction]'''))
 assert any(h['status']=='completed' and h['kills']==40 for h in json.load(open('stats.json'))['attempts'])
 b.close()
