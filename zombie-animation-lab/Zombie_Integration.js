import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export const hits = Object.freeze({
  head:'IP_Hit_Head', torso:'IP_Hit_Spine', arm_l:'IP_Hit_LeftShoulder',
  arm_r:'IP_Hit_RightShoulder', leg_l:'IP_Hit_LeftLeg', leg_r:'IP_Hit_RightLeg'
});
const locomotion = /IP_(Walk|Run|Sprint)_/;
const geometryCache = new WeakMap();

// Partition only by original FBX object boundaries recorded in node.extras.parts.
// Instances share attributes and cached index buffers. Only a detached surface is baked.
export function bodyParts(model) {
  const sources=[], removed=new Set();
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
      for(const {mesh,original} of sources){mesh.geometry=original;mesh.visible=true;}
    },
    detach(key){
      if(!['head','arm_l','arm_r','leg_l','leg_r','forearm_l','forearm_r'].includes(key) || removed.has(key))return null;
      const keys=[key];
      if(key.startsWith('arm_')&&!removed.has('fore'+key))keys.push('fore'+key);
      model.updateWorldMatrix(true,true);
      const group=new T.Group();
      for(const {mesh,original,parts} of sources){
        const cut=parts.filter(p=>keys.includes(p.part));
        if(!cut.length)continue;
        const keep=parts.filter(p=>!keys.includes(p.part)&&!removed.has(p.part));
        const id=keep.map(p=>p.name).join('/');
        if(!geometryCache.has(original))geometryCache.set(original,new Map());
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
        group.add(new T.Mesh(g,mesh.material));
      }
      if(!group.children.length)return null;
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
      const attr=mesh.geometry.attributes;
      const pos=attr.position.array,weights=attr.skinWeight.array,idx=attr.skinIndex.array;
      for(let i=0;i<attr.position.count;i++){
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
    this.model.traverse(o=>{ if(o.isSkinnedMesh) o.frustumCulled=false; });
    this.play(options.initial || this.movement);
  }
  // The host chooses LOD meshes and provides its own visibility budget.
  setLOD(level) { this.options.selectLOD?.(this.model,level,this.parts?.removed); }
  play(name,repeat=true,fade=this.fade) {
    if (!this.alive || !this.clips.has(name)) return false;
    this.queue=[];
    if(locomotion.test(name)||name.startsWith('IP_Idle_')) this.movement=name;
    this.transition(name,repeat,fade);
    return true;
  }
  clearLift(){
    if(this.lift){this.pelvis.position.y-=this.lift;this.lift=0;}
  }
  transition(name,repeat,fade,start=0) {
    this.clearLift();
    const clip=this.clips.get(name);
    if(!clip) throw Error('Нет клипа '+name);
    const action=this.mixer.clipAction(clip);
    const previous=this.current;
    const phase=previous && locomotion.test(name) && locomotion.test(this.name)
      ? previous.time/previous.getClip().duration : 0;
    if(previous===action || !previous || !fade) {
      this.mixer.stopAllAction(); this.active.clear(); fade=0;
    }
    for (const [a,s] of this.active) s.from=a.weight;
    const initial=this.active.has(action)?action.weight:0;
    action.reset().setLoop(repeat?T.LoopRepeat:T.LoopOnce,repeat?Infinity:1);
    action.clampWhenFinished=true; action.time=start||phase*clip.duration;
    action.setEffectiveWeight(fade?initial:1).play();
    this.active.set(action,{from:initial});
    this.current=action; this.name=name; this.repeat=repeat;
    this.elapsed=0; this.blend=fade; this.mixer.update(0);
    if(fade && this.guard)this.lift=this.guard();
    this.options.onChange?.(name);
  }
  hit(zone,{strong=false,lethal=false}={}) {
    if(!this.alive || !hits[zone]) return;
    if(this.name.includes('Attack')||this.name.includes('Bite')) this.options.cancelAttack?.();
    if(lethal) {
      this.alive=false; this.queue=[]; this.model.updateMatrixWorld(true);
      const bones={}; this.model.traverse(o=>{if(o.isBone)bones[o.name]=o;});
      this.mixer.timeScale=0;
      this.options.onRagdoll?.({model:this.model,bones,zone});
      return;
    }
    this.transition(hits[zone],false,Math.min(.11,this.fade));
    const resume={name:this.movement,loop:true,fade:this.fade};
    // Fall_02 begins airborne. Enter near contact, then blend to prone Ground_01.
    this.queue=strong ? [
      {after:.37,name:'IP_Fall_02',start:.23,fade:.17},
      {name:'IP_Ground_01',fade:.38},
      {after:1.55,name:'IP_GetUp_01',fade:.4},resume
    ]:[resume];
  }
  detach(key) {
    const part=this.parts?.detach(key);
    if(part && key.startsWith('leg_')) this.options.onLegLoss?.(key,this);
    return part;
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
    const base=this.meta.get(this.name)?.speed;
    return base ? (this.speed??base)*this.rate : 0;
  }
  seek(time) {
    this.queue=[];this.transition(this.name,this.repeat,0);
    this.current.time=Math.max(0,Math.min(time,this.current.getClip().duration));
    this.current.paused=true;this.mixer.update(0);this.current.paused=false;
  }
  update(dt) {
    if(!this.alive)return;
    const step=dt*this.rate;
    this.elapsed+=step;
    const x=this.blend?Math.min(1,this.elapsed/this.blend):1;
    const f=x*x*(3-2*x);
    for(const [a,s] of this.active){
      const base=this.meta.get(a.getClip().name)?.speed;
      a.timeScale=base && this.speed!=null ? this.speed/base : 1;
      a.setEffectiveWeight(s.from*(1-f)+(a===this.current?f:0));
      if(x===1 && a!==this.current){a.stop();this.active.delete(a);}
    }
    this.clearLift();
    this.mixer.update(step);
    if(x<1 && this.guard)this.lift=this.guard();
    const next=this.queue[0];
    if(next && (next.after!=null ? this.elapsed>=next.after :
        this.current.time>=this.current.getClip().duration-.00001)){
      this.queue.shift();this.transition(next.name,!!next.loop,next.fade,next.start);
    }
  }
  dispose() {
    this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.model);
    this.model.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.dispose();});
    this.model.removeFromParent();
  }
}
