import {createPhysics} from '../Zombie_Physics.js';
import {Zombie,bodyParts} from '../Zombie_Integration.js';
import * as T from 'three';
import fs from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import assert from 'node:assert/strict';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1});
const dir=process.argv[2]+'/';
const raw=fs.readFileSync(dir+'Zombie_Animated.glb');
const data=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
const catalog=JSON.parse(fs.readFileSync(dir+'Zombie_Animation_Catalog.json'));
const world=await createPhysics();
const V=T.Vector3;
for(const name of ['IP_Run_Front','IP_Fall_02','IP_RightAttack_01','LB_Crawl_LR_LR','IP_GetUp_01']){
 const a=new Zombie(data,catalog,{parts:bodyParts});
 a.play(name,true,0);a.seek(.55);
 const scene=new T.Scene();scene.add(a.model);
 if(name.startsWith('LB')){
  for(const key of ['leg_l','leg_r','arm_r']){
   const part=a.parts.detach(key);part.userData.key=key;
   scene.add(part);world.fragment(part,new V(1,2,-1));
  }
 }
 a.model.updateMatrixWorld(true);
 const sk=a.model.getObjectByName('Z_Body').skeleton;
 const pos=()=>sk.bones.map(b=>b.getWorldPosition(new V()));
 const state=pos();
 a.hit('head',{lethal:true});
 const d=world.ragdoll(a,new V(2,2,-23));
 const err=Math.max(...pos().map((p,i)=>p.distanceTo(state[i])));
 let max=0,steps=0;
 for(;steps<600;steps++){
  const p=pos();world.step(1/60);
  max=Math.max(max,...pos().map((v,i)=>v.distanceTo(p[i])));
  if(d.sleeping&&world.pieces.every(m=>!m.body.IsActive()))break;
 }
 console.log(name,d.parts.length,err,max,steps,a.pelvis.position.toArray(),world.pieces.map(p=>p.group.position.y));
 assert(d.sleeping&&steps<600);assert(Number.isFinite(max)&&err<1e-6);
 world.clear();a.dispose();
}
// Sample a non-keyframe on every clip. Check the first physics read-back at t=0 too.
const actor=new Zombie(data,catalog,{parts:bodyParts,physics:world});
let worst=0;
for(const c of catalog.clips){
 const a=new Zombie(data,catalog,{parts:bodyParts,physics:world,initial:c.name});
 a.seek(c.duration*.417);
 const bones=a.model.getObjectByName('Z_Body').skeleton.bones;
 const pose=bones.map(b=>b.getWorldPosition(new V()));
 a.hit('torso',{lethal:true});world.sync(a.physicsState);
 const err=Math.max(...bones.map((b,k)=>b.getWorldPosition(new V()).distanceTo(pose[k])));
 worst=Math.max(worst,err);
 assert(err<1e-5,c.name+' changed at handoff: '+err);
 world.clear();a.dispose();
}
console.log('handoffs',catalog.clips.length,worst);
const obstacle=world.addBox(new V(0,.5,-1.05),new V(3,1,.34));
actor.seek(.3);actor.hit('torso',{lethal:true,impulse:new V(0,0,-94)});
let touched=false;
for(let i=0;i<240&&!touched;i++){
 world.step(1/120);
 touched=world.dynamic.some(b=>world.system.WereBodiesInContact(b.GetID(),obstacle.GetID()));
}
assert(touched);console.log('body vs wall',touched);world.clear();actor.dispose();
const cut=new Zombie(data,catalog,{parts:bodyParts});
const piece=cut.detach('forearm_l');
const part=world.fragment(piece,new V(0,2,-12));
world.enabled=false;
const initial=piece.position.clone();world.step(.25);
assert.equal(initial.distanceTo(piece.position),0);
world.enabled=true;touched=false;
for(let i=0;i<1200&&part.IsActive();i++){
 world.step(1/120);
 touched ||= world.system.WereBodiesInContact(part.GetID(),obstacle.GetID());
}
console.log('fragment vs wall',touched,'sleep',!part.IsActive());
assert(touched&&!part.IsActive());world.clear();world.removeBox(obstacle);cut.dispose();
const crowd=Array.from({length:40},(_,index)=>{
 const a=new Zombie(data,catalog,{index,parts:bodyParts,physics:world});
 a.model.position.set(index%8*1.24,0,Math.floor(index/8)*1.34);
 a.hit('torso',{lethal:true,impulse:new V(0,0,-35)});
 return a;
});
assert.equal(world.joints.length,680);assert.equal(world.dynamic.length,720);
assert.equal(new Set(crowd.map(a=>a.current.time)).size,40);
for(let i=0;i<180;i++)world.step(1/60);
console.log('40 ragdolls',world.dynamic.length,'bodies, sleeping after 3s:',world.actors.filter(a=>a.sleeping).length);
assert(crowd.every(a=>Number.isFinite(a.pelvis.position.y)));
world.clear();assert.equal(world.dynamic.length+world.joints.length,0);
for(const a of crowd)a.dispose();
world.dispose();
