import {GameZombie} from '../GameZombie.js';
import {hits,createPhysics} from '../Zombie_Integration.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as T from 'three';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import catalog from '../Zombie_Animation_Catalog.json' with {type:'json'};
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1});
const buf=fs.readFileSync(process.argv[2]);
const asset=await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length),'');
const world=await createPhysics();
const make=(index=0,run='Run')=>new GameZombie(asset,catalog,{index,run,physics:world});
const count=root=>{
 let n=0;root.traverseVisible(m=>{if(m.isMesh&&!m.userData.cap)n+=m.geometry.index.count/3;});return n;
};
for(const run of ['Run','Sprint']){
 const a=make(1,run);
 const base=a.meta.get(a.name).speed;
 const frames=90,dt=a.current.getClip().duration*base/(1.8*frames);
 const start=a.current.time;let low=Infinity,high=-Infinity;
 const p=new T.Vector3();
 for(let i=0;i<frames;i++){
  a.model.position.z+=dt*1.8;a.update(dt,1.8);
  let y=Infinity;
  a.model.traverseVisible(m=>{
   if(m.isSkinnedMesh)for(let k=0;k<m.geometry.attributes.position.count;k++)y=Math.min(y,m.getVertexPosition(k,p).applyMatrix4(m.matrixWorld).y);
  });
  low=Math.min(low,y);high=Math.max(high,y);
  for(const c of a.boxes.live)assert(c.a.distanceTo(c.bone.getWorldPosition(p))<1e-6);
 }
 assert(Math.abs(start-a.current.time)<1e-5);
 console.log(run,'min and max lowest point',low,high,'distance',a.model.position.z);
 for(const [key,clip] of Object.entries(hits)){
  const time=a.current.time;
  a.hit(key,{stunSeconds:.24});assert.equal(a.name,clip);
  a.update(.08,0);a.hit(key,{strong:true,stunSeconds:.32});
  for(let j=0;j<20;j++)a.update(1/60,0);
  assert.equal(a.name,a.movement);assert(Math.abs(a.current.time-time)<1e-5);
 }
 a.dispose();
}
for(const key of ['head','arm_l','arm_r','forearm_l','forearm_r','leg_l','leg_r']){
 const a=make(4);a.model.position.set(1,0,-3);a.model.rotation.y=.53;a.update(.23,1.8);
 const f=a.detach(key);assert(f);
 assert(!a.boxes.live.some(c=>a.parts.removed.has(c.key)));
 assert.equal(count(a.model)+count(f),21145);
 world.fragment(f,new T.Vector3(2,2,-4));
 for(let i=0;i<300;i++){if(i<70)a.update(1/60,1);world.step(1/60);}
 assert(!world.activeBodies,key);
 assert(a.alive);
 if(key.startsWith('leg')){assert(a.name.startsWith('LB_Crawl_'));a.hit('torso');assert.equal(a.name,'IP_Ground_02');}
 assert(!a.detach(key));a.dispose();world.clear();
 console.log(key,'conserved, detached collider sleeps');
}
for(const n of [1,5,10,20,40]){
 const group=Array.from({length:n},(_,i)=>make(i));
 const samples=[];
 for(let i=0;i<100;i++){
  const t=performance.now();
  for(const a of group)a.update(1/60,1.8);
  if(i>=20)samples.push(performance.now()-t);
 }
 samples.sort((a,b)=>a-b);console.log('CPU',n,samples[40].toFixed(3),samples[76].toFixed(3));
 group.forEach(a=>a.dispose());
}
world.dispose();
