import * as T from 'three';
import {fixture,catalog} from './fixture.mjs';
import {Zombie,bodyParts,createPhysics} from '../Zombie_Integration.js';
import {bodyParts as oldParts} from '../../zombie-animation-lab/Zombie_Integration.js';
import {error} from './matrix.mjs';

export async function run(){
 const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
 document.body.append(renderer.domElement);renderer.setSize(600,320);
 const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
 const result={renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),r:T.REVISION,before:error(oldParts),after:error(bodyParts)};
 const cam=new T.OrthographicCamera(-2,2,2,-.13,.01,20);cam.position.z=5;
 const world=await createPhysics();
 const scene=new T.Scene();scene.add(new T.AmbientLight(0xffffff,3));
 const asset=fixture();
 const sample=(parts)=>{
   const actors=[0,1,2].map(index=>new Zombie(asset,catalog,{parts,index,physics:world}));
   actors.forEach((a,i)=>{a.model.position.x=(i-1)*1.25;scene.add(a.model);a.update(.01);});
   let samplers=0,conflicts=0;
   for(const actor of actors)actor.model.getObjectByName('Z_Body').onAfterRender=()=>{
     const p=gl.getParameter(gl.CURRENT_PROGRAM);
     const unit=name=>gl.getUniform(p,gl.getUniformLocation(p,name));
     if(unit('map')===unit('boneTexture'))conflicts++;
     samplers++;
   };
   renderer.render(scene,cam);
   const fragment=actors[1].detach('head');scene.add(fragment);
   for(let i=0;i<16;i++){
     fragment.position.z=i%2?1:-1;
     for(const a of actors)a.update(1/60);
     renderer.render(scene,cam);
   }
   fragment.removeFromParent();fragment.traverse(o=>o.geometry?.dispose());
   actors.forEach(a=>a.dispose());
   return {samplers,conflicts};
 };
 result.shared=sample(oldParts);result.separate=sample(bodyParts);
 const actor=new Zombie(asset,catalog,{parts:bodyParts,physics:world});scene.add(actor.model);
 actor.update(.2);
 const piece=actor.detach('head');scene.add(piece);
 const wall=world.addBox(new T.Vector3(0,1,-.55),new T.Vector3(4,2,.2));
 world.fragment(piece,new T.Vector3(0,1,-20));
 actor.hit('torso',{lethal:true,impulse:new T.Vector3(0,0,-12)});
 let minZ=Infinity,minY=Infinity;
 for(let i=0;i<600;i++){
   world.step(1/60);minZ=Math.min(minZ,piece.position.z);minY=Math.min(minY,piece.position.y);
   if(i%60===0)renderer.render(scene,cam);
 }
 result.jolt={minZ,minY,sleep:world.dynamic.every(b=>!b.IsActive()),bodies:world.dynamic.length};
 world.removeBox(wall);world.clear();actor.dispose();
 result.clear=[world.dynamic.length,world.joints.length,world.actors.length,world.pieces.length];
 result.gl=gl.getError();world.dispose();renderer.dispose();
 return result;
}
