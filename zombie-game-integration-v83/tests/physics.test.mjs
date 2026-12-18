import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Zombie,bodyParts,createPhysics} from '../Zombie_Integration.js';
import {fixture,catalog} from './fixture.mjs';
import {error} from './matrix.mjs';
test('detachment uses current parent transform',()=>assert(error(bodyParts)<1e-5));
test('no shared actor poses or shared static/skinned material state',()=>{
 const src=fixture(),a=new Zombie(src,catalog,{parts:bodyParts}),b=new Zombie(src,catalog,{parts:bodyParts,index:2});
 const mesh=z=>z.model.getObjectByName('Z_Body');
 assert.notEqual(mesh(a).skeleton,mesh(b).skeleton);
 assert.notEqual(mesh(a).skeleton.bones[0],mesh(b).skeleton.bones[0]);
 assert.equal(mesh(a).geometry,mesh(b).geometry);
 const p=a.detach('head'),q=b.detach('head');
 assert.equal(p.children[0].material,q.children[0].material);
 assert.notEqual(mesh(a).material,p.children[0].material);
 assert.equal(mesh(a).material.map,p.children[0].material.map);
 assert.equal(a.detach('head'),null);
 a.dispose();b.dispose();
});
test('Jolt receives current pose, individual cleanup leaves second actor intact',async()=>{
 const physics=await createPhysics(),src=fixture();
 try{
  const actors=[0,1].map(index=>new Zombie(src,catalog,{physics,index,parts:bodyParts}));
  actors.forEach((a,i)=>{
   a.model.position.x=i*4;a.update(.25+i*.2);
   const spine=a.model.getObjectByName('spine_03'),before=spine.getWorldQuaternion(new T.Quaternion());
   a.hit('torso',{lethal:true});a.update(.3);
   assert(before.angleTo(spine.getWorldQuaternion(new T.Quaternion()))<1e-6);
   assert.equal(a.physicsState.parts.length,18);
  });
  assert.equal(physics.activeBodies,36);
  actors[0].dispose();physics.step(1/60);
  assert.equal(physics.dynamic.length,18);assert.equal(physics.joints.length,17);
  actors[1].dispose();assert.equal(physics.dynamic.length,0);
  const a=new Zombie(src,catalog,{physics,parts:bodyParts});
  const f=a.detach('head');physics.fragment(f);physics.releaseFragment(f);
  assert.equal(physics.pieces.length,0);assert.equal(physics.activeBodies,0);
  a.dispose();
 }finally{physics.dispose();}
});
