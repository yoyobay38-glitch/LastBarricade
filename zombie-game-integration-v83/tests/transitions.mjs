import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { Zombie,bodyParts,hits } from '../Zombie_Integration.js';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1});
const dir=process.argv[2]+'/';
const raw=fs.readFileSync(dir+'Zombie_Animated.glb');
const data=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
const catalog=JSON.parse(fs.readFileSync(dir+'Zombie_Animation_Catalog.json'));
let cancels=0,rag=0,leg=0;
const make=()=>new Zombie(data,catalog,{parts:bodyParts,cancelAttack:()=>cancels++,onRagdoll:({bones})=>rag=Object.keys(bones).length,onLegLoss:()=>leg++});
const a=make(),b=make();
const body=z=>z.model.getObjectByName('Z_Body');
assert.equal(body(a).geometry,body(b).geometry);assert.equal(body(a).material,body(b).material);
assert.equal(a.current.getClip(),b.current.getClip());assert.notEqual(body(a).skeleton,body(b).skeleton);
const count=obj=>{let n=0;obj.traverseVisible(o=>{if(o.isMesh&&!o.userData.cap)n+=o.geometry.index.count/3;});return n;};
for(const key of ['head','arm_l','arm_r','leg_l','leg_r','forearm_l','forearm_r']){
 a.update(.15);const obj=a.detach(key,{fall:false});
 assert(obj&&count(obj)>0);assert.equal(count(a.model)+count(obj),21145);
 a.update(.1);assert.equal(count(b.model),21145);
 a.parts.reset();assert.equal(count(a.model),21145);console.log(key,count(obj));
}
assert.equal(leg,2);
a.play('IP_RightAttack_01');a.update(.45);
const vec=new T.Vector3();
for(const zone of [...Object.keys(hits),'strong']){
 a.hit(zone==='strong'?'torso':zone,{strong:zone==='strong'});
 let minY=10,worst,frames=0;const sequence=[];
 for(let i=0;i<800;i++){
  a.update(1/60);
  if(sequence.at(-1)!==a.name)sequence.push(a.name);
  if(a.elapsed<=a.blend){
   a.model.updateMatrixWorld(true);
   a.model.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    for(let i=0;i<o.geometry.attributes.position.count;i++){
     const y=o.getVertexPosition(i,vec).applyMatrix4(o.matrixWorld).y;
     if(y<minY){minY=y;worst=a.name;}
    }
   });
   frames++;
  }
  if(a.name==='IP_Run_Front'&&a.elapsed>.4)break;
 }
 console.log(zone,minY,worst,sequence.join('/'));
 assert.equal(a.name,'IP_Run_Front');assert(minY>=0);
}
assert.equal(cancels,1);
a.setSpeed(2);a.update(.1);assert.equal(a.velocity,2);
a.hit('head',{lethal:true});assert.equal(rag,63);assert.equal(a.alive,false);assert.equal(b.alive,true);
assert.equal(b.current.time,0);
console.log('PASS');
const mover=make();
mover.hit('torso');mover.update(.28);
const before=mover.pelvis.getWorldPosition(new T.Vector3());
mover.hit('torso');assert(before.distanceTo(mover.pelvis.getWorldPosition(vec))<1e-5);
mover.detach('arm_l');
for(let i=0;i<8;i++)assert(mover.attack().includes('Right'));
mover.detach('forearm_r');assert.equal(mover.attack(),false);
let lowest=Infinity,highest=-Infinity,checks=0;
for(const c of catalog.clips.filter(c=>c.name.startsWith('LB_Crawl_'))){
 const [,,legs,arms]=c.name.split('_'),a=make();
 a.update(.45);
 for(const side of ['L','R'])if(!arms.includes(side))a.detach('arm_'+side.toLowerCase());
 for(const side of legs)a.detach('leg_'+side.toLowerCase());
 assert.equal(a.name,'LB_Collapse');
 for(let i=0;i<125;i++)a.update(1/60);
 assert.equal(a.name,c.name);assert.equal(a.velocity,c.speed);
 for(let i=0;i<20;i++){
  a.update(c.duration/20);a.model.updateMatrixWorld(true);
  let min=Infinity;
  a.model.traverseVisible(o=>{
   if(!o.isSkinnedMesh)return;
   for(const k of new Set(o.geometry.index.array)){
    min=Math.min(min,o.getVertexPosition(k,vec).applyMatrix4(o.matrixWorld).y);
   }
  });
  lowest=Math.min(lowest,min);highest=Math.max(highest,min);checks++;
 }
 a.hit('torso');for(let i=0;i<90;i++)a.update(1/60);
 assert.equal(a.name,c.name);
 a.dispose();
}
console.log('Ground contact, visible meshes only',checks,lowest,highest);
assert(lowest>=0&&highest<.015);
console.log('PASS crawl');
