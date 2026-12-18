import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createPhysics} from './Zombie_Physics.js';
import {GameZombie} from './GameZombie.js';
import {mountDebug} from './ZombieDebug.js';
import catalog from './Zombie_Animation_Catalog.json';

import {compareAssets,compareImages} from './compare.js';
import {gameClips,select} from './tools/select.js';
const info=document.querySelector('#info');
function report(error){info.textContent=error.message??String(error);info.hidden=false;}
async function start(){
 const renderer=new T.WebGLRenderer({antialias:true});
 document.body.append(renderer.domElement);
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(42,1,.02,100);
 scene.background=new T.Color(0x1c292e);
 const controls=new OrbitControls(cam,renderer.domElement);
 const world=await createPhysics();
 const ground=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:0x485358}));
 ground.rotation.x=-Math.PI/2;scene.add(ground);
 const grid=new T.GridHelper(40,40,0xa2a9a7,0x697879);grid.position.y=.002;scene.add(grid);
 const light=new T.DirectionalLight(0xfff3dd,2.2);light.position.set(3,6,4);
 scene.add(light,new T.HemisphereLight(0xcbeaff,0xe8d4c3,1.7));
 let source=null;
 const exportButton=document.querySelector('#export');
 exportButton.onclick=async()=>{
   try{
     const names=gameClips(catalog);
     const bytes=select(source,names);
     const blob=new Blob([bytes],{type:'model/gltf-binary'});
     const link=document.createElement('a');
     link.href=URL.createObjectURL(blob);link.download='Zombie_Game_V83_candidate.glb';
     link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
     info.textContent=names.length+' клипов · SHA-256 '+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
   }catch(e){report(e);}
 };
 const assets=new Map(),files=new Map();
 let selected='original',actors=[],panel;
 const reportAsset=key=>key==='original'?'оригинал V2':'игровую модель';
 async function load(key,file){
   const buffer=await file.arrayBuffer();
   const view=new DataView(buffer);
   if(view.byteLength<28||view.getUint32(0,true)!==0x46546c67)throw Error(file.name+' — нужен бинарный glTF 2');
   const desc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,view.getUint32(12,true))));
   if([...(desc.images||[]),...(desc.buffers||[])].some(x=>x.uri))throw Error('GLB содержит внешние ссылки');
   const loader=new GLTFLoader();
   let failed=false;
   loader.manager=new T.LoadingManager();
   loader.manager.onError=()=>{failed=true;};
   const asset=await loader.parseAsync(buffer,'');
   if(failed)throw Error(file.name+' — ошибка декодирования текстур');
   if(key==='original'){
     const offset=view.getUint32(12,true)+28;
     if(view.getUint32(offset-4,true)!==0x004e4942||view.getUint32(offset-8,true)!==buffer.byteLength-offset)throw Error('Неверный блок BIN');
     source={doc:desc,bin:new Uint8Array(buffer,offset)};
   }
   if(key==='game'){
     const ref=assets.get('original');
     const issues=[...compareAssets(ref,asset),...await compareImages(ref,asset)];
     const present=new Set(asset.animations.map(c=>c.name));
     const missing=ref.animations.filter(c=>gameClips(catalog).includes(c.name)&&!present.has(c.name));
     const message=document.querySelector('#comparison');
     message.textContent=(issues.length?'Различия — '+issues.join(', '):'Сетки, привязка, материалы и изображения совпали.')+
        (missing.length?' Для просмотра из V2 взято клипов — '+missing.length+'.':'');
     // Legacy reduced assets may lack the clips needed for a common pose.
     // Only supply the absent clips to this in-memory preview.
     asset.animations.push(...missing);
   }
   const probe=new GameZombie(asset,catalog);probe.dispose();
   if(key==='original'){
     exportButton.disabled=false;document.getElementById('game').disabled=false;
   }
   assets.set(key,asset);files.set(key,file.name);
 }
 function spawn(count,run){
   const asset=assets.get(selected);
   if(!asset)throw Error('Сначала выберите '+reportAsset(selected));
   const cols=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/cols);
   world.clear();actors.forEach(a=>a.dispose());actors=[];
   for(let index=0;index<count;index++){
     const a=new GameZombie(asset,catalog,{index,run,physics:world});
     a.model.position.set((index%cols-(cols-1)/2)*1.55,0,-Math.floor(index/cols)*1.8);
     scene.add(a.model);actors.push(a);a.update(0,0);
   }
   cam.position.set(0,1.3+rows*.43,2.4+cols*.85);
   controls.target.set(0,.9,-(rows-1)*.9);controls.update();
   info.textContent=files.get(selected);
 }
 function selectModel(key,n,run){
   if(!assets.has(key))throw Error('Сначала выберите '+reportAsset(key));
   selected=key;spawn(n,run);
 }
 for(const key of ['original','game']){
   const input=document.getElementById(key);
   input.onchange=async()=>{
     if(!input.files.length)return;
     input.disabled=true;
     try{
       await load(key,input.files[0]);
       if(!panel&&assets.has('original')){
         spawn(1,'Run');
         panel=mountDebug({scene,world,actors:()=>actors,spawn,selectModel,report});
       }
       input.parentElement.querySelector('span').textContent=input.files[0].name;
     }catch(e){input.disabled=false;report(e);}
   };
 }
 function resize(){
   cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);
 }
 window.addEventListener('resize',resize);resize();
 const clock=new T.Clock();
 renderer.setAnimationLoop(()=>{
   try{
     const real=clock.getDelta(),dt=panel?.delta(Math.min(real,.1))??0;
     if(dt>0){
       for(const a of actors){
         if(!a.alive)continue;
         // Treadmill preview. No host route, combat, stun or speed changes.
         const speed=Number(document.querySelector('#pace').value);
         const crawl=a.movement.startsWith('LB_Crawl_');
         a.update(dt,crawl?(a.meta.get(a.movement).speed??0)*a.rate:speed*a.rate);
       }
       world.step(dt);
     }
     panel?.render(real);renderer.render(scene,cam);
   }catch(e){renderer.setAnimationLoop(null);report(e);}
 });
 info.textContent='Выберите Zombie_Animated.glb. Для сравнения добавьте игровой GLB.';
}
start().catch(report);
