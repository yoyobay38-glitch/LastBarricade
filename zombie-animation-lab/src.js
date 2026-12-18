import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createIcons,createElement,Library,Search,ChevronDown,Triangle,SlidersHorizontal,
 RotateCcw,MoveDown,Box,Activity,Scan,Maximize,Grid2x2,StepBack,StepForward,
 Pause,Play,Repeat2,Download,X,FolderOpen,AudioLines} from 'lucide';
import {Zombie,bodyParts,hits} from './Zombie_Integration.js';
import catalog from './Zombie_Animation_Catalog.json';

const $=id=>document.getElementById(id);
const view=$('viewport'),list=$('list'),files=$('files');
createIcons({icons:{Library,Search,ChevronDown,Triangle,SlidersHorizontal,RotateCcw,
 MoveDown,Box,Activity,Scan,Maximize,Grid2x2,StepBack,StepForward,Pause,Repeat2,Download,X,FolderOpen}});
function icon(g){const s=createElement(g);s.classList.add('lucide');return s;}
function button(el,label,fn){
 const b=document.createElement('button');b.textContent=label;b.onclick=fn;el.append(b);return b;
}
function select(id,i){[...$(id).children].forEach((el,k)=>el.classList.toggle('on',k===i));}
function choices(id,fn){[...$(id).children].forEach((el,k)=>el.onclick=()=>{select(id,k);fn(k,el);});}
let messageTimer;
function notify(s,ms=2500){clearTimeout(messageTimer);$('message').textContent=s;$('message').hidden=false;
 if(ms)messageTimer=setTimeout(()=>$('message').hidden=true,ms);}
$('export').onclick=()=>files.showModal();$('close').onclick=()=>files.close();
for(const [text,href] of Object.entries({'Лаборатория с моделями · ZIP':'Zombie_Lab.zip','BodyParts · GLB':'Zombie_Animated.glb','Исходные модели · Blender':'Zombie_Original.blend','Анимации · Blender':'Zombie_Retargeted.blend','Каталог · JSON':'Zombie_Animation_Catalog.json','Интеграция · JS':'Zombie_Integration.js','Технический отчёт':'Zombie_Technical_Report.md'})){
 const a=document.createElement('a');a.textContent=text;a.href=href;a.download=href;a.append(icon(Download));$('links').append(a);
}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.025,100);
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));view.append(renderer.domElement);
renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.18;
const controls=new OrbitControls(camera,renderer.domElement);
controls.enableDamping=true;controls.dampingFactor=.16;controls.minDistance=.36;controls.maxDistance=32;
controls.maxPolarAngle=Math.PI*.55;controls.screenSpacePanning=true;
function resize(){camera.aspect=view.clientWidth/view.clientHeight;camera.updateProjectionMatrix();renderer.setSize(view.clientWidth,view.clientHeight);}
new ResizeObserver(()=>{resize();if(ready)frameCamera();}).observe(view);
scene.add(new T.HemisphereLight(0xe4eeff,0xa6988a,1.82));
function lamp(x,y,z,c,i){const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l);return l;}
const key=lamp(3,5,4,0xffe6ce,3.55);
lamp(-3,2,-3,0xaccfff,4.1);lamp(-3,1,2,0xdbeaff,1.25);lamp(1,2,-4,0xff9967,1.85);
const floor=new T.Group();scene.add(floor);
const grid=new T.GridHelper(40,100,0xabbccc,0xa2b4c6);
grid.material.transparent=true;grid.material.opacity=.14;
grid.material.onBeforeCompile=s=>{
 s.vertexShader='varying vec2 coords;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n coords=position.xz;');
 s.fragmentShader='varying vec2 coords;\n'+s.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=1.-smoothstep(1.,6.,length(coords));\n#include <opaque_fragment>');
};floor.add(grid);
const rings=new T.Group();floor.add(rings);
function ring(r,w,c,alpha,start=0,len=Math.PI*2){
 const m=new T.Mesh(new T.RingGeometry(r,r+w,144,1,start,len),new T.MeshBasicMaterial({color:c,transparent:true,opacity:alpha,side:T.FrontSide,depthWrite:false}));
 m.rotation.x=-Math.PI/2;m.position.y=.001;rings.add(m);
}
ring(.88,.003,0xe3e9ee,.44);ring(.93,.002,0xb0becb,.25);
for(let i=0;i<4;i++)ring(.88,.012,0xff7943,.92,Math.PI*i/2-.15,.30);
const ticks=[];
for(let i=0;i<120;i++){
 const a=i/60*Math.PI;for(const r of [.9,i%5?.91:.94])ticks.push(r*Math.cos(a),.002,r*Math.sin(a));
}
const tg=new T.BufferGeometry();tg.setAttribute('position',new T.Float32BufferAttribute(ticks,3));
rings.add(new T.LineSegments(tg,new T.LineBasicMaterial({color:0xb8c3cc,transparent:true,opacity:.48})));
const cv=document.createElement('canvas');cv.width=cv.height=128;
const ctx=cv.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);
grad.addColorStop(0,'#000b');grad.addColorStop(.52,'#0005');grad.addColorStop(1,'#0000');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
const shadowMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false});
const shadowGeo=new T.PlaneGeometry(1,1);
const crowdShadow=new T.InstancedMesh(shadowGeo,shadowMat,40);
crowdShadow.frustumCulled=false;scene.add(crowdShadow);
const shadowMatrix=new T.Matrix4().makeRotationX(-Math.PI/2).scale(new T.Vector3(1.13,.94,1));
function shadow(parent,w,h){
 const m=new T.Mesh(shadowGeo,shadowMat);m.rotation.x=-Math.PI/2;m.scale.set(w,h,1);m.position.y=.003;parent.add(m);return m;
}
let people=[],z,asset,assets=[],paused=false,loop=true,approach=false,count=1,cut=false;
let debris=[],scenario=null,active='',ready=false,serial=0;
const meta=new Map(catalog.clips.map(c=>[c.name,c]));
let manual=false;
const desiredTarget=new T.Vector3(),desiredCamera=new T.Vector3();
controls.addEventListener('start',()=>manual=true);
function frameCamera(){
 const group=meta.get(active)?.category;
 const low=['Idle_Ground','Dead'].includes(group)||active==='IP_Attack_Leg';
 const wide=['Falls','Get_Up','Get_Down','Jumps'].includes(group);
 const height=low?.32:wide?.79:.93;
 let dist=Math.max(innerWidth<901?4.12:3.74,1.9/camera.aspect);
 if(!approach){
  if(low)dist=Math.max(3.5,2.95/camera.aspect);
  else if(wide)dist=Math.max(4.85,3.05/camera.aspect);
  else if(['Attacks','Scream','Bite'].includes(group))dist=Math.max(4.18,3.3/camera.aspect);
 }
 if(count>1)dist=Math.max(6.7,Math.ceil(Math.sqrt(count*1.35))*2.06/camera.aspect+Math.sqrt(count)*.8);
 desiredTarget.set(0,count===1?height:.8,count===1&&wide?.28:0);
 desiredCamera.set(approach?0:dist*(count===1?(low?.6:.26):.08),count===1?(approach?1.54:low?2.45:wide?2.1:1.45):dist*.42,dist);
}
function home(){
 manual=false;frameCamera();camera.position.copy(desiredCamera);controls.target.copy(desiredTarget);controls.update();
}
$('home').onclick=home;
$('grid').onclick=()=>{$('grid').classList.toggle('selected',floor.visible=!floor.visible);};
$('full').onclick=async()=>{if(document.fullscreenElement)await document.exitFullscreen();else await $('center').requestFullscreen();};
function mobile(pane){
 for(const el of document.querySelectorAll('aside'))el.classList.toggle('open',el.id===pane);
 for(const el of document.querySelectorAll('nav button'))el.classList.toggle('on',el.dataset.pane===pane);
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>mobile(b.dataset.pane));
function bar(el){el.style.setProperty('--pct',(100*(+el.value-Number(el.min))/(+el.max-Number(el.min)))+'%');}
function updateSliders(){
 for(const id of ['rate','speed','fade'])bar($(id));
 const rate=+$('rate').value, speed=+$('speed').value, fade=+$('fade').value;
 $('rateVal').textContent=rate.toFixed(2)+'×';$('speedVal').textContent=$('speed').disabled?'—':speed.toFixed(2)+' м/с';$('fadeVal').textContent=fade.toFixed(2)+' с';
 for(const a of people){a.rate=rate;a.fade=fade;a.setSpeed(meta.get(a.name)?.speed?speed/rate:null);}
}
$('fade').oninput=updateSliders;
$('rate').oninput=()=>{if(meta.get(active)?.speed)$('speed').value=meta.get(active).speed*+$('rate').value;updateSliders();};
$('speed').oninput=()=>{if(meta.get(active)?.speed)$('rate').value=Math.min(2,Math.max(.1,+$('speed').value/meta.get(active).speed));updateSliders();};
function setPaused(state){paused=state;$('pause').replaceChildren(icon(paused?Play:Pause));}
function showClip(name){
 active=name;frameCamera();const c=meta.get(name);$('current').textContent=name;
 $('description').textContent=c.purpose+'  ·  '+c.frames+' кадр.  ·  '+c.duration.toFixed(2)+' с';
 $('speed').disabled=!c.speed;$('speed').max=c.speed?Math.max(2*c.speed,1):8;
 $('speed').value=(c.speed||0)*+$('rate').value;
 for(const el of list.querySelectorAll('.clip')){
  const on=el.dataset.clip===name;if(el.classList.contains('active')!==on){
   el.classList.toggle('active',on);el.firstChild.replaceWith(icon(on?AudioLines:Play));
  }
 }
 updateSliders();
}
function catalogList(){
 const q=$('query').value.toLowerCase(),group=$('category').value;
 const found=catalog.clips.filter(c=>(!group||group===c.category)&&(c.name+' '+c.purpose+' '+c.category).toLowerCase().includes(q));
 $('total').textContent=found.length;list.replaceChildren();
 let prev;
 for(const c of found){
  if(prev!==c.category){
   const el=document.createElement('div');el.className='group';el.textContent=c.label;
   const b=document.createElement('b');b.textContent=found.filter(x=>x.category===c.category).length;
   el.append(b);list.append(el);prev=c.category;
  }
  const b=button(list,'',()=>{play(c.name);mobile('center');});
  b.className='clip';b.dataset.clip=c.name;b.title=c.name+' · '+c.purpose;
  const span=document.createElement('span');span.textContent=c.name;
  const t=document.createElement('b');t.textContent=c.duration.toFixed(2)+' с';
  b.classList.toggle('active',active===c.name);b.append(icon(active===c.name?AudioLines:Play),span,t);
 }
 if(!found){const p=document.createElement('div');p.className='pad';p.textContent='Совпадений нет';list.append(p);}
}
for(const [id,title] of new Map(catalog.clips.map(c=>[c.category,c.label])))$('category').add(new Option(title,id));
$('query').oninput=catalogList;$('category').onchange=catalogList;
function playbackMode(toward){
 approach=toward;select('mode',+approach);rings.visible=!approach&&count===1;
 if(count===1&&z)z.model.position.z=approach?-7:0;
 home();
}
function play(name){
 if(!z)return;
 if(!z.alive)spawn(name);
 scenario=null;$('message').hidden=true;
 if(approach&&!name.endsWith('_Front'))playbackMode(false);
 for(const a of people){a.play(name,loop);a.current.time=0;}
 showClip(name);setPaused(false);
}
function removeParts(){
 for(const obj of debris){obj.removeFromParent();obj.traverse(o=>o.geometry?.dispose());}
 debris=[];for(const a of people)a.parts?.reset();zones();
}
function helpers(){
 for(const a of people){
  a.helper.visible=$('skeleton').checked;
  a.model.traverse(o=>{if(o.isSkinnedMesh)o.material.wireframe=$('wire').checked;});
 }
}
$('wire').onchange=$('skeleton').onchange=helpers;
function spawn(name='IP_Run_Front'){
 scenario=null;$('message').hidden=true;
 removeParts();
 for(const a of people){a.helper.removeFromParent();a.helper.dispose();a.dispose();}
 people=[];
 const cols=Math.ceil(Math.sqrt(count*1.35)),rows=Math.ceil(count/cols);
 for(let i=0;i<count;i++){
  const a=new Zombie(asset,catalog,{parts:asset===assets[0]?bodyParts:null,initial:name,
   onRagdoll:()=>notify('Поза передана в onRagdoll · физика не подключена',0)});
  a.model.position.set(count===1?0:(i%cols-(cols-1)/2)*1.24,0,count===1?(approach?-7:0):((rows-1)/2-Math.floor(i/cols))*1.34);
  a.helper=new T.SkeletonHelper(a.model);a.helper.material.depthTest=false;a.helper.renderOrder=10;
  a.helper.material.vertexColors=false;a.helper.material.toneMapped=false;a.helper.material.color.setHex(0xff9f50);
  scene.add(a.model,a.helper);
  a.feet=count>1?[]:['foot_l','foot_r'].map(n=>[a.model.getObjectByName(n),shadow(a.model,.44,.53)]);
  if(count===1)shadow(a.model,1.17,.82);
  else crowdShadow.setMatrixAt(i,shadowMatrix.setPosition(a.model.position.x,.003,a.model.position.z));
  a.play(name,loop,0);a.seek(meta.get(name).duration*((i*.381966)%1));people.push(a);
 }
 crowdShadow.count=count;crowdShadow.visible=count>1;crowdShadow.instanceMatrix.needsUpdate=true;
 z=people[0];rings.visible=!approach&&count===1;
 $('testMode').children[1].disabled=asset!==assets[0]||count!==1;
 if($('testMode').children[1].disabled){cut=false;select('testMode',0);}
 helpers();zones();showClip(name);home();setPaused(false);
}
$('model').onchange=async()=>{
 if(!z)return;
 const ix=+$('model').value;
 if(ix&&!assets[1]){
  try{
   const base=await loader.loadAsync(window.localBase||'Zombie_BaseGeometry.glb');
   base.scene.traverse(o=>{if(o.isSkinnedMesh)o.material=assets[0].scene.getObjectByName(o.name).material;});
   assets[1]={scene:base.scene,animations:assets[0].animations};
  }catch{notify('Не найден Zombie_BaseGeometry.glb');$('model').value=0;return;}
 }
 asset=assets[+$('model').value];spawn(active);
};
choices('mode',k=>{if(!z)return;if(k){count=1;select('count',0);spawn();}playbackMode(!!k);});
choices('count',(_,b)=>{if(!z)return;count=+b.textContent;approach=false;select('mode',0);spawn(active);});
function hit(zone,strong=false){
 if(!z)return;if(!z.alive)spawn();
 for(const a of people)a.hit(zone,{strong});
 showClip(z.name);setPaused(false);mobile('center');
}
function zones(){
 $('zones').replaceChildren();$('strong').hidden=cut;$('restore').hidden=!cut;
 const entries=cut?{head:'Голова',arm_l:'Л. плечо',arm_r:'П. плечо',forearm_l:'Л. предплечье',forearm_r:'П. предплечье',leg_l:'Л. колено',leg_r:'П. колено'}:
 {head:'Голова',torso:'Корпус',arm_l:'Левое плечо',arm_r:'Правое плечо',leg_l:'Левая нога',leg_r:'Правая нога'};
 for(const [key,text] of Object.entries(entries)){
  const b=button($('zones'),text,()=>{
   scenario=null;if(!cut){hit(key);return;}
   const piece=z?.detach(key);
   if(piece){piece.userData.v=.4;setPaused(false);piece.userData.sign=key.endsWith('_r')?-1:1;debris.push(piece);scene.add(piece);zones();mobile('center');}
  });
  b.disabled=!!(cut&&z?.parts?.removed.has(key));
 }
}
choices('testMode',k=>{cut=!!k;zones();});
$('restore').onclick=removeParts;
$('strong').onclick=()=>{scenario=null;hit('torso',true);};
for(const [label,start,zone,type] of [
 ['Бег → попадание → бег','IP_Run_Front','leg_l','normal'],
 ['Бег → падение → подъём','IP_Run_Front','torso','strong'],
 ['Атака → попадание','IP_RightAttack_01','arm_r','normal'],
 ['Бег → передача в ragdoll','IP_Run_Front','head','lethal']]){
 button($('scenarios'),label,()=>{if(!z)return;play('IP_Run_Front');if(start!=='IP_Run_Front')play(start);scenario={wait:.7,zone,type};mobile('center');});
}
$('pause').onclick=()=>{if(!z)return;if(!z.alive){spawn();$('message').hidden=true;return;}
 if(z.current.paused)play(z.name);else setPaused(!paused);};
$('repeat').onclick=()=>{loop=!loop;$('repeat').classList.toggle('selected',loop);
 for(const a of people)if(!a.queue.length){a.repeat=loop;a.current.setLoop(loop?T.LoopRepeat:T.LoopOnce,loop?Infinity:1);}};
function seek(t){if(!z?.alive)return;scenario=null;setPaused(true);for(const a of people)a.seek(t);}
$('time').oninput=()=>seek(+$('time').value*meta.get(active).duration);
function frame(delta){if(z){const c=meta.get(active);seek((Math.round(z.current.time*c.fps)+delta)/c.fps);}}
$('next').onclick=()=>frame(1);$('prev').onclick=()=>frame(-1);
window.addEventListener('keydown',e=>{
 if(['INPUT','SELECT'].includes(e.target.tagName)||files.open)return;
 if(e.code==='Space'){e.preventDefault();$('pause').click();}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();frame(e.key==='ArrowLeft'?-1:1);}
});
$('reset').onclick=()=>{
 if(!ready)return;
 $('message').hidden=true;scenario=null;count=1;approach=cut=paused=false;loop=true;
 for(const k of ['mode','testMode','count'])select(k,0);
 $('model').value=0;asset=assets[0];$('rate').value=1;$('fade').value=.18;
 $('wire').checked=$('skeleton').checked=false;floor.visible=true;
 $('grid').classList.add('selected');$('repeat').classList.add('selected');
 $('query').value=$('category').value='';catalogList();spawn();list.querySelector('.active')?.scrollIntoView({block:'center'});
};
const v=new T.Vector3(),inv=new T.Quaternion(),box=new T.Box3();
controls.addEventListener('change',axis);
function axis(){
 inv.copy(camera.quaternion).invert();
 $('axes').innerHTML=['#ff835f','#7bddb6','#81bfff'].map((col,i)=>{
  v.set(0,0,0).setComponent(i,1).applyQuaternion(inv);
  return '<path stroke="'+col+'" d="M31 31L'+(31+v.x*19)+' '+(31-v.y*19)+'"/><text fill="'+col+'" text-anchor="middle" x="'+(31+v.x*25)+'" y="'+(34-v.y*25)+'">'+'XYZ'[i]+'</text>';
 }).join('');
}
let last=0,start=0,frames=0;
function tick(now){
 const dt=Math.min(.33,(now-last)/1000);last=now;
 if(!manual){
  const k=1-Math.exp(-7*dt);
  controls.target.lerp(desiredTarget,k);camera.position.lerp(desiredCamera,k);
 }
 controls.update();
 if(!paused){
  if(scenario&&(scenario.wait-=dt*z.rate)<=0){
   const {zone,type}=scenario;scenario=null;
   if(type==='lethal'){for(const a of people)a.hit(zone,{lethal:true});setPaused(true);}
   else hit(zone,type==='strong');
  }
  for(const a of people)a.update(dt);
  if(z.name!==active)showClip(z.name);
  if(z.current.paused&&!z.queue.length)setPaused(true);
  if(approach&&z.alive){z.model.position.z+=dt*z.velocity;if(z.model.position.z>.27)z.model.position.z=-7;}
  for(const p of debris)if(!p.userData.stopped){
   p.userData.v-=dt*9.81;p.position.y+=dt*p.userData.v;
   p.position.x+=dt*p.userData.sign*.63;p.rotation.z-=dt*3*p.userData.sign;
   box.setFromObject(p,true);if(box.min.y<0){p.position.y-=box.min.y;p.userData.stopped=true;}
  }
 }
 for(const a of people)for(const [foot,m] of a.feet){
  foot.getWorldPosition(v);v.sub(a.model.position);m.position.x=v.x;m.position.z=v.z+.04;
  m.visible=v.y<.24&&!a.parts?.removed.has('leg_'+foot.name.slice(-1));
 }
 const c=meta.get(active),t=z.current.time;
 $('time').value=t/c.duration;bar($('time'));
 $('stamp').textContent=t.toFixed(2)+' / '+c.duration.toFixed(2)+' с';
 $('frame').textContent='Кадр '+(Math.round(t*c.fps)+1)+' / '+c.frames;
 renderer.render(scene,camera);frames++;
 if(now-start>=550){
  $('fps').textContent=(1000*frames/(now-start)).toFixed(1000*frames/(now-start)<10?1:0);frames=0;start=now;
  $('poly').textContent=renderer.info.render.triangles.toLocaleString('ru');
  $('calls').textContent=renderer.info.render.calls;axis();
 }
}
if(window.localZombie){
 $('links').querySelector('[download="Zombie_Animated.glb"]').href=window.localZombie;
 $('choose').hidden=true;
}
if(location.protocol==='file:'){
 for(const a of $('links').querySelectorAll('a'))if(/zip|blend/.test(a.download))a.hidden=true;
}
const loader=new GLTFLoader();
function init(data){
 if(data.animations.length!==71||!data.scene.getObjectByName('Z_Body'))throw Error('Нужен Zombie_Animated.glb этой сборки');
 assets=[data];asset=data;$('loading').hidden=true;files.close();ready=true;resize();$('reset').click();axis();
 renderer.setAnimationLoop(tick);
}
function failed(err){console.error(err);$('loading').hidden=false;$('loading').textContent='Откройте Zombie_Animated.glb через меню «Файлы»';}
$('local').onchange=async e=>{try{serial++;init(await loader.parseAsync(await e.target.files[0].arrayBuffer(),''));}catch(err){failed(err);}};
catalogList();zones();updateSliders();
loader.loadAsync(window.localZombie||'Zombie_Animated.glb',e=>{if(e.total)$('loading').textContent='Загрузка модели · '+Math.round(e.loaded/e.total*100)+'%';}).then(d=>{if(!serial)init(d);}).catch(failed);
