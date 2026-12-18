import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1}); // CPU skinning only. Browser tests load actual images.
const dir=process.argv[2]+'/';
async function load(path){
 const raw=fs.readFileSync(dir+path);
 return new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
}
const {scene,animations}=await load('Zombie_Animated.glb');
const catalog=JSON.parse(fs.readFileSync(dir+'Zombie_Animation_Catalog.json'));
const mixer=new T.AnimationMixer(scene);
assert.equal(animations.length,catalog.clips.length);
const meshes=scene.children.filter(m=>m.isSkinnedMesh);
assert.equal(meshes.length,6);
assert.equal(meshes[0].skeleton.bones.length,63);
const root=scene, tmp=new T.Vector3(),v=new T.Vector3();
let minY=Infinity, sampled=0,maxLoop=0,worst='';
for(const clip of animations){
 const c=catalog.clips.find(x=>x.name===clip.name);
 assert(Math.abs(c.duration-clip.duration)<1e-5);
 assert(clip.tracks.every(t=>!t.name.includes('scale')));
 const action=mixer.clipAction(clip).reset().setLoop(T.LoopOnce,1).play();
 action.clampWhenFinished=true;
 let first;
 for(let frame=0;frame<=2*(c.frames-1);frame++){
  action.time=frame/(2*(c.frames-1))*clip.duration;mixer.update(0);scene.updateMatrixWorld(true);
  assert(root.position.length()<1e-6);
  meshes[0].skeleton.update();
  const mats=meshes[0].skeleton.boneMatrices;
  if(!frame)first=mats.slice();
  if(c.speed&&frame===2*(c.frames-1))maxLoop=Math.max(maxLoop,...mats.map((x,i)=>Math.abs(x-first[i])));
  for(const mesh of meshes){
   const {position,skinIndex,skinWeight}=mesh.geometry.attributes;
   const a=position.array;
   for(let i=0;i<position.count;i++){
    let y=0;
    for(let k=i*4;k<i*4+4;k++){
     const w=skinWeight.array[k]; if(!w)break;
     const j=skinIndex.array[k]*16;
     y+=w*(a[i*3]*mats[j+1]+a[i*3+1]*mats[j+5]+a[i*3+2]*mats[j+9]+mats[j+13]);
    }
    if(y<minY){minY=y;worst=clip.name+' '+frame/2;}
   }
  }
  sampled++;
 }
 action.stop();
 if(c.speed){
  action.reset().setLoop(T.LoopRepeat,Infinity).play();
  mixer.update(.125);scene.updateMatrixWorld();scene.getObjectByName('foot_l').getWorldPosition(tmp);
  for(let n=0;n<100;n++)mixer.update(clip.duration);
  scene.updateMatrixWorld();assert(scene.getObjectByName('foot_l').getWorldPosition(v).distanceTo(tmp)<.00001);
  action.stop();
 }
}
console.log({clips:animations.length,sampled,minY,worst,maxLoop});
assert(Number.isFinite(minY)&&minY>=0&&maxLoop<1e-4);
