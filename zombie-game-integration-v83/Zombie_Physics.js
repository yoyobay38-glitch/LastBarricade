// Jolt Physics / Three.js. Authored bind pose Y up, forward +Z, metres.
import initJolt from 'jolt-physics';
import * as T from 'three';
let singleton;
const V=T.Vector3,Q=T.Quaternion;
const X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1);
const rad=Math.PI/180;
const read=v=>new V(v.GetX(),v.GetY(),v.GetZ());
const readQ=q=>new Q(q.GetX(),q.GetY(),q.GetZ(),q.GetW());
const point=b=>b.getWorldPosition(new V());
const orient=b=>b.getWorldQuaternion(new Q());
const project=(v,n)=>v.clone().addScaledVector(n,-v.dot(n)).normalize();
function perpendicular(v){return project(Math.abs(v.x)<.85?X:Y,v);}
function set(dest,v){dest.Set(v.x,v.y,v.z);}
function poseDelta(b,skin){
 const i=skin.bones.indexOf(b);
 return orient(b).multiply(new Q().setFromRotationMatrix(skin.boneInverses[i])).normalize();
}
export async function createPhysics(){
 const J=await (singleton??=initJolt());
 return new Physics(J);
}
class Physics {
 constructor(J){
  this.J=J;this.dynamic=[];this.statics=[];this.actors=[];this.pieces=[];this.joints=[];
  this.time=0;this.nextGroup=1;this.enabled=true;
  const settings=new J.JoltSettings();
  settings.mMaxWorkerThreads=0;
  const pairs=new J.ObjectLayerPairFilterTable(2);
  pairs.EnableCollision(0,1);pairs.EnableCollision(1,1);
  const broad=new J.BroadPhaseLayerInterfaceTable(2,2);
  for(let i=0;i<2;i++){
   const l=new J.BroadPhaseLayer(i);broad.MapObjectToBroadPhaseLayer(i,l);J.destroy(l);
  }
  settings.mObjectLayerPairFilter=pairs;settings.mBroadPhaseLayerInterface=broad;
  settings.mObjectVsBroadPhaseLayerFilter=new J.ObjectVsBroadPhaseLayerFilterTable(broad,2,pairs,2);
  this.world=new J.JoltInterface(settings);J.destroy(settings);
  this.system=this.world.GetPhysicsSystem();this.bi=this.system.GetBodyInterface();
  this.addBox(new V(0,-.2,0),new V(120,.4,120));
 }
 make(shape,pos,rotation,mass,filter,group,index){
  const J=this.J,at=new J.RVec3(pos.x,pos.y,pos.z),q=new J.Quat(rotation.x,rotation.y,rotation.z,rotation.w);
  const cfg=new J.BodyCreationSettings(shape,at,q,mass?J.EMotionType_Dynamic:J.EMotionType_Static,mass?1:0);
  cfg.mFriction=mass?.72:.81;cfg.mRestitution=.035;
  if(mass){
   cfg.mOverrideMassProperties=J.EOverrideMassProperties_CalculateInertia;
   cfg.mMassPropertiesOverride.mMass=mass;cfg.mLinearDamping=.38;cfg.mAngularDamping=1.36;
   cfg.mAllowSleeping=true;cfg.mMaxAngularVelocity=23;
   cfg.mMotionQuality=J.EMotionQuality_LinearCast;
   if(filter){
    cfg.mCollisionGroup.SetGroupFilter(filter);cfg.mCollisionGroup.SetGroupID(group);
    cfg.mCollisionGroup.SetSubGroupID(index);
   }
  }
  const b=this.bi.CreateBody(cfg);
  this.bi.AddBody(b.GetID(),mass?J.EActivation_Activate:J.EActivation_DontActivate);
  J.destroy(cfg);J.destroy(q);J.destroy(at);
  (mass?this.dynamic:this.statics).push(b);
  return b;
 }
 addBox(center,size,quat=new Q()){
  const J=this.J,half=new J.Vec3(size.x/2,size.y/2,size.z/2);
  const shape=new J.BoxShape(half,.005);J.destroy(half);
  return this.make(shape,center,quat,0);
 }
 removeBody(b){const id=b.GetID();this.bi.RemoveBody(id);this.bi.DestroyBody(id);}
 removeBox(b){const k=this.statics.indexOf(b);if(k>0){this.removeBody(b);this.statics.splice(k,1);}}
 apply(b,fn,v){
  const t=new this.J.Vec3(v.x,v.y,v.z);b[fn](t);this.J.destroy(t);
 }
 joint(parent,part,skin){
  const J=this.J,axis=part.dir.clone(),anchor=part.start;
  let cfg;
  if(part.hinge){
   cfg=new J.HingeConstraintSettings();
   set(cfg.mPoint1,anchor);set(cfg.mPoint2,anchor);
   const v=parent.dir.clone(),n=v.clone().cross(axis);
   // Measured bend plane preserves the exact angle on hand-off, even for an oblique elbow.
   if(n.lengthSq()<.0025){
    n.copy(X).applyQuaternion(poseDelta(parent.bone,skin));
    n.copy(project(n,v));if(!n.lengthSq())n.copy(perpendicular(v));
   }
   n.normalize();
   set(cfg.mHingeAxis1,n);set(cfg.mHingeAxis2,n);
   set(cfg.mNormalAxis1,project(v,n));set(cfg.mNormalAxis2,project(axis,n));
   cfg.mLimitsMin=-3*rad;cfg.mLimitsMax=(part.name.startsWith('calf')?150:155)*rad;
  }else{
   cfg=new J.SwingTwistConstraintSettings();
   set(cfg.mPosition1,anchor);set(cfg.mPosition2,anchor);
   // Derive a neutral axis in the moving parent's frame. Transport the plane to
   // remove twist bias at hand-off. Limit extreme starting poses without snapping.
   const neutral=axis.clone().applyQuaternion(poseDelta(part.bone,skin).invert());
   if(part.name.startsWith('thigh'))neutral.applyAxisAngle(X,-.62);
   if(part.name.startsWith('upperarm'))neutral.applyAxisAngle(X,-.56);
   neutral.applyQuaternion(poseDelta(parent.bone,skin)).normalize();
   const angle=neutral.angleTo(axis),lim=part.cone*rad;
   if(angle>lim*.94){
    const toward=new Q().setFromUnitVectors(neutral,axis);
    neutral.applyQuaternion(new Q().slerp(toward,1-lim*.94/angle));
   }
   const plane=perpendicular(neutral);
   set(cfg.mTwistAxis1,neutral);set(cfg.mTwistAxis2,axis);
   set(cfg.mPlaneAxis1,plane);
   set(cfg.mPlaneAxis2,plane.applyQuaternion(new Q().setFromUnitVectors(neutral,axis)));
   cfg.mNormalHalfConeAngle=lim;cfg.mPlaneHalfConeAngle=lim;
   cfg.mTwistMinAngle=-part.twist*rad;cfg.mTwistMaxAngle=part.twist*rad;
  }
  cfg.mSpace=J.EConstraintSpace_WorldSpace;
  cfg.mMaxFrictionTorque=part.friction;
  const constraint=cfg.Create(parent.body,part.body);
  this.system.AddConstraint(constraint);this.joints.push(constraint);J.destroy(cfg);return constraint;
 }
 ragdoll(actor,impulse=new V(),velocity=new V(),zone='torso'){
  if(this.actors.some(d=>d.actor===actor))return;
  const J=this.J,model=actor.model,removed=actor.parts?.removed||new Set();
  model.updateWorldMatrix(true,true);
  const skin=model.getObjectByName('Z_Body').skeleton;
  const parts=[],group=this.nextGroup++,filter=new J.GroupFilterTable(24);filter.AddRef();
  const byName=new Map();
  function add(name,end,parent,radius,mass,cone,twist,friction,skip=0){
   const bone=model.getObjectByName(name),start=point(bone),last=typeof end==='string'?point(model.getObjectByName(end)):end;
   const dir=last.clone().sub(start),length=dir.length();dir.normalize();
   const mid=start.clone().lerp(last,.5);
   const bodyQ=new Q().setFromUnitVectors(Y,dir);
   const item={name,bone,parent:byName.get(parent),start,dir,length,mid,bodyQ,radius,mass,cone,twist,friction,hinge:cone===0,skip,
    index:parts.length,rel:bodyQ.clone().invert().multiply(orient(bone)),localStart:start.clone().sub(mid).applyQuaternion(bodyQ.clone().invert())};
   parts.push(item);byName.set(name,item);
  }
  add('pelvis','spine_01',null,.125,12,0,0,0);
  add('spine_01','spine_02','pelvis',.11,7,18,14,2.4);
  add('spine_02','spine_03','spine_01',.124,9,20,16,2.2);
  add('spine_03','neck_01','spine_02',.132,10,20,17,2.1);
  add('neck_01','head','spine_03',.056,1.3,29,25,.6);
  if(!removed.has('head')){
   const head=model.getObjectByName('head');
   add('head',point(head).add(new V(0,.154,.038).applyQuaternion(poseDelta(head,skin))),'neck_01',.096,4.8,38,38,.68);
  }
  for(const s of ['l','r']){
   if(!removed.has('arm_'+s)){
    add('upperarm_'+s,'lowerarm_'+s,'spine_03',.061,2.6,98,68,.84);
    if(!removed.has('forearm_'+s)){
     add('lowerarm_'+s,'hand_'+s,'upperarm_'+s,.049,1.65,0,0,.49);
     add('hand_'+s,'middle_03_'+s,'lowerarm_'+s,.042,.62,49,44,.16);
    }
   }
   add('thigh_'+s,'calf_'+s,'pelvis',.083,7.6,71,41,1.55);
   if(!removed.has('leg_'+s)){
    add('calf_'+s,'foot_'+s,'thigh_'+s,.064,3.8,0,0,.86);
    add('foot_'+s,'ball_'+s,'calf_'+s,.058,1.15,38,25,.46);
   }
  }
  for(const a of parts)for(const b of parts.slice(0,a.index)){
   // Ignore neighbouring links and pre-existing intersections from the sampled pose.
   if(a.parent===b||a.parent?.parent===b||b.parent?.parent===a||a.parent===b.parent||
    a.mid.distanceTo(b.mid)<a.radius+b.radius+.035)filter.DisableCollision(a.index,b.index);
  }
  for(const a of parts){
   const h=Math.max(0,a.length*.5-a.radius*.59);
   const shape=h>.012?new J.CapsuleShape(h,a.radius):new J.SphereShape(a.radius);
   a.body=this.make(shape,a.mid,a.bodyQ,a.mass,filter,group,a.index);
   const carried=actor.boneVelocity?.get(a.name)?.clone()||new V();
   this.apply(a.body,'SetLinearVelocity',carried.clampLength(0,3.6).add(velocity));
   if(a.parent)a.joint=this.joint(a.parent,a,skin);
  }
  filter.Release();
  const target=byName.get(({head:'head',leg_l:'thigh_l',leg_r:'thigh_r',arm_l:'upperarm_l',arm_r:'upperarm_r'})[zone])||byName.get('spine_03');
  this.apply(target.body,'AddImpulse',impulse.clone().multiplyScalar(.42));
  const mass=parts.reduce((s,p)=>s+p.mass,0);
  for(const p of parts)this.apply(p.body,'AddImpulse',impulse.clone().multiplyScalar(.58*p.mass/mass));
  const entry={actor,parts,sleeping:false};this.actors.push(entry);
  return entry;
 }
 fragment(group,impulse=new V(),velocity=new V()){
  const J=this.J,settings=new J.ConvexHullShapeSettings();
  const xyz=new J.Vec3(0,0,0),v=new V();
  group.updateMatrixWorld(true);
  const inv=group.matrixWorld.clone().invert();
  group.traverse(o=>{
   if(!o.isMesh)return;
   const p=o.geometry.attributes.position;
   for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
    set(xyz,v);settings.mPoints.push_back(xyz);
   }
  });
  J.destroy(xyz);settings.mMaxConvexRadius=.003;
  const result=settings.Create();
  if(!result.IsValid()){
   const reason=result.GetError?.()?.c_str?.()||'неверные точки фрагмента';
   result.Clear();J.destroy(settings);
   throw Error('Ошибка выпуклой оболочки '+group.userData.key+' — '+reason);
  }
  const mass=group.userData.key?.startsWith('forearm')?2.2:4.7;
  const b=this.make(result.Get(),point(group),orient(group),mass);
  result.Clear();J.destroy(settings);
  this.apply(b,'SetLinearVelocity',velocity);
  this.apply(b,'AddImpulse',impulse);
  this.apply(b,'SetAngularVelocity',new V(2.2,1.35,group.userData.key?.endsWith('_l')?3.5:-3.5));
  this.pieces.push({group,body:b});return b;
 }
 sync(d){
  const {actor,parts}=d;
  for(const p of parts){
   const q=readQ(p.body.GetRotation());
   const parent=p.bone.parent;
   if(!p.parent){
    const start=p.localStart.clone().applyQuaternion(q).add(read(p.body.GetPosition()));
    p.bone.position.copy(parent.worldToLocal(start));
   }
   p.bone.quaternion.copy(orient(parent).invert().multiply(q).multiply(p.rel)).normalize();
   p.bone.updateWorldMatrix(false,false);
  }
  actor.lift=actor.guard?.()||0;
  actor.model.updateMatrixWorld(true);
  d.sleeping=parts.every(p=>!p.body.IsActive());
 }
 step(dt){
  if(!this.enabled||!this.dynamic.length||!(dt>0))return;
  const fixed=1/120;this.time+=Math.min(.25,dt);
  while(this.time>=fixed-1e-10){this.world.Step(fixed,1);this.time-=fixed;}
  for(const d of this.actors)if(!d.sleeping||d.parts.some(p=>p.body.IsActive()))this.sync(d);
  for(const p of this.pieces){
   p.group.position.copy(read(p.body.GetPosition()));
   p.group.quaternion.copy(readQ(p.body.GetRotation()));
  }
 }
 get activeBodies(){return this.dynamic.reduce((n,b)=>n+Number(b.IsActive()),0);}
 releaseActor(actor){
  const entry=this.actors.find(d=>d.actor===actor);
  if(!entry)return;
  const joints=new Set(entry.parts.map(p=>p.joint).filter(Boolean));
  const bodies=new Set(entry.parts.map(p=>p.body));
  for(const j of joints)this.system.RemoveConstraint(j);
  for(const b of bodies)this.removeBody(b);
  this.joints=this.joints.filter(j=>!joints.has(j));
  this.dynamic=this.dynamic.filter(b=>!bodies.has(b));
  this.actors.splice(this.actors.indexOf(entry),1);
  actor.physicsState=null;
 }
 releaseFragment(group){
  const index=this.pieces.findIndex(p=>p.group===group);
  if(index<0)return;
  const [{body}]=this.pieces.splice(index,1);
  this.removeBody(body);this.dynamic.splice(this.dynamic.indexOf(body),1);
  group.removeFromParent();group.traverse(o=>o.geometry?.dispose());
 }
 clear(){
  for(const {actor} of this.actors)actor.physicsState=null;
  for(const joint of this.joints)this.system.RemoveConstraint(joint);
  for(const b of this.dynamic)this.removeBody(b);
  for(const {group} of this.pieces){group.removeFromParent();group.traverse(o=>o.geometry?.dispose());}
  this.dynamic=[];this.pieces=[];this.joints=[];this.actors=[];this.time=0;
 }
 dispose(){this.clear();for(const b of this.statics)this.removeBody(b);this.J.destroy(this.world);}
}
