// Direct sampling keeps all tracks on one clock, including 206 weights per material.
class AnimationController {
 constructor(gl,character){
  this.c=character;this.root=gl.scene;this.slots=[];this.history=-1;this.fade=1
  const map=new Map()
  for(const [id,name] of Object.entries(character.cfg.clips)){
   const clip=gl.animations.find(a=>a.name===name)
   if(!clip)throw Error('Не найден '+name)
   for(const track of clip.tracks){
    const info=T.PropertyBinding.parseTrackName(track.name)
    const obj=T.PropertyBinding.findNode(this.root,info.nodeName)
    if(!obj)throw Error(track.name)
    const prop=info.propertyName,key=obj.uuid+'/'+prop
    if(!map.has(key)){
     const dest=obj[prop],base=dest.toArray?dest.toArray():Array.from(dest)
     const slot={obj,prop,dest,base,source:base.slice(),last:base.slice(),tmp:base.slice(),tracks:{},rot:prop==='quaternion'}
     this.slots.push(slot);map.set(key,slot)
    }
    map.get(key).tracks[id]=[track.createInterpolant(),track.createInterpolant()]
   }
  }
  this.gownPSD=createGownController(gl.scene)
  this.hair=this.root.getObjectByName("Wavy_Shag")?createHairDynamics(T,this.root,LBHairConfig):null
  this.meshes=[]
  const gown=this.root.getObjectByName("Hospital_Gown")
  this.root.traverse(mesh=>{
   if(!mesh.isMesh)return
   mesh.frustumCulled=false;mesh.castShadow=true
   if(!gown || !gown.children.includes(mesh) || !mesh.morphTargetInfluences?.length)return
   const data={}
   for(const k of ['position','normal']){
    const targets=mesh.geometry.morphAttributes[k]
    if(targets?.length){
     const attr=mesh.geometry.attributes[k]
     data[k]={attr,base:attr.array.slice(),targets}
     delete mesh.geometry.morphAttributes[k]
    }
   }
   for(const mat of [].concat(mesh.material)){mat.morphTargets=false;mat.morphNormals=false;mat.needsUpdate=true}
   this.meshes.push({mesh,data})
  })
  if(this.meshes.length!==3||this.meshes.some(x=>x.mesh.morphTargetInfluences.length!==206))throw Error('Несовместимая сорочка: ожидаются 3 поверхности по 206 морфов')
  this.head=[['mixamorigHead',1],['LB_Head_half50',.5]].map(([name,factor])=>({bone:this.root.getObjectByName(name),factor})).filter(h=>h.bone)
  for(const h of this.head)h.base=h.bone.quaternion.clone()
  this.reset()
 }
 reset(){this.hair?.reset();this.history=-1;this.fade=1;this.yaw=0;this.dirty=true;this.lastPose=null}
 mix(s,a,b,x){
  if(s.rot){T.Quaternion.slerpFlat(s.tmp,0,a,0,b,0,x);return s.tmp}
  for(let i=0;i<a.length;i++)s.tmp[i]=a[i]+x*(b[i]-a[i])
  return s.tmp
 }
 sample(dt){
  const c=this.c,p=c.pose()
  if(this.history!==c.serial){
   const reverse=this.history>=0&&((c.raising&&this.oldState==='ADS_TO_IDLE')||(c.state==='ADS_TO_IDLE'&&['IDLE_TO_ADS','RELOAD_TO_ADS'].includes(this.oldState)))
   this.fade=reverse?0:1
   if(reverse)for(const s of this.slots)for(let i=0;i<s.last.length;i++)s.source[i]=s.last[i]
   this.history=c.serial;this.oldState=c.state
  }
  this.fade=Math.min(1,this.fade+dt/c.cfg.poseBlend)
  if(c.raising||c.state==='ADS_TO_IDLE')this.fade=Math.max(this.fade,1-(c.limit()-c.t)/c.cfg.poseBlend)
  this.mixWeight=p.mix>0?p.mix:LBMotion.smooth(this.fade)
  const signature=p.id+'|'+p.time+'|'+p.mix+'|'+this.fade
  for(const h of this.head)h.bone.quaternion.copy(h.base)
  this.dirty=this.lastPose!==signature;this.lastPose=signature
  for(const s of this.slots){
   const tracks=s.tracks[p.id]
   let a=tracks?tracks[0].evaluate(p.time):s.base
   if(tracks&&p.mix>0)a=this.mix(s,a,tracks[1].evaluate(p.other),p.mix)
   if(this.fade<1)a=this.mix(s,s.source,a,LBMotion.smooth(this.fade))
   for(let i=0;i<a.length;i++)s.last[i]=a[i]
   if(s.dest.fromArray)s.dest.fromArray(a)
   else for(let i=0;i<a.length;i++)s.dest[i]=a[i]
  }
  this.gownPSD.update(dt,true)
  for(const h of this.head)h.base.copy(h.bone.quaternion)
 }
 cloth(){
  if(!this.dirty)return
  for(const m of this.meshes)for(const d of Object.values(m.data)){
   const dst=d.attr.array;dst.set(d.base)
   for(let i=0;i<d.targets.length;i++){
    const w=m.mesh.morphTargetInfluences[i]
    if(!w)continue
    const src=d.targets[i].array
    for(let j=0;j<dst.length;j++)dst[j]+=w*src[j]
   }
   d.attr.needsUpdate=true
  }
 }
 headLayer(dt,delta,blend){
  const target=T.MathUtils.clamp(delta*.75,-T.MathUtils.degToRad(30),T.MathUtils.degToRad(25))*(1-blend)*(this.c.reload.active?.35:1)
  this.yaw+=(target-this.yaw)*(1-Math.exp(-dt*5.5))
  this.root.updateMatrixWorld(true)
  for(const h of this.head){
   const axis=new T.Vector3(0,1,0).applyQuaternion(h.bone.parent.getWorldQuaternion(new T.Quaternion()).invert())
   h.bone.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,this.yaw*h.factor))
   h.bone.updateMatrixWorld(true)
  }
  this.root.updateMatrixWorld(true)
  if(this.hair)this.hair.update(dt)
 }
}
