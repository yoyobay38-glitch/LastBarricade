import * as T from 'three';
import {Zombie,bodyParts,crawlFor,hits} from './Zombie_Integration.js';

export const runs={Run:'IP_Run_Front',Sprint:'IP_Sprint_Front'};
const zoneFor=z=>z.startsWith('thigh_')?'leg_'+z.slice(-1):z.startsWith('forearm_')?z.slice(4):z;
const isGait=name=>Object.values(runs).includes(name)||name.startsWith('LB_Crawl_');

// The host owns movement, stun, hit acceptance, damage and death.
// Only the visible animation follows its measured speed.
export class GameZombie extends Zombie {
 constructor(asset,catalog,options={}){
  const initial=runs[options.run??'Run'];
  if(!initial)throw Error('Неизвестный вариант бега');
  const names=new Set(asset.animations.map(c=>c.name));
  const required=[...Object.values(runs),...Object.values(hits),'LB_Collapse','IP_Ground_02',
    ...catalog.clips.map(c=>c.name).filter(n=>n.startsWith('LB_Crawl_'))];
  const missing=required.filter(n=>!names.has(n));
  if(missing.length)throw Error('В GLB нет клипов '+missing.join(', '));
  super(asset,catalog,{...options,parts:bodyParts,initial});
  this.run=options.run??'Run';
  this.reaction=null;
  this.measuredSpeed=this.meta.get(initial).speed*this.rate;
  this.boxes=new BoneZones(this);
  this.head=this.model.getObjectByName('head');
  this.upper=this.model.getObjectByName('spine_03');
  this.poseBase=[new T.Quaternion(),new T.Quaternion()];
 }
 clearSway(){
  if(!this.swayed)return;
  this.head.quaternion.copy(this.poseBase[0]);this.upper.quaternion.copy(this.poseBase[1]);
  this.swayed=false;
 }
 transition(...args){
  this.clearSway();
  super.transition(...args);
 }
 switchRun(run){
  if(!runs[run])throw Error('Нужен Run или Sprint');
  this.run=run;
  if(!this.alive||crawlFor(this.parts.removed))return;
  if(this.reaction){
   this.reaction.back=runs[run];this.movement=runs[run];
  }else if(Object.values(runs).includes(this.name)&&this.name!==runs[run]){
   this.play(runs[run],true,.18);
  }else if(!isGait(this.name)){
   for(const step of this.queue)if(Object.values(runs).includes(step.name)){
    step.start=this.resumePhase*this.clips.get(runs[run]).duration;step.name=runs[run];
   }
   this.movement=runs[run];
  }
 }
 hit(key,{strong=false,impact=false,lethal=false,stunSeconds=0,impulse,velocity}={}){
  const zone=zoneFor(key);
  if(!this.alive||!hits[zone])return false;
  if(lethal){
   this.reaction=null;
   super.hit(zone,{lethal,impulse,velocity});this.boxes.update();return true;
  }
  if((!impact&&this.parts.removed.has(key))||this.name==='LB_Collapse')return false;
  if(/Attack|Bite/.test(this.name))this.options.cancelAttack?.();
  const crawl=crawlFor(this.parts.removed);
  const back=crawl||runs[this.run];
  const phase=this.reaction?.phase??(isGait(this.name)?this.current.time/this.current.getClip().duration:this.resumePhase);
  const clip=crawl?'IP_Ground_02':hits[zone];
  // Play the impact portion only. No gameplay timers are started or changed.
  const seconds=Math.min(stunSeconds>0?stunSeconds:.3,strong?.62:.42);
  const fade=Math.min(.09,seconds*.3);
  this.queue=[];
  this.transition(clip,false,fade*this.rate,crawl?.24:0);
  // Strong impacts expose more of the same approved take within the given budget.
  this.active.get(this.current).playback=(strong?1.35:1)/this.rate;
  this.reaction={back,phase,elapsed:0,seconds,returnAt:seconds*(strong?.68:.62),strong};
  return true;
 }
 detach(key,options){
  const part=super.detach(key,options);
  if(!part)return null;
  if(crawlFor(this.parts.removed))this.reaction=null;
  if(this.name==='LB_Collapse'){
   // The combat host starts moving again after its unchanged 620 ms leg fall.
   this.active.get(this.current).playback=this.current.getClip().duration/(.62*this.rate);
  }
  this.boxes.update();
  return part;
 }
 update(dt,speed=this.measuredSpeed){
  if(!this.alive)return;
  if(!Number.isFinite(dt)||dt<0||!Number.isFinite(speed)||speed<0)throw Error('Некорректное время или скорость');
  this.clearSway();
  this.measuredSpeed=speed;
  this.setSpeed(speed/this.rate);
  const r=this.reaction;
  if(r){
   const first=Math.min(dt,Math.max(0,r.returnAt-r.elapsed));
   if(first>0){
    r.elapsed+=first;
    // Preserve phase when stunned. Account for any actual travel during recoil.
    const stride=this.meta.get(r.back).speed*this.clips.get(r.back).duration;
    if(stride>0)r.phase=(r.phase+first*speed/stride)%1;
    super.update(first);
   }
   if(r.elapsed+1e-9>=r.returnAt){
    this.reaction=null;
    this.transition(r.back,true,(r.seconds-r.returnAt)*this.rate,r.phase*this.clips.get(r.back).duration);
    if(dt>first)super.update(dt-first);
   }
  }else super.update(dt);
  if(this.gaitPhase!=null&&Object.values(runs).includes(this.name)&&speed>0){
   const w=this.current.weight*Math.min(speed,1),u=this.gaitPhase;
   this.poseBase[0].copy(this.head.quaternion);this.poseBase[1].copy(this.upper.quaternion);
   this.head.rotateZ(.055*w*Math.sin(u*1.2+1));this.upper.rotateZ(.033*w*Math.sin(u));
   this.swayed=true;
  }
  this.boxes.update();
 }
}

// World-space capsules for the host's hit query. Debug meshes use the same endpoints.
export class BoneZones {
 constructor(actor){
  this.actor=actor;this.all=[];this.live=[];
  const add=(key,a,b,r)=>{
   const bone=actor.model.getObjectByName(a),end=b&&actor.model.getObjectByName(b);
   if(!bone||(b&&!end))throw Error('Нет кости '+a+' или '+b);
   this.all.push({key,zone:zoneFor(key),bone,end,r,a:new T.Vector3(),b:new T.Vector3()});
  };
  add('head','head',null,.105);
  add('torso','pelvis','spine_02',.147);add('torso','spine_02','neck_01',.168);
  for(const s of ['l','r']){
   add('arm_'+s,'upperarm_'+s,'lowerarm_'+s,.067);
   add('forearm_'+s,'lowerarm_'+s,'hand_'+s,.056);
   add('forearm_'+s,'hand_'+s,'middle_03_'+s,.048);
   // The thigh remains after shin loss. Its damage zone remains the leg.
   add('thigh_'+s,'thigh_'+s,'calf_'+s,.09);
   this.all.at(-1).zone='leg_'+s;
   add('leg_'+s,'calf_'+s,'foot_'+s,.072);add('leg_'+s,'foot_'+s,'ball_'+s,.06);
  }
  this.headOffset=new T.Vector3(0,.115,.028);
  const skin=actor.model.getObjectByName('Z_Body').skeleton;
  this.headOffset.applyMatrix3(new T.Matrix3().setFromMatrix4(skin.boneInverses[skin.bones.indexOf(this.all[0].bone)]));
  this.update();
 }
 update(){
  const z=this.actor;this.live.length=0;
  if(!z.alive)return;
  z.model.parent?.updateWorldMatrix(true,false);z.model.updateMatrixWorld(true);
  const scale=z.model.matrixWorld.getMaxScaleOnAxis();
  for(const c of this.all){
   if(z.parts.removed.has(c.key))continue;
   c.a.setFromMatrixPosition(c.bone.matrixWorld);
   if(c.end)c.b.setFromMatrixPosition(c.end.matrixWorld);
   else c.b.copy(this.headOffset).applyMatrix4(c.bone.matrixWorld);
   c.radius=c.r*scale;this.live.push(c);
  }
 }
}
