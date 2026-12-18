// V8.3 · rendered actors and collision proxies. Host keeps all combat decisions.
let v8Asset,v8Catalog,v8World,v8Ready=false,v8Index=0,debugPanel=null,debugAsset=null;
const v8Actors=new Set(),fragmentAge=new Map(),worldShapes=[],cache83=new Map();
const zoneMat=new T.MeshBasicMaterial({visible:false});
const menuRun=document.createElement('select');
menuRun.id='v83Run';
for(const name of ['Run','Sprint'])menuRun.add(new Option(name,name));
const openLab=document.createElement('button');
openLab.id='v83Open';openLab.type='button';openLab.textContent='Тест зомби · фойе';
const settings83=document.createElement('div');
settings83.style.cssText='display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:9px;font:14px Arial;color:white;padding:6px';
// Reuse the host controls and event handlers, grouping each caption with its input.
const rows83=document.createElement('div');rows83.className='fields83';
for(const [id,label] of Object.entries({labMap:'Карта',curvePreset:'Напряжение',curveStart:'Начало',curveMid:'Середина',curveEnd:'Финал',curveIntensity:'Интенсивность'})){
 const field=document.createElement('label');field.append(label,$(id));rows83.append(field);
 if(id==='curveIntensity')field.append($('curveVal'));
}
curveUI.replaceChildren(curveUI.querySelector('label'),rows83,$('curvePreview'));
curveUI.id='v83curve';settings83.id='v83settings';labExport.id='v83export';
settings83.append('Бег',menuRun,openLab);
const pauseRun=menuRun.cloneNode(true);pauseRun.id='v83PauseRun';
const pauseRow=document.createElement('label');pauseRow.append('Бег · ',pauseRun);pauseHint.append(pauseRow);
menuRun.onchange=()=>pauseRun.value=menuRun.value;
pauseRun.onchange=()=>{
 menuRun.value=pauseRun.value;
 if(stage===3)for(const z of Z)z.v8?.switchRun(menuRun.value);
};
$('btn').before(settings83);
const fault83=document.createElement('div');
fault83.style.cssText='position:fixed;left:8px;top:10px;max-width:55vw;z-index:12000;background:#3b1217;color:white;padding:12px;white-space:pre-wrap;font:14px Arial';
fault83.hidden=true;document.body.append(fault83);
fault83.onclick=()=>fault83.hidden=true;
function fail83(e){fault83.textContent='V8.3 · '+(e.message||e);fault83.hidden=false;}
function v8Spawn(z,run=menuRun.value){
 if(stage!==3||!v8Ready)return;
 const a=new GameZombie(debugAsset||v8Asset,v8Catalog,{physics:v8World,index:v8Index++,run});
 z.v8=a;v8Actors.add(a);scene.add(a.model);
 a.model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 // Retain legacy transform nodes for gameplay and targeting, exclude their old meshes.
 z.root.traverse(o=>{if(o.isMesh){o.material=zoneMat;o.raycast=noHit83;o.castShadow=false;}});
 z.v8Boxes=a.boxes.all.map(c=>{
   const m=new T.Mesh(zoneGeometry83(c),zoneMat);
   m.userData={z,head:c.key==='head',v8Key:c.key};
   m.frustumCulled=false;
   z.root.add(m);return {m,c,key:c.key};
 });
 v8Sync(z,0);
}
const noHit83=()=>{},proxyGeometry=new Map();
function zoneGeometry83(c){
 const h=c.a.distanceTo(c.b),id=c.radius+':'+h.toFixed(5);
 if(!proxyGeometry.has(id))proxyGeometry.set(id,new T.CapsuleGeometry(c.radius,h,5,12));
 return proxyGeometry.get(id);
}
const up83=new T.Vector3(0,1,0),axis83=new T.Vector3(),inverse83=new T.Quaternion();
function syncZones83(z){
 const r=z.root;r.updateMatrixWorld(true);r.getWorldQuaternion(inverse83).invert();
 for(const {m,c,key} of z.v8Boxes){
  if(!z.v8.alive||z.v8.parts.removed.has(key)){m.raycast=noHit83;continue;}
  m.position.lerpVectors(c.a,c.b,.5);r.worldToLocal(m.position);
  m.quaternion.setFromUnitVectors(up83,axis83.subVectors(c.b,c.a).normalize()).premultiply(inverse83);
  m.scale.setScalar(1/r.scale.x);m.updateMatrixWorld(true);
 }
}
function v8Sync(z,dt){
 const a=z.v8;if(!a||!a.alive||z.dead)return;
 const r=z.root,p=a.model.position;
 // Ignore the initial placement, collision separation and knockback as stride distance.
 const dx=r.position.x-p.x,dz=r.position.z-p.z;
 p.set(r.position.x,ground(r.position.z),r.position.z);
 a.model.rotation.set(0,r.rotation.y,0);
 const walking=dt>0&&z.v83Placed;
 if(walking)a.linearVelocity.set(dx/dt,0,dz/dt).clampLength(0,9);
 else a.linearVelocity.setScalar(0);
 const normal=z.sp*(debugPanel?1:adaptive.speed);
 const speed=!walking?normal:z.kickTime>0||z.stagger>0?0:Math.min(normal,Math.hypot(dx,dz)/dt);
 if(dt>0)z.v83Placed=true;
 // Borrow only the low-amplitude roll of the existing irregular gait.
 // Undo it before the next mixer evaluation so it cannot accumulate.
 const sway=z.gait&&!z.crawl&&$('irregularGait').checked;
 a.gaitPhase=sway?z.ph*z.gait.rate+z.gait.phase:null;
 a.update(dt,speed);
 syncZones83(z);
}
function freeActor83(z){
 if(!z.v8)return;
 v8Actors.delete(z.v8);z.v8.dispose();
 for(const h of z.v8Boxes)h.m.removeFromParent();
 z.v8Boxes.length=0;z.v8=null;
}
function fragment83(a,key,impulse){
 const piece=a.detach(key);
 if(!piece)return;
 scene.add(piece);v8World.fragment(piece,impulse,a.linearVelocity);fragmentAge.set(piece,0);
}
function v8Damage(z,obj,dir,distance){
 const key=obj.userData.v8Key;if(!key||key==='torso')return false;if(key==='head'&&WP)return true;
 const cut=key.startsWith('thigh_')?(!WP&&distance<=8?'leg_'+key.slice(-1):null):key;if(!cut)return false;
 const a=z.v8;
 fragment83(a,cut,dir.clone().multiplyScalar(WP?8:15).add(new T.Vector3(0,5,0)));
 /*HOST_CRAWL_RULES*/
 syncZones83(z);
 return true;
}
function react83(z,obj,strong){
 if(!z.v8||z.dead)return;
 const key=obj.userData.v8Key||'torso';
 z.v8.hit(key,{strong,stunSeconds:Math.max(z.stagger||0,z.hit||0),impact:true});
}
function v8Death(z){
 const a=z.v8;if(!a)return false;
 a.hit('torso',{lethal:true,impulse:z.shotKick?z.shotKick.clone().multiplyScalar(8):new T.Vector3(0,0,-8)});
 syncZones83(z);return true;
}
function addFoyer83(){
 const box=(x,y,z,w,h,d)=>v8World.addBox(new T.Vector3(x,y,z),new T.Vector3(w,h,d));
 for(const z of [4.5,-24.5])box(0,2.5,z,14,5,.2);
 box(-7,2.5,-10,.2,5,29);
 for(const [z,d] of [[-16.5,16],[-1,11]])box(7,2.5,z,.2,5,d);
 for(const o of foyerBlocks){
  const h=o.w===.95?4.9:o.w===5?.65:o.w===1.35?1.16:o.w===1.15?1.95:o.w===.65?1.6:1.05;
  box(o.x,h/2,o.z,o.w,h,o.d);
 }
 worldShapes.push({visible:()=>tank.visible,make:()=>box(0,1.24,-10,4.9,1.2,.9)});
 for(const t of traps)worldShapes.push({visible:()=>!t.used,make:()=>box(t.g.position.x,.85,t.g.position.z,.43,1.7,.43)});
 worldShapes.push({visible:()=>signFall===1,make:()=>box(-.7,1,-7.5,3.6,.27,.65)});
}
function step83(dt){
 if(!v8World||stage!==3||dt<=0)return;
 for(const s of worldShapes){
  if(s.visible()){s.body??=s.make();}
  else if(s.body){v8World.removeBox(s.body);s.body=null;}
 }
 v8World.step(dt);
 if(debugPanel)return;
 for(const [piece,t] of fragmentAge){
  if(t>=6){v8World.releaseFragment(piece);fragmentAge.delete(piece);}
  else fragmentAge.set(piece,t+dt);
 }
}
function v8Clear(){
 v8World?.clear();fragmentAge.clear();
 for(const a of v8Actors)a.dispose();
 v8Actors.clear();v8Index=0;
}
async function fetch83(path){
 let r;
 try{r=await fetch(path);}catch(e){throw Error(path+' — '+e.message);}
 if(!r.ok)throw Error(path+' — HTTP '+r.status+' '+r.statusText);
 return r;
}
function asset83(path){
 if(!cache83.has(path))cache83.set(path,(async()=>{
   const data=await (await fetch83(path)).arrayBuffer(),mgr=new T.LoadingManager();
   let failed=false;mgr.onError=()=>failed=true;
   const asset=await new T.GLTFLoader(mgr).parseAsync(data,'');
   if(failed)throw Error('не загружена текстура');
   if(path.includes('Animated')){
     // The supplied original has 71 motions. The 13 additions use the same rig.
     asset.animations.push(...v8Asset.animations.filter(c=>c.name.startsWith('LB_')&&!asset.animations.some(x=>x.name===c.name)));
   }
   const probe=new GameZombie(asset,v8Catalog);probe.dispose();
   return asset;
 })().catch(e=>{cache83.delete(path);throw Error(path+' — '+e.message);}));
 return cache83.get(path);
}
async function v8Load(){
 const btn=$('btn'),old=btn.textContent;
 btn.disabled=openLab.disabled=true;btn.textContent='Загрузка зомби V8.3…';
 try{
  const r=await fetch83('./Zombie_Animation_Catalog.json');
  try{v8Catalog=await r.json();}catch(e){throw Error('Zombie_Animation_Catalog.json — '+e.message);}
  v8Asset=await asset83('./Zombie_Game_37.glb');
  try{v8World=await createPhysics();addFoyer83();}catch(e){throw Error('Jolt Physics — '+e.message);}
  v8Ready=true;btn.disabled=openLab.disabled=false;btn.textContent=old;
 }catch(e){fail83(e);btn.textContent='Не удалось запустить V8.3';}
}

// Exposure trim on the completed linear frame only. No scene edits.
function brightness83(parent){
 const row=document.createElement('div');
 row.style.cssText='display:flex;align-items:center;gap:7px;justify-content:center;font:13px Arial;color:white;padding:4px;flex-wrap:wrap';
 row.innerHTML='<label>Яркость кадра <input type="range" min="0" max="9" step=".25" value="0" style="width:130px"></label><output>0 EV</output><button type="button" style="font:13px Arial;padding:5px 9px;margin:0;cursor:pointer">Сброс</button>';
 const slider=row.querySelector('input'),out=row.querySelector('output');
 const update=()=>{
  const ev=Number(slider.value);
  grade.uniforms.frameGain.value=2**ev;
  for(const other of lightRows83){other.slider.value=ev;other.out.textContent=(ev?'+'+ev:'0')+' EV';}
 };
 row.querySelector('button').onclick=()=>{slider.value='0';update();};
 slider.oninput=update;lightRows83.push({slider,out});parent.append(row);
 return row;
}
const lightRows83=[];
brightness83(settings83);
brightness83(pauseHint);
const labControls=document.createElement('div');
labControls.style.cssText='position:fixed;bottom:8px;left:8px;z-index:10002;max-width:51vw;background:#102024ed;border-radius:6px;padding:4px';
labControls.hidden=true;document.body.append(labControls);
brightness83(labControls);
const closeLab=document.createElement('button');
closeLab.style.cssText='cursor:pointer;color:white;background:#203739;padding:6px;border:1px solid #4a6466;border-radius:5px';
closeLab.textContent='Вернуться в меню';labControls.append(closeLab);
const labActors=[];
function spawn83(count,run){
 v8Clear();for(const z of labActors)scene.remove(z.root);labActors.length=0;
 const places=[];
 for(let z=-2.6;z>=-21;z-=1.7)for(const x of [0,-1.28,1.28,-2.56,2.56,-3.84,3.84]){
  if(foyerFree(x,z)&&!traps.some(t=>Math.hypot(x-t.g.position.x,z-t.g.position.z)<.65))places.push([x,z]);
 }
 for(let i=0;i<count;i++){
  const z={root:new T.Group(),sp:1.8,dead:false};
  scene.add(z.root);z.root.position.set(places[i][0],0,places[i][1]);
  v8Spawn(z,run);labActors.push(z);
 }
}
function debug83(raw){
 const dt=debugPanel.delta(Math.min(.05,raw));
 if(dt>0){
  for(const z of labActors){
   const a=z.v8;if(!a.alive)continue;
   const lost=a.parts.removed,legs=Number(lost.has('leg_l'))+Number(lost.has('leg_r'));
   const hands=['l','r'].filter(s=>!lost.has('forearm_'+s)).length;
   z.sp=legs?(legs===2?.95:.65)*(hands===2?1:hands===1?.54:legs===2?0:.18):1.8*a.rate;
   const p=z.root.position;
   const next=Math.min(-1.35,p.z+dt*z.sp);
   if(!a.reaction&&a.name!=='LB_Collapse'&&p.z<-1.35&&foyerFree(p.x,next))p.z=next;
   v8Sync(z,dt);
  }
  step83(dt);girlUpdate(dt,0);
 }
 debugPanel.render(raw);comp.render(dt);
}
openLab.onclick=()=>{
 if(!v8Ready||debugPanel)return;
 try{
  state='zdebug';setStage(3);trapReset();v8Clear();for(const z of Z)scene.remove(z.root);Z.length=0;
  orbit=visualYaw=0;parkPitch=-.08;adsT=ads=0;P.rotation.y=0;parkingCamera();
  $('ov').style.display='none';$('hud').style.display='none';$('cross').style.opacity=0;pauseHint.style.display='none';
  flash.intensity=0;flashM.visible=false;adaptiveHud.style.display='none';directorHud.style.display='none';
  labControls.hidden=false;debugAsset=v8Asset;
  spawn83(1,menuRun.value);
  debugPanel=mountDebug({scene,world:v8World,actors:()=>labActors.map(z=>z.v8),spawn:spawn83,report:fail83,initialModel:'game',initialRun:menuRun.value,gain:()=>grade.uniforms.frameGain.value,
   selectModel:async(key,n,run)=>{
    const session=debugPanel;
    const asset=key==='original'?await asset83('./Zombie_Animated.glb'):v8Asset;
    if(debugPanel!==session)return;
    debugAsset=asset;spawn83(n,run);
   }});
 }catch(e){closeLab.click();fail83(e);}
};
closeLab.onclick=()=>{
 debugPanel?.dispose();debugPanel=debugAsset=null;labControls.hidden=true;fault83.hidden=true;
 v8Clear();for(const z of labActors)scene.remove(z.root);labActors.length=0;
 state='menu';$('hud').style.display='';$('ov').style.display='flex';$('ov').dataset.testMenu='yes';$('btn').textContent='Начать бой';
};
v8Load();
frame();
