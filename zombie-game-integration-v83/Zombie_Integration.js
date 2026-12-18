import * as T from 'three';
import {seams} from './Seams.js';
export {createPhysics} from './Zombie_Physics.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export const hits = Object.freeze({
  head:'IP_Hit_Head', torso:'IP_Hit_Spine', arm_l:'IP_Hit_LeftShoulder',
  arm_r:'IP_Hit_RightShoulder', leg_l:'IP_Hit_LeftLeg', leg_r:'IP_Hit_RightLeg'
});
const locomotion = /^(IP_(Walk|Run|Sprint)_|LB_Crawl_)/;
const lining=new T.MeshStandardMaterial({color:0x452a24,roughness:.94,side:T.DoubleSide});
// Static pieces have a different shader variant. Share maps, isolate material state.
const frozenMaterials=new WeakMap();
function frozenMaterial(src){
 let material=frozenMaterials.get(src);
 if(!material){
  material=src.clone();frozenMaterials.set(src,material);
  const release=()=>{material.dispose();frozenMaterials.delete(src);src.removeEventListener('dispose',release);};
  src.addEventListener('dispose',release);
 }
 return material;
}
function refreshPose(model){
 // In r180 updateWorldMatrix alone bypasses SkinnedMesh.updateMatrixWorld.
 model.parent?.updateWorldMatrix(true,false);
 model.updateMatrixWorld(true);
}
const usedCache=new WeakMap();
function usedVertices(g){
 if(!usedCache.has(g))usedCache.set(g,Uint32Array.from(new Set(g.index.array)));
 return usedCache.get(g);
}
function surface(mesh,indices,freeze){
 const g=new T.BufferGeometry(),pts=[],idx=[],q=new T.Vector3(),a=mesh.geometry.attributes;
 for(const i of indices){
  if(freeze)mesh.getVertexPosition(i,q).applyMatrix4(mesh.matrixWorld);
  else q.fromBufferAttribute(a.position,i);
  pts.push(...q.toArray());
 }
 for(let k=1;k+1<indices.length;k++)idx.push(0,k,k+1);
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();
 if(!freeze)for(const key of ['skinIndex','skinWeight']){
  const value=a[key],arr=new value.array.constructor(4*indices.length);
  indices.forEach((v,i)=>arr.set(value.array.subarray(4*v,4*v+4),i*4));
  g.setAttribute(key,new T.BufferAttribute(arr,4));
 }
 const result=freeze?new T.Mesh(g,frozenMaterial(lining)):new T.SkinnedMesh(g,lining);
 if(!freeze)result.bind(mesh.skeleton,mesh.bindMatrix);
 result.userData.cap=true;result.frustumCulled=false;
 return result;
}
export function crawlFor(missing){
 const legs=['l','r'].filter(s=>missing.has('leg_'+s)).join('').toUpperCase();
 const arms=['l','r'].filter(s=>!missing.has('arm_'+s)&&!missing.has('forearm_'+s)).join('').toUpperCase();
 return legs?'LB_Crawl_'+legs+'_'+(arms||'None'):null;
}
export function crowdProfile(index){
 return {index,phase:(index*.61803398875)%1,tempo:1+.065*Math.sin(index*2.39996323)};
}
const geometryCache = new WeakMap();

// Partition only by original FBX object boundaries recorded in node.extras.parts.
// Instances share attributes and cached index buffers. Only a detached surface is baked.
export function bodyParts(model) {
  const sources=[], removed=new Set(),caps=new Map();
  model.traverse(o=>{if(o.isSkinnedMesh && o.userData.parts)
    sources.push({mesh:o,original:o.geometry,parts:o.userData.parts});});
  function subset(original,parts){
    const src=original.index.array,idx=[];
    for(const {start,count} of parts) idx.push(...src.subarray(start,start+count));
    return idx;
  }
  return {
    removed,
    reset(){
      removed.clear();
      for(const cap of caps.values()){cap.removeFromParent();cap.geometry.dispose();}
      caps.clear();
      for(const {mesh,original} of sources){mesh.geometry=original;mesh.visible=true;}
    },
    detach(key){
      if(!['head','arm_l','arm_r','leg_l','leg_r','forearm_l','forearm_r'].includes(key) || removed.has(key))return null;
      const keys=[key];
      if(key.startsWith('arm_')&&!removed.has('fore'+key))keys.push('fore'+key);
      refreshPose(model);
      const group=new T.Group();
      for(const {mesh,original,parts} of sources){
        const cut=parts.filter(p=>keys.includes(p.part));
        if(!cut.length)continue;
        const keep=parts.filter(p=>!keys.includes(p.part)&&!removed.has(p.part));
        const id=keep.map(p=>p.name).join('/');
        if(!geometryCache.has(original)){
          const entries=new Map();geometryCache.set(original,entries);
          const release=()=>{
            for(const g of entries.values())g.dispose();
            entries.clear();geometryCache.delete(original);
            original.removeEventListener('dispose',release);
          };
          original.addEventListener('dispose',release);
        }
        const cache=geometryCache.get(original);
        if(!cache.has(id)){
          const g=new T.BufferGeometry();
          for(const [k,v] of Object.entries(original.attributes))g.setAttribute(k,v);
          g.setIndex(subset(original,keep));cache.set(id,g);
        }
        mesh.geometry=cache.get(id);mesh.visible=!!keep.length;
        const positions=[],uv=[],map=new Map(),idx=[],point=new T.Vector3();
        for(const i of subset(original,cut)){
          if(!map.has(i)){
            map.set(i,map.size);
            mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
            positions.push(...point.toArray());
            uv.push(original.attributes.uv.getX(i),original.attributes.uv.getY(i));
          }
          idx.push(map.get(i));
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
        g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        g.setIndex(idx);g.computeVertexNormals();
        group.add(new T.Mesh(g,frozenMaterial(mesh.material)));
      }
      if(!group.children.length)return null;
      group.userData.key=key;
      if(seams[key]){
        const {mesh,body,piece}=seams[key],src=model.getObjectByName(mesh);
        const cap=surface(src,body,false);caps.set(key,cap);model.add(cap);
        group.add(surface(src,piece,true));
        if(key.startsWith('arm_')&&caps.has('fore'+key)){
          const end=caps.get('fore'+key);
          group.add(surface(src,seams['fore'+key].body,true));
          end.removeFromParent();end.geometry.dispose();caps.delete('fore'+key);
        }
      }
      keys.forEach(k=>removed.add(k));
      new T.Box3().setFromObject(group).getCenter(group.position);
      for(const o of group.children)o.position.sub(group.position);
      return group;
    }
  };
}

// Clamp only the blended pose. The two endpoints are already grounded offline.
// Project the skin matrices onto the actor-local vertical, independent of world movement.
function createFloorGuard(model){
  const pelvis=model.getObjectByName('pelvis'),meshes=[];
  model.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o);});
  if(!pelvis||!meshes.length)return null;
  const skeleton=meshes[0].skeleton;
  const inverse=new T.Matrix4(),temp=new T.Matrix4(),rows=new Float32Array(skeleton.bones.length*4);
  return ()=>{
    model.updateWorldMatrix(true,true);
    inverse.copy(model.matrixWorld).invert();
    for(let i=0;i<skeleton.bones.length;i++){
      const e=temp.multiplyMatrices(inverse,skeleton.bones[i].matrixWorld).multiply(skeleton.boneInverses[i]).elements;
      for(let j=0;j<4;j++)rows[4*i+j]=e[4*j+1];
    }
    let low=Infinity;
    for(const mesh of meshes){
      if(!mesh.visible)continue;
      const attr=mesh.geometry.attributes;
      const pos=attr.position.array,weights=attr.skinWeight.array,idx=attr.skinIndex.array;
      for(const i of usedVertices(mesh.geometry)){
        let y=0;
        for(let k=i*4;k<i*4+4;k++){
          const w=weights[k];if(!w)continue;
          const j=idx[k]*4;
          y+=w*(pos[i*3]*rows[j]+pos[i*3+1]*rows[j+1]+pos[i*3+2]*rows[j+2]+rows[j+3]);
        }
        low=Math.min(low,y);
      }
    }
    const lift=Math.max(0,.001-low);
    pelvis.position.y+=lift;
    return lift;
  };
}

export class Zombie {
  constructor(asset, catalog, options={}) {
    this.model=clone(asset.scene);
    this.clips=new Map(asset.animations.map(c=>[c.name,c]));
    this.meta=new Map(catalog.clips.map(c=>[c.name,c]));
    this.mixer=new T.AnimationMixer(this.model);
    this.options=options;
    this.pelvis=this.model.getObjectByName('pelvis');
    this.guard=options.floorGuard===false?null:createFloorGuard(this.model);
    this.lift=0;
    this.parts=options.parts?.(this.model,catalog.regions);
    this.alive=true; this.fade=.18; this.rate=1; this.speed=null;
    this.active=new Map(); this.queue=[]; this.elapsed=0;
    this.movement='IP_Run_Front';
    this.profile=crowdProfile(options.index||0);this.rate=this.profile.tempo;
    this.boneVelocity=new Map();this.lastPose=new Map();this.resumePhase=0;
    this.linearVelocity=new T.Vector3();
    this.tracked=this.model.getObjectByName('Z_Body').skeleton.bones.filter(b=>/^(pelvis|spine|neck|head|upperarm|lowerarm|hand|thigh|calf|foot)/.test(b.name)&&!b.name.includes('twist'));
    this.model.traverse(o=>{ if(o.isSkinnedMesh) o.frustumCulled=false; });
    this.play(options.initial || this.movement);
    if(this.profile.phase)this.seek(this.profile.phase*this.current.getClip().duration);
  }
  // The host chooses LOD meshes and provides its own visibility budget.
  setLOD(level) { this.options.selectLOD?.(this.model,level,this.parts?.removed); }
  play(name,repeat=true,fade=this.fade) {
    if (!this.alive || !this.clips.has(name)) return false;
    this.queue=[];
    if(locomotion.test(name)||name.startsWith('IP_Idle_')){this.movement=name;this.resumePhase=0;}
    this.transition(name,repeat,fade,undefined);
    return true;
  }
  clearLift(){
    if(this.lift){this.pelvis.position.y-=this.lift;this.lift=0;}
  }
  transition(name,repeat,fade,start) {
    this.clearLift();
    const clip=this.clips.get(name);
    if(!clip) throw Error('Нет клипа '+name);
    let action=this.mixer.clipAction(clip);
    // Re-triggering the same hit must leave its outgoing pose available to the mixer.
    if(fade&&this.active.has(action)&&/^(IP_Hit_|IP_Ground_02)/.test(name)){
      this.hitCopies??=new Map();
      const copies=this.hitCopies.get(name)??[];
      this.hitCopies.set(name,copies);
      action=copies.find(a=>!this.active.has(a));
      if(!action){
        // A third hit can arrive before either of the previous poses has faded.
        // Bound the pool under sustained fire by recycling the weakest outgoing action.
        if(copies.length<3){
          action=this.mixer.clipAction(clip.clone());copies.push(action);
        }else{
          action=[this.mixer.clipAction(clip),...copies].filter(a=>a!==this.current)
            .sort((a,b)=>a.weight-b.weight)[0];
        }
      }
    }
    const previous=this.current;
    const phase=previous && locomotion.test(name) && locomotion.test(this.name)
      ? previous.time/previous.getClip().duration : 0;
    if(previous===action || !previous || !fade) {
      this.mixer.stopAllAction(); this.active.clear(); fade=0;
    }
    for (const [a,s] of this.active) s.from=a.weight;
    const initial=this.active.has(action)?action.weight:0;
    action.reset().setLoop(repeat?T.LoopRepeat:T.LoopOnce,repeat?Infinity:1);
    action.clampWhenFinished=true; action.time=start??phase*clip.duration;
    action.setEffectiveWeight(fade?initial:1).play();
    this.active.set(action,{from:initial});
    this.current=action; this.name=name; this.repeat=repeat;
    this.elapsed=0; this.blend=fade; this.mixer.update(0);
    if(fade && this.guard)this.lift=this.guard();
    this.options.onChange?.(name);
  }
  attack(random=Math.random){
    if(!this.alive)return false;
    const missing=this.parts?.removed||new Set();
    if(crawlFor(missing))return false;
    const allowed=[...this.clips.keys()].filter(name=>{
      if(!/^IP_(Leftt?|Right)Attack/.test(name))return false;
      const side=name.includes('Left')?'l':'r';
      return !missing.has('arm_'+side)&&!missing.has('forearm_'+side);
    });
    if(!allowed.length)return false;
    const pool=allowed.filter(n=>n!==this.previousAttack);
    this.previousAttack=pool[Math.floor(random()*pool.length)]||allowed[0];
    if(this.name===this.movement)this.resumePhase=this.current.time/this.current.getClip().duration;
    this.play(this.previousAttack,false);
    this.queue=[{name:this.movement,loop:true,fade:.23,start:this.resumePhase*this.clips.get(this.movement).duration}];
    return this.previousAttack;
  }
  hit(zone,{strong=false,lethal=false,impulse=new T.Vector3(),velocity=this.linearVelocity}={}) {
    if(!this.alive || !hits[zone]) return;
    if(this.name.includes('Attack')||this.name.includes('Bite')) this.options.cancelAttack?.();
    if(lethal) {
      this.alive=false; this.queue=[]; refreshPose(this.model);
      const bones={}; this.model.traverse(o=>{if(o.isBone)bones[o.name]=o;});
      this.mixer.timeScale=0;
      this.physicsState=this.options.physics?.ragdoll(this,impulse,velocity,zone);
      this.options.onRagdoll?.({model:this.model,bones,zone,physics:this.physicsState});
      return;
    }
    const crawl=crawlFor(this.parts?.removed||new Set());
    if(this.name===this.movement)this.resumePhase=this.current.time/this.current.getClip().duration;
    if(crawl||this.name.startsWith('LB_Crawl_')){
      if(this.name==='LB_Collapse')return;
      const back=crawl||this.name;
      this.transition('IP_Ground_02',false,.25,.24);
      this.queue=[{name:back,loop:true,after:.53,fade:.36}];
      return;
    }
    const resume={name:this.movement,loop:true,fade:Math.max(.22,this.fade),
      start:this.resumePhase*this.clips.get(this.movement).duration};
    this.transition(hits[zone],false,.14);
    this.queue=strong ? [
      {after:.39,name:'LB_Collapse',fade:.31},
      {name:'IP_Ground_01',fade:.46},
      {after:1.55,name:'IP_GetUp_01',fade:.61},resume
    ]:[resume];
  }
  detach(key,{fall=true}={}) {
    if(!this.alive)return null;
    const part=this.parts?.detach(key);
    if(!part)return null;
    if(key.startsWith('leg_'))this.options.onLegLoss?.(key,this);
    if(fall&&key.includes('arm_')&&this.name.includes('Attack')&&
        (this.name.includes('Left')?'l':'r')===key.slice(-1))this.hit('arm_'+key.slice(-1));
    const crawl=crawlFor(this.parts.removed);
    if(fall&&crawl&&this.clips.has(crawl)){
      if(/Attack|Bite/.test(this.name))this.options.cancelAttack?.();
      this.movement=crawl;this.setSpeed(null);
      const onFloor=this.name.startsWith('LB_Crawl_')||this.name.startsWith('IP_Ground_')||this.pelvis.position.y<.34;
      if(this.name!=='LB_Collapse'&&!onFloor)this.transition('LB_Collapse',false,.31);
      if(this.name==='LB_Collapse')this.queue=[{name:crawl,loop:true,fade:.49,start:this.profile.phase*this.clips.get(crawl).duration}];
      else {this.queue=[];if(this.name!==crawl)this.transition(crawl,true,.42);}
    }
    return part;
  }
  sampleVelocity(dt){
    if(!this.options.physics)return;
    this.model.updateWorldMatrix(true,true);
    for(const bone of this.tracked){
      let last=this.lastPose.get(bone);
      if(!last){last=new T.Vector3();this.lastPose.set(bone,last);this.boneVelocity.set(bone.name,new T.Vector3());}
      const v=this.boneVelocity.get(bone.name);
      v.setFromMatrixPosition(bone.matrixWorld).sub(this.model.position);
      if(dt>0&&this.measured)v.sub(last).multiplyScalar(1/dt).clampLength(0,3.6);
      else v.setScalar(0);
      last.setFromMatrixPosition(bone.matrixWorld).sub(this.model.position);
    }
    this.measured=true;
  }
  stopMomentum(){
    this.measured=false;this.linearVelocity.setScalar(0);
    for(const v of this.boneVelocity.values())v.setScalar(0);
  }
  registerCrawl(clip,speed) {
    if(!clip?.tracks?.length || !(speed>0)) throw Error('Нужны клип и скорость ползания');
    this.clips.set(clip.name,clip); this.meta.set(clip.name,{speed});
    this.movement=clip.name;
    return this.play(clip.name);
  }
  setSpeed(metresPerSecond=null) {
    this.speed=metresPerSecond==null?null:Math.max(0,metresPerSecond);
  }
  get velocity() {
    if(!this.alive)return 0;
    let v=0;
    for(const [a] of this.active){
      const base=this.meta.get(a.getClip().name)?.speed;
      if(base)v+=a.weight*(this.speed??base)*this.rate;
    }
    return v;
  }
  seek(time) {
    this.queue=[];this.transition(this.name,this.repeat,0);
    this.current.time=Math.max(0,Math.min(time,this.current.getClip().duration));
    this.current.paused=true;this.mixer.update(0);this.current.paused=false;this.stopMomentum();
  }
  update(dt) {
    if(!this.alive)return;
    const step=dt*this.rate;
    this.elapsed+=step;
    const x=this.blend?Math.min(1,this.elapsed/this.blend):1;
    const f=x*x*(3-2*x);
    for(const [a,s] of this.active){
      const base=this.meta.get(a.getClip().name)?.speed;
      a.timeScale=base && this.speed!=null ? this.speed/base : (s.playback??1);
      a.setEffectiveWeight(s.from*(1-f)+(a===this.current?f:0));
      if(x===1 && a!==this.current){a.stop();this.active.delete(a);}
    }
    this.clearLift();
    this.mixer.update(step);
    if(x<1 && this.guard)this.lift=this.guard();
    this.sampleVelocity(dt);
    const next=this.queue[0];
    if(next && (next.after!=null ? this.elapsed>=next.after :
        this.current.time>=this.current.getClip().duration-.00001)){
      this.queue.shift();this.transition(next.name,!!next.loop,next.fade,next.start);
    }
  }
  dispose() {
    this.options.physics?.releaseActor?.(this);
    this.physicsState=null;
    this.parts?.reset();
    this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.model);
    this.model.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.dispose();});
    this.model.removeFromParent();
  }
}
