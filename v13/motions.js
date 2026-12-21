// Local library import. Parse only data blocks, never evaluate the imported document.
function motionBank13(gl){
 const V=(...v)=>new T.Vector3(...v),Q=()=>new T.Quaternion(),pos=o=>o.getWorldPosition(V()),rot=o=>o.getWorldQuaternion(Q())
 const root=gl.scene, bone=n=>root.getObjectByName('mixamorig'+n)
 const gun=root.getObjectByName('ShotgunC'),hand=bone('RightHand'),pistol=new T.Group(),parts={}
 root.add(pistol);pistol.visible=false
 const clips=new Map, native=new Map, rigs={}, controls=[],used=new Map
 const defs={};let bank,liveGun,customGun,size=1,diagnostic=6
 function install(item){if(customGun)pistol.remove(customGun.mount);customGun=item;pistol.add(item.mount);for(let o of pistol.children)o.visible=o===item.mount}
 function add(id,src,w,name,end,cat,info={}){clips.set(id,{id,src,w,name,end,cat,...info})}
 function category(name,id){
  let s=name.toLowerCase()
  if(/noammo|no_ammo/.test(s))return 'dry'
  if(/shoot_after/.test(s))return 'pump'
  if(/reload/.test(s))return /start/.test(s)?'start':/loop/.test(s)?'insert':/end/.test(s)?'end':/all/.test(s)?'empty':'reload'
  if(/holstertomove|put_out/.test(s))return 'draw'
  if(/movetoholster|put_away/.test(s))return 'away'
  if(/runshootturn|hold.*start|shoot_short.*start/.test(s))return 'up'
  if(/hold.*end|shoot_short.*end/.test(s))return 'down'
  if(/hold.*loop|shoot_short.*loop/.test(s))return 'ads'
  if(/shoot/.test(s))return 'fire'
  if(/combat_idle|dangeridle/.test(s))return 'combat'
  if(/idle/.test(s))return 'idle'
  return 'extra'
 }
 for(let clip of gl.animations){
  let name=clip.name,tracks=[]
  for(let track of clip.tracks){
   const b=T.PropertyBinding.parseTrackName(track.name),o=T.PropertyBinding.findNode(root,b.nodeName)
   if(!o)continue
   const d=o[b.propertyName]
   if(!d)continue
   if(!used.has(d))used.set(d,d.toArray?d.toArray():Array.from(d))
   tracks.push([d,track.createInterpolant()])
  }
  native.set(name,tracks)
  add(name,'LB',0,name,Math.round(clip.duration*60),/Reload/.test(name)?'reload':/Fire/.test(name)?'fire':/To_ADS/.test(name)?'up':'down')
 }
 let up='Shotgun_Idle_To_ADS'
 for(let [id,cat,f] of [['LB-idle','idle',0],['LB-ads','ads',15]])add(id,'LB',0,up,0,cat,{fixed:f,base:up})
 for(let [cat,a,b] of [['start',0,88],['insert',88,106],['end',237,276]])add('LB-'+cat,'LB',0,'Shotgun_Reload_D',b-a,cat,{base:'Shotgun_Reload_D',offset:a})
 function put(dest,x){if(dest.fromArray)dest.fromArray(x);else for(let i=0;i<x.length;i++)dest[i]=x[i]}
 function base(name,t){
  for(let [d,x] of used)put(d,x)
  for(let [dest,it] of native.get(name))put(dest,it.evaluate(t))
  root.updateWorldMatrix(true,true)
 }
 const maps=[['Hips','Hip','Hip','Spine'],['Spine','Spine_0','Spine_0','Spine1'],['Spine1','Spine_1','Spine_1','Spine2'],['Spine2','Spine_2','Spine_2','Neck'],['Neck','Neck_0','Neck_0','Head'],['Head','Head_0','Head']]
 for(let [side,a] of [['Right','R_'],['Left','L_']]){
  for(let [n,p,s,next] of [['Shoulder','Arm_Clavicle','Shoulder','Arm'],['Arm','Arm_Upper','UpperArm','ForeArm'],['ForeArm','Arm_Lower','Forearm','Hand'],['Hand','Arm_Hand','Hand','HandMiddle1'],['UpLeg','Leg_Upper','Thigh','Leg'],['Leg','Leg_Lower','Shin','Foot'],['Foot','Leg_Foot','Foot','ToeBase'],['ToeBase','Leg_Toes','Toe']])maps.push([side+n,a+p,a+s,next&&side+next])
  for(let f of ['Thumb','Index','Middle','Ring','Pinky'])for(let j=1;j<=3;j++)maps.push([side+'Hand'+f+j,a+'Hand_'+f+'F_'+j,a+f+(f==='Thumb'?'':'F')+j,side+'Hand'+f+(j+1)])
 }
 for(let [n] of maps){let o=bone(n);if(o)controls.push([o,o.position.clone(),o.quaternion.clone()])}
 const anatomy=anatomy13(root,controls,bone)
 function clear(){
  for(let [o,p,q] of controls){o.position.copy(p);o.quaternion.copy(q)}
  for(let [d,x] of used)put(d,x)
  gun.visible=true;pistol.visible=false;liveGun=null
 }
 function decode64(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
 function extract(html,start,end){
  let i=html.indexOf(start);if(i<0)throw Error('Нет блока '+start)
  i+=start.length;let j=html.indexOf(end,i);if(j<0)throw Error('Неполный блок '+start)
  return html.slice(i,j)
 }
 function read(text){
  const page=k=>new TextDecoder().decode(decode64(extract(text,'id="data-'+k+'">','</script>')))
  let p=page('p'),s=page('s')
  let db=JSON.parse(extract(p,'const db=',',geo=')),geo=JSON.parse(extract(p,',geo=',',packed=')),packed=JSON.parse(extract(p,',packed=',';')),shot=JSON.parse(extract(s,'const D=',';').trim())
  if(!db['219-0160']||!shot.body?.bones||!geo.bones.length)throw Error('Неподходящий формат')
  bank={db,packed,shot};cache.clear()
  rigs[1]=rig(geo.bones.map(([name,parent])=>({name,parent})))
  rigs[0]=rig(shot.body.bones)
  if(!customGun){pistol.clear();parts.R_Wep=pistol
  for(const [n,parent] of geo.bones)if(n.startsWith('wp_')){parts[n]=new T.Group();parts[parent].add(parts[n])}
  for(const [n,o] of Object.entries(parts)){
   if(!Object.hasOwn(geo.geometry,n))continue
   const [points,tris]=geo.geometry[n],buf=new T.BufferGeometry()
   buf.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));buf.setIndex(tris.flatMap(t=>t.slice(0,3)));buf.computeVertexNormals()
   const colors=new Float32Array(points.length*3)
   for(let [a,b,c,i] of tris)for(let j of [a,b,c])colors.set(geo.colors[i],j*3)
   buf.setAttribute('color',new T.BufferAttribute(colors,3))
   o.add(new T.Mesh(buf,new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.14})))
  }
  }
  for(let [id,r] of clips)if(r.src!=='LB')clips.delete(id)
  for(let [id,r] of Object.entries(db)){
   let cat=r.kind==='weapon'?'parts':r.kind==='experiment'?'extra':category(r.name,id)
   add(id,'RE9',1,r.name,r.end,cat,{aliases:r.ids,kind:r.kind})
  }
  for(let [n,c] of Object.entries(shot.body.clips)){
   let id=n.match(/_(\d{4})_/)[1]
   add(id,'RE4',0,n,c.end,category(n,id),{data:c})
   if(id==='0158')add('0158-idle','RE4',0,n,0,'idle',{data:c,fixed:c.end})
  }
  add('re4-load','RE4',0,'0805 + 0810 + 0815',360,'reload')
  for(let w of [0,1])calibrate(w)
  catalogue()
  clear()
 }
 function rig(bones){
  let obj={},all=[]
  for(let b of bones){let o=new T.Object3D();obj[b.name]=o;all.push(o);if(b.parent)obj[b.parent].add(o)}
  return {bones,obj,all}
 }
 const cache=new Map()
 function curve(c,f,q=false){
  if(!c)return null
  const [ts,vs]=c;let lo=0,hi=ts.length
  while(lo+1<hi){let mid=(lo+hi)>>1;if(ts[mid]<=f)lo=mid;else hi=mid}
  let x=(q?Q():V()).fromArray(vs[lo]);if(q)x.normalize()
  if(hi>=ts.length)return x
  let a=Math.max(0,(f-ts[lo])/(ts[hi]-ts[lo]))
  return q?x.slerp(Q().fromArray(vs[hi]).normalize(),a):x.lerp(V().fromArray(vs[hi]),a)
 }
 function sampleLayer(layer,i,t,p,q){
  let {values:v,idx,count}=layer,j=(t===0||idx[i]<0?i:idx.length+(t-1)*count+idx[i])*7
  p.fromArray(v,j);q.set(v[j+4],v[j+5],v[j+6],v[j+3])
 }
 function source(r,f){
  const {all,obj,bones}=rigs[r.w]
  if(r.w){
   if(!cache.has(r.id)){
    let [subset,b64]=bank.packed[r.id],bytes=fflate.unzlibSync(decode64(b64))
    if(cache.size>=14)cache.delete(cache.keys().next().value)
    cache.set(r.id,{values:new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4),idx:all.map((o,i)=>subset.indexOf(i)),count:subset.length})
   }
   let {values:v,idx,count}=cache.get(r.id)
   function sample(i,t,o,q){let j=(t===0||idx[i]<0?i:all.length+(t-1)*count+idx[i])*7;o.fromArray(v,j);q.set(v[j+4],v[j+5],v[j+6],v[j+3])}
   let a=Math.floor(f),b=Math.min(a+1,r.end),x=V(),y=Q()
   all.forEach((o,i)=>{sample(i,a,o.position,o.quaternion);if(b>a&&f>a){sample(i,b,x,y);o.position.lerp(x,f-a);o.quaternion.slerp(y,f-a)}})
  }else{
   const delta=['0500','0510','0520'].includes(r.id)
   for(let b of bones){
    let o=obj[b.name],h=(delta?clips.get('0160'):r).data.tracks[b.name]||{},t=delta?0:f
    o.position.copy(curve(h.T,t)||V().fromArray(b.t));o.quaternion.copy(curve(h.R,t,true)||Q().fromArray(b.q).normalize())
    if(delta){let a=r.data.tracks[b.name]||{},abs=b.name==='R_Wep'&&r.id==='0510'
     if(a.T)o.position[abs?'copy':'add'](curve(a.T,f));if(a.R)o.quaternion[abs?'copy':'multiply'](curve(a.R,f,true))}
   }
  }
  // Some precomposed additive clips contain the animated base twice.
  // Infer this per channel from the entire motion, never from a single pose.
  if(r.kind==='experiment'){
   const b=clips.get(bank.db[r.id].base)
   if(b&&b.kind==='absolute'&&b.end===r.end){
    const layer=cache.get(r.id)
    if(!layer.reference){
     let start=all.map((o,i)=>{let p=V(),q=Q();sampleLayer(layer,i,0,p,q);return {p,q:q.normalize(),err:0,span:0,dist:0,shift:0}})
     source(b,0)
     const ref=cache.get(b.id),p=V(),q=Q(),u=V(),z=Q(),tmp=Q()
     for(let k=0;k<=r.end;k+=4)for(let i=0;i<all.length;i++){
      const a=start[i];sampleLayer(layer,i,k,p,q);sampleLayer(ref,i,k,u,z)
      q.normalize();z.normalize()
      a.err+=q.angleTo(tmp.copy(a.q).invert().premultiply(z).multiply(z))
      a.span+=q.angleTo(z);a.shift+=u.distanceTo(p)
      a.dist+=Math.hypot(p.x+a.p.x-2*u.x,p.y+a.p.y-2*u.y,p.z+a.p.z-2*u.z)
     }
     layer.reference=start.map(a=>({...a,turn:a.span>.01&&a.err<.45*a.span,move:a.shift>.001&&a.dist<.45*a.shift}))
    }
    if(!cache.has(b.id))source(b,0)
    const ref=cache.get(b.id),p=V(),q=Q(),a=V(),z=Q(),k=Math.floor(f),t=f-k
    all.forEach((o,i)=>{
     const x=layer.reference[i]
     sampleLayer(layer,i,k,o.position,o.quaternion);sampleLayer(ref,i,k,p,q)
     if(t>0&&k<r.end){
      sampleLayer(layer,i,k+1,a,z);o.position.lerp(a,t);o.quaternion.slerp(z,t)
      sampleLayer(ref,i,k+1,a,z);p.lerp(a,t);q.slerp(z,t)
     }
     if(x.turn)o.quaternion.premultiply(z.copy(q).normalize().invert()).premultiply(x.q).normalize()
     if(x.move)o.position.sub(p).add(x.p)
     // The source library labels these layers experimental. Keep an ambiguous
     // residual close to its paired action, without changing the time domain.
     const err=q.angleTo(o.quaternion)
     if(err>.001){
      const limit=/Hand_/.test(o.name)?.24:.115
      o.quaternion.slerp(q,1-Math.tanh(err/limit)*limit/err)
     }
     const distance=o.position.distanceTo(p)
     if(distance>.001)o.position.lerp(p,1-Math.tanh(distance/.018)*.018/distance)
    })
   }
  }
  all[0].updateMatrixWorld(true)
  return obj
 }
 function align(o,a,b){return Q().setFromUnitVectors(a.normalize(),b.normalize()).multiply(o)}
 function calibrate(w){
  clear();base(up,.25)
  let src=source(clips.get(w?'219-0160':'0160'),0),list=[],by=new Map(maps.map(row=>[row[0],src[row[w?1:2]]]))
  let inv=rot(root).invert()
  for(let [n,,,next] of maps){
   let o=bone(n),s=by.get(n)
   if(!o||!s)continue
   let q=inv.clone().multiply(rot(o))
   if(next&&bone(next)&&by.get(next)&&!['Hips','Spine','Spine1','Spine2','Neck','RightFoot','LeftFoot'].includes(n))q=align(q,pos(bone(next)).sub(pos(o)).applyQuaternion(inv),pos(by.get(next)).sub(pos(s)))
   list.push([o,s,rot(s).invert().multiply(q)])
  }
  let gunQ=inv.clone().multiply(rot(gun))
  let aim=V(.19,.025,1).normalize()
  let dir=V(0,0,1),mount=w?Q():align(gunQ,dir.clone().applyQuaternion(gunQ),aim)
  let hip=root.worldToLocal(pos(bone('Hips')))
  defs[w]={list,hip,hip0:pos(src.Hip),mount:rot(src.R_Wep).invert().multiply(mount)}
 }
 function place(o,p,q){
  o.position.copy(o.parent.worldToLocal(p));o.quaternion.copy(rot(o.parent).invert().multiply(q));o.updateMatrixWorld(true)
 }
 // V13.1 — corrected takes share the source sampler and the native rig.
 const smooth=T.MathUtils.smoothstep,axis=(x,y,z,a)=>Q().setFromAxisAngle(V(x,y,z),a)
 const links=controls.map(a=>a[0]),sides=['Left','Right']
 function catalogue(){
  function take(id,cat,name,variant='',end){
   let orig=clips.get(id)
   if(!orig)return
   let key='main-'+id+(variant?'-'+variant:'')
   add(key,orig.src,id==='LB-idle'?0:orig.w,name,end??orig.end,cat,{take:id,variant,main:true})
  }
  take('LB-idle','idle','Дробовик · штатный Idle LB')
  take('0140','up','LB → ADS RE4');take('0160','ads','Дробовик · ADS RE4')
  take('0500','fire','Выстрел RE4 + возврат 0510','',clips.get('0500').end+clips.get('0510').end)
  if(clips.get('0520')?.cat==='dry')take('0520','dry','Shotgun_DryFire · без патронов')
  take('0158','down','ADS RE4 → LB')
  take('004-0000','idle','Основной · оружие опущено')
  take('346-0000','idle','Альтернативный · у бедра')
  for(let n of ['004','346']){
   take('219-0140','up',n+' → ADS',n)
   take('219-0161','down','ADS → '+n,n)
  }
  take('219-0160','ads','Классический ADS')
  take('219-1100','fire','Выстрел и возврат')
  take('219-1120','dry','Холостой выстрел')
  take('219-1201','empty','Полная перезарядка')
 }
 function aimJoint(o,child,to,w=1){
  let q=Q().setFromUnitVectors(pos(child).sub(pos(o)).normalize(),to.normalize()).multiply(rot(o))
  orientJoint(o,q,w)
 }
 function orientJoint(o,q,w=1){
  o.quaternion.slerp(rot(o.parent).invert().multiply(q),w).normalize()
  o.updateWorldMatrix(false,true)
 }
 function reach(side,target,weight=1){
  const a=bone(side+'Arm'),b=bone(side+'ForeArm'),h=bone(side+'Hand')
  let p=pos(a),e=pos(b),d=target.clone().sub(p),l=p.distanceTo(e),m=e.distanceTo(pos(h))
  let k=T.MathUtils.clamp(d.length(),Math.abs(l-m)+.0002,l+m-.0001),t=(k*k+l*l-m*m)/(2*k)
  d.normalize()
  let pole=e.sub(p);pole.addScaledVector(d,-pole.dot(d)).normalize()
  aimJoint(a,b,pole.multiplyScalar(Math.sqrt(Math.max(0,l*l-t*t))).addScaledVector(d,t),weight)
  aimJoint(b,h,target.clone().sub(pos(b)),weight)
 }
 function snapshot(extra){
  return links.concat(extra).map(o=>[o,o.position.clone(),o.quaternion.clone(),o.scale.clone()])
 }
 function blend(s,w){
  for(let [o,p,q,z] of s){
   if(w>=1){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(z)}
   else{o.position.lerp(p,w);o.quaternion.slerp(q,w);o.scale.lerp(z,w)}
  }
  root.updateMatrixWorld(true)
 }
 function offset(o,anchor){
  let inv=rot(anchor).invert()
  return {p:pos(o).sub(pos(anchor)).applyQuaternion(inv),q:inv.multiply(rot(o))}
 }
 function stick(o,anchor,x){
  place(o,x.p.clone().applyQuaternion(rot(anchor)).add(pos(anchor)),rot(anchor).multiply(x.q))
  o.updateMatrixWorld(true)
 }
 function swingRoll(){
  // Keep wrist and elbow locations. Transfer pronation to the shaft first,
  // then compute helper rotations in the same angular interval.
  for(let side of sides){
   let h=bone(side+'Hand'),a=h.parent,wq=rot(h)
   let d=h.quaternion.clone().multiply(anatomy.rest.get(h).clone().invert())
   let t=Q().set(0,d.y,0,d.w).normalize()
   a.quaternion.multiply(t);a.updateWorldMatrix(false,true)
   orientJoint(h,wq)
  }
  anatomy.helpersUpdate()
  for(let side of sides){
   const a=bone(side+'ForeArm'),d=a.quaternion.clone().multiply(anatomy.rest.get(a).clone().invert())
   let t=Q().set(0,d.y,0,d.w).normalize(),s=d.clone().multiply(t.clone().invert())
   const helper=(suffix,q)=>{let o=root.getObjectByName('LB_'+side+suffix);if(o)o.quaternion.copy(q).multiply(anatomy.rest.get(o))}
   helper('ForeArm_half50',Q().slerp(s,.5))
   helper('ForeArm_roll0',s)
   helper('ForeArm_roll50',s.clone().multiply(Q().slerp(t,.59)))
   for(let k of [25,50,75,100])helper('Hand_twist'+k,Q().slerp(t.clone().invert(),1-k/100))
  }
  root.updateMatrixWorld(true)
 }
 function digits(side,curl,thumb=.2){
  let sign=side==='Right'?1:-1
  for(let [i,name] of ['Index','Middle','Ring','Pinky'].entries()){
   for(let j=1;j<=3;j++){
    let o=bone(side+'Hand'+name+j),a=Array.isArray(curl)?curl[i]:curl
    o.quaternion.copy(anatomy.rest.get(o)).premultiply(axis(1,0,0,sign*a*[.58,1,.57][j-1]))
    if(j===1)o.quaternion.premultiply(axis(0,0,1,sign*(i-1.5)*.028))
   }
  }
  for(let i=1;i<=3;i++){let o=bone(side+'HandThumb'+i);o.quaternion.copy(anatomy.rest.get(o)).premultiply(axis(1,0,0,sign*thumb))}
 }
 function calmSpine(amount){
  for(let n of ['Spine','Spine1','Spine2']){
   let o=bone(n),q=o.quaternion.clone(),d=q.multiply(anatomy.rest.get(o).clone().invert())
   // Preserve torso yaw. Reduce compensating lumbar extension and side bend.
   let twist=Q().set(0,d.y,0,d.w).normalize()
   o.quaternion.slerp(twist.multiply(anatomy.rest.get(o)),amount)
  }
  root.updateMatrixWorld(true)
 }
 function lowIdle(alt,f){
  let lower
  if(alt){run(clips.get('346-0000'),0);lower=snapshot([]).filter(([o])=>/Hips|Leg|Toe|Foot|Spine|Head|Neck/.test(o.name))}
  run(clips.get('004-0000'),alt?0:f)
  if(alt){let rel=offset(pistol,hand);blend(lower,.34);stick(pistol,hand,rel)}
  let world=rot(root),p=offset(pistol,hand),lw=bone('LeftHand')
  let shoulder=bone('RightArm'),lh=bone('LeftArm')
  for(let [side,h,arm] of [['Right',hand,shoulder],['Left',lw,lh]]){
   let sign=side==='Right'?-1:1
   let goal=V(sign*(alt?.146:.151),alt?-.437:-.453,alt?.149:.098).applyQuaternion(world).add(pos(arm))
   let anchor=pos(h).lerp(goal,alt?1:.81)
   if(side==='Left'){
    let q=rot(h)
    reach(side,anchor)
    orientJoint(h,q)
    digits(side,[.32,.43,.52,.57])
   }else{
    let rq=rot(pistol),aim=world.clone().multiply(axis(1,0,0,alt?1.09:1.32)).multiply(axis(0,0,1,-.28))
    let local=offset(hand,pistol).q
    reach(side,anchor)
    orientJoint(h,rq.slerp(aim,alt?1:.68).multiply(local))
   }
  }
  swingRoll();stick(pistol,hand,p)
 }
 function magazine(f){
  if(!customGun)return
  let {mag,slide,mount}=customGun,s=smooth
  const hold=s(f,5,24)*(1-s(f,144,161)),rack=s(f,148,166)*(1-s(f,181,201)),ret=s(f,184,207)
  let pull=s(f,31,54)*(1-s(f,106,143)),free=s(f,44,67)*(1-s(f,88,110))
  const h=bone('LeftHand'),world=rot(pistol),ref=rot(h)
  let local=(x,y,z)=>mount.localToWorld(V(x,y,z)),handAt=local(.053/size,-.107-.006*(1-pull)-.113*pull,-.093/size-.026*pull)
  const weight=hold*(1-free)
  if(weight>0)reach('Left',handAt,weight)
  let dest=world.clone().multiply(leftPalm)
  if(rack>0)reach('Left',local(.065/size,.059+.034/size,-.057/size-.025*s(f,159,174)),rack)
  if(ret>0)reach('Left',local((.063+.019*(size-1)+.136*Math.sin(Math.PI*ret))/size,-.049/size,(-.056+.04*(size-1))/size),ret)
  orientJoint(h,ref.slerp(dest,Math.max(weight,rack,ret)))
  let close=hold*.84+rack*.64+ret*.58
  digits('Left',[.42+close,.54+close,.58+close,.6+close],.18+.16*hold)
  mag.position.set(0,-.009-.113*pull,.017-.026*pull)
  if(free>0){
   let carried=pos(h).add(V(-.053,.098*size,.093+.017*size).applyQuaternion(rot(h).multiply(leftPalm.clone().invert())))
   mag.position.lerp(mount.worldToLocal(carried),free)
   mag.quaternion.slerp(world.clone().invert().multiply(rot(h)).multiply(leftPalm.clone().invert()),free)
  }
  // The palm travels with the magazine away from the grip. Curl in
  // the moving hand frame, then release the fingertips to the slide.
  h.updateWorldMatrix(true,true)
  let qPalm=rot(h).multiply(leftPalm.clone().invert())
  let poses=hold+rack+ret
  let names=['Index','Middle','Ring','Pinky']
  for(let i=0;i<4;i++)for(let k=0;k<3;k++){
   const a=bone('LeftHand'+names[i]+(k+1)),b=bone('LeftHand'+names[i]+(k+2))
   let v=[V(-.84,-.05,.40),V(-1,0,-.33),V(-.35,.08,-.90)][k]
   if(k===0)v.z-=.23*hold
   if(k===0&&i>1)v.y+=.23*rack
   aimJoint(a,b,v.applyQuaternion(qPalm),Math.min(1,poses))
  }
  for(let i=1;i<=3;i++){
   let a=bone('LeftHandThumb'+i),b=bone('LeftHandThumb'+(i+1))
   const dir=[V(.34,.85,.42),V(-.36,.58,.77),V(-.26,.21,1)][i-1]
   aimJoint(a,b,dir.applyQuaternion(qPalm),Math.min(1,poses))
  }
  slide.position.z-=.031*s(f,159,174)*(1-s(f,179,187))
 }
 let leftPalm,rightPalm
 function handgun(r,f){
  let id=r.take
  if(id==='004-0000'||id==='346-0000'){lowIdle(id==='346-0000',f);return}
  let up=r.cat==='up',down=r.cat==='down',load=r.cat==='empty'
  let alt=r.variant==='346'
  let idleWeight=up?1-smooth(f,0,r.end*.78):down?smooth(f,6,Math.min(r.end,54)):0
  if(id==='219-0160'||r.cat==='fire'||r.cat==='dry'||!leftPalm){
   run(clips.get('219-0160'),0)
   rightPalm=offset(hand,pistol).q
   leftPalm=offset(bone('LeftHand'),pistol).q
  }
  let adsWeight=(up?smooth(f,r.end-6,r.end):down?1-smooth(f,0,6):load?1-smooth(Math.min(f,r.end-f),0,26):r.cat==='fire'||r.cat==='dry'?1-smooth(Math.min(f,r.end-f),0,r.cat==='fire'?3.5:2):0)
  if(id==='219-0160')adsWeight=0
  let extra=[pistol]
  if(customGun)extra.push(customGun.slide,customGun.mag,customGun.trigger||customGun.mount)
  let target
  if(idleWeight>0){lowIdle(alt,0);target=snapshot(extra)}
  else if(adsWeight>0){handgun({take:'219-0160',cat:'ads'},0);target=snapshot(extra)}
  if(target&&Math.max(adsWeight,idleWeight)>=1)return
  run(clips.get(id),f)
  let rel=offset(pistol,hand)
  const upper=['RightShoulder','LeftShoulder','Neck'].map(n=>[bone(n),rot(bone(n))])
  calmSpine(.48)
  for(let [o,q] of upper)orientJoint(o,q)
  stick(pistol,hand,rel)
  if(load)magazine(f)
  swingRoll();stick(pistol,hand,rel)
  if(target){
   blend(target,Math.max(adsWeight,idleWeight));stick(pistol,hand,rel)
   if(idleWeight>0&&customGun){
    let a=bone('RightHandIndex1'),b=bone('RightHandIndex2')
    const shift=Math.sin(Math.PI*Math.pow(idleWeight,.65))
    const direction=pos(b).sub(pos(a)).normalize().addScaledVector(V(-.55,.01,0).applyQuaternion(rot(pistol)),shift)
    aimJoint(a,b,direction)
    let o=root.getObjectByName('LB_RightHandIndex1_half50')
    if(o)o.quaternion.identity().slerp(a.quaternion.clone().multiply(anatomy.rest.get(a).clone().invert()),.5).multiply(anatomy.rest.get(o))
   }
  }
  // Route the supporting palm around the receiver in the final blended weapon frame.
  if(load&&customGun){
   const rise=(a,b,c,d)=>smooth(f,a,b)*(1-smooth(f,c,d))
   const release=rise(2,11,17,25),lift=rise(143,149,156,164),leave=rise(180,188,193,201)
   const tuck=rise(14,21,23,29),open=rise(0,6,9,16),high=rise(154,161,162,169)+rise(177,183,185,190),finish=rise(271,278,295,301)+rise(195,201,204,212)
   if(release+lift+leave+tuck+open+high+finish>0){
    const palm=bone('LeftHand'),q=rot(palm),mount=customGun.mount
    const point=mount.worldToLocal(pos(palm))
    point.x+=(.071*release+.123*lift+.085*leave)/size
    point.y+=(.025*high-.052*tuck)/size
    point.z+=(.054*open+.05*finish)/size
    reach('Left',mount.localToWorld(point));orientJoint(palm,q)
    swingRoll()
   }
   if(adsWeight>0&&adsWeight<1){
    const a=bone('RightHandIndex1'),b=bone('RightHandIndex2')
    const shift=Math.sin(Math.PI*Math.sqrt(1-adsWeight))
    aimJoint(a,b,pos(b).sub(pos(a)).normalize().addScaledVector(V(-.86,-.02,0).applyQuaternion(rot(pistol)),shift))
    const c=bone('RightHandIndex3')
    const clear=Math.min(f,r.end-f)
    const flex=smooth(clear,0,2.45)*(1-smooth(clear,4.6,10))
    const path=V(.98,.04,.16+.94*(size-.9)).applyQuaternion(rot(pistol))
    aimJoint(b,c,path,flex)
    const mid=root.getObjectByName('LB_RightHandIndex2_half50')
    if(mid)mid.quaternion.identity().slerp(b.quaternion.clone().multiply(anatomy.rest.get(b).clone().invert()),.5).multiply(anatomy.rest.get(mid))
    const o=root.getObjectByName('LB_RightHandIndex1_half50')
    if(o)o.quaternion.identity().slerp(a.quaternion.clone().multiply(anatomy.rest.get(a).clone().invert()),.5).multiply(anatomy.rest.get(o))
   }
  }
 }
 function shotgun(r,f){
  let up=r.cat==='up',down=r.cat==='down',fire=r.cat==='fire'
  if(r.cat==='idle'||up&&f===0||down&&f>=r.end){run(clips.get('LB-idle'),0);return}
  let progress=up?smooth(f,0,r.end):down?1-smooth(f,0,r.end):1
  let take=fire&&f>clips.get('0500').end?'0510':r.take
  let t=take==='0510'?f-clips.get('0500').end:f
  let src=clips.get(take)
  run(src,t)
  let sourcePose=snapshot([gun]),m=offset(gun,bone('RightArm')),q=rot(gun)
  run(clips.get('0160'),0)
  let adsPose=snapshot([gun]),a=offset(gun,bone('RightArm')),qa=rot(gun)
  const fade=up?smooth(f,r.end-5,r.end):down?1-smooth(f,0,7):fire?1-smooth(Math.min(f,r.end-f),0,3):0
  blend(sourcePose,1);if(fade)blend(adsPose,fade)
  calmSpine(.35)
  let body=snapshot([gun]),torso=rot(bone('Spine2'))
  clear();run(clips.get('LB-idle'),0);let idle=snapshot([gun])
  clear();base('Shotgun_Idle_To_ADS',progress*.25)
  let anchor=bone('RightArm'),nativePose=snapshot([gun]),nativeChest=rot(bone('Spine2'))
  let rGrip=offset(hand,gun),lGrip=offset(bone('LeftHand'),gun)
  let delta=q.multiply(qa.invert()),relQ=rot(gun)
  let drive=(1-fade)*(fire?.78:.36)*progress
  let motion=m.p.sub(a.p).applyQuaternion(rot(anchor)).multiplyScalar(drive)
  if(motion.length()>.034)motion.setLength(.034)
  let rest=pos(gun).sub(pos(anchor))
  blend(body,1);blend(idle,1-progress)
  const arms=n=>/Arm|Shoulder|Hand/.test(n)
  blend(nativePose.filter(([o])=>arms(o.name)),1)
  let qHead=rot(bone('Head'))
  let chestGoal=nativeChest.slerp(torso,.22*progress)
  let mid=bone('Spine1')
  orientJoint(mid,rot(mid).slerp(chestGoal,.17*progress))
  orientJoint(bone('Spine2'),chestGoal)
  orientJoint(bone('Head'),qHead,.6*progress)
  let adjusted=relQ.clone().premultiply(Q().slerp(delta,drive))
  place(gun,pos(anchor).add(rest).add(motion),adjusted);gun.updateMatrixWorld(true)
  for(let [side,g] of [['Right',rGrip],['Left',lGrip]]){
   let target=g.p.clone().applyQuaternion(adjusted).add(pos(gun))
   reach(side,target)
   orientJoint(bone(side+'Hand'),adjusted.clone().multiply(g.q))
  }
  if(progress>0){let limbs=snapshot([]).filter(([o])=>o.name.startsWith('LB_')&&arms(o.name));anatomy.helpersUpdate();blend(limbs,1-progress)}
  gun.visible=true;pistol.visible=false;liveGun=gun;root.updateMatrixWorld(true)
 }
 // V13.2. Solve after the source layers have been mixed, in the final weapon frame.
 function palmIK(side,target,orientation,weight,clearance=0){
  const upper=bone(side+'Arm'),elbow=bone(side+'ForeArm'),wrist=bone(side+'Hand')
  const s=pos(upper),dir=target.clone().sub(s),u=s.distanceTo(pos(elbow)),l=pos(elbow).distanceTo(pos(wrist))
  const len=T.MathUtils.clamp(dir.length(),Math.abs(u-l)+.001,u+l-.0015)
  dir.normalize()
  const x=(u*u-l*l+len*len)/(2*len)
  let pole=pos(elbow).sub(s).normalize()
  pole.lerp(V(side==='Right'?-.52:.52,-1,-.2).applyQuaternion(rot(root)),weight)
  if(clearance){
   const lateral=pos(bone('LeftArm')).sub(pos(bone('RightArm'))).normalize()
   pole.addScaledVector(lateral,clearance*(side==='Left'?1:-1.29))
  }
  pole.addScaledVector(dir,-pole.dot(dir)).normalize()
  aimJoint(upper,elbow,dir.clone().multiplyScalar(x).addScaledVector(pole,Math.sqrt(Math.max(0,u*u-x*x))))
  aimJoint(elbow,wrist,s.addScaledVector(dir,len).sub(pos(elbow)))
  orientJoint(wrist,orientation)
 }
 function fingers132(side,dirs,amount){
  if(amount<=0)return
  const frame=rot(pistol)
  for(const [name,chain] of Object.entries(dirs))for(let i=0;i<3;i++){
   const k=side+'Hand'+name,a=bone(k+(i+1)),b=bone(k+(i+2))
   // Construct a shortest swing from the target bind axis. Don't inherit
   // the roll of the old edge-on thumb when its direction changes.
   const rest=anatomy.rest.get(a)
   const d=V(...chain[i]).applyQuaternion(frame).applyQuaternion(rot(a.parent).invert()).normalize()
   const from=b.position.clone().normalize().applyQuaternion(rest)
   const q=Q().setFromUnitVectors(from,d).multiply(rest)
   a.quaternion.slerp(q,amount);a.updateWorldMatrix(false,true)
  }
 }
 // Measure the approved aim once in character space. Torso yaw must not
 // steer the reload. Re-sample if the installed weapon or scale changes.
 let sight132
 function sightLine132(){
  if(sight132?.library===bank&&sight132.gun===customGun&&sight132.scale===size&&sight132.stage===diagnostic)return
  const ads=clips.get('main-219-0160')
  handgun(ads,0);contact132(ads,0)
  sight132={library:bank,gun:customGun,scale:size,stage:diagnostic,point:pistol.position.clone()}
  clear()
 }
 function workSpace132(f,world,q,at,rh,lh,rq,lq,s){
  const k=smooth(f,0,24)
  const shoulders=()=>pos(bone('LeftArm')).sub(pos(bone('RightArm'))).applyQuaternion(world.clone().invert())
  const line=shoulders(),yaw=Math.atan2(line.z,line.x)
  const turn=Math.max(0,yaw-.32)*.85*k
  const head=rot(bone('Head'))
  for(let n of ['Spine1','Spine2']){
   const o=bone(n),d=axis(0,1,0,turn*(n==='Spine1'?.45:.55))
   orientJoint(o,world.clone().multiply(d).multiply(world.clone().invert()).multiply(rot(o)))
  }
  orientJoint(bone('Head'),head,.54*k)
  const dir=shoulders(),basis=world.clone().multiply(axis(0,1,0,-Math.atan2(dir.z,dir.x)))
  const front=V(0,0,1).applyQuaternion(basis)
  for(const side of sides){
   const joint=bone(side+'Shoulder'),arm=bone(side+'Arm')
   const path=pos(arm).sub(pos(joint))
   aimJoint(joint,arm,path.addScaledVector(front,.051*k))
  }
  const pull=smooth(f,31,54)*(1-smooth(f,106,143))
  const free=smooth(f,44,67)*(1-smooth(f,88,110))
  const lift=smooth(f,145,165),leave=smooth(f,182,205),rack=lift*(1-leave)
  const slide=smooth(f,159,174)*(1-smooth(f,179,187))
  const origin=pos(bone('Spine2')),src=root.worldToLocal(pos(pistol))
  const pitch=.48+.095*pull-.19*rack+.21*(src.y-1.42)
  const weapon=world.clone().multiply(axis(0,1,0,-.038-.035*pull)).multiply(axis(1,0,0,-pitch)).multiply(axis(0,0,1,-.16-.32*rack))
  const sight=sight132.point
  const height=root.worldToLocal(origin.clone()).y+.137+.35*(src.y-1.44)-.004*pull
  const depth=sight.z-.108+.12*(src.z-.11)-.022*slide
  const target=V(sight.x,height,depth)
  const local=sight.clone().lerp(target,k)
  at.copy(root.localToWorld(local))
  const old=q.clone()
  q.slerp(weapon,k)
  const change=q.clone().multiply(old.invert())
  rq.premultiply(change);lq.premultiply(change);rh.applyQuaternion(change);lh.applyQuaternion(change)
  if(!customGun)return
  const sz=size
  const right=V(-.038-.016*s,-.031-.021*s,-.086-.016*s)
  rh.lerp(right.applyQuaternion(q),k)
  rq.slerp(q.clone().multiply(rightPalm),k)
  const grip=V(.0625+.012*s,-.053+.008*s,-.052+.017*s)
  const mag=V(.053,-(.113+.107*pull)*sz,-.093-.026*pull*sz)
  const top=V(.106,.059*sz+.047,.030*sz-.031*sz*slide)
  const detach=smooth(f,1,25)
  const loc=grip.clone().lerp(mag,detach).lerp(top,lift).lerp(grip,leave)
  // Route the hand past the outside of the frame on the way to and from the slide.
  loc.x+=.083*Math.sin(Math.PI*detach)+.127*Math.sin(Math.PI*lift)+.106*Math.sin(Math.PI*leave)
  loc.z+=.040*Math.sin(Math.PI*detach)
  loc.y-=.03*Math.sin(Math.PI*detach)
  loc.y+=.087*Math.sin(Math.PI*lift)+.095*Math.sin(Math.PI*leave)+.009*rack
  loc.x+=.006*smooth(f,139,144)*(1-smooth(f,144,150))
  loc.y-=.084*smooth(f,142,149)*(1-smooth(f,150,156))
  loc.y+=.074*(smooth(f,154,161)*(1-smooth(f,162,165))+smooth(f,181,185)*(1-smooth(f,186,192)))
  loc.z+=.012*smooth(f,0,3)*(1-smooth(f,3,9))
  loc.applyQuaternion(q)
  const belt=V(.21,-.202,.19).applyQuaternion(basis).add(origin).sub(at)
  loc.lerp(belt,free)
  lh.copy(loc)
  const pose=q.clone().multiply(axis(0,1,0,-1.05*rack)).multiply(axis(0,0,1,rack*1.56)).multiply(leftPalm)
  pose.slerp(basis.clone().multiply(axis(1,0,0,.66)).multiply(leftPalm),free)
  lq.copy(pose)
  const magazine=customGun.mag
  if(free>0){
   const carried=V(-.053,.104*sz,.093+.017*sz).applyQuaternion(lq.clone().multiply(leftPalm.clone().invert())).add(lh)
   magazine.position.copy(carried.applyQuaternion(q.clone().invert()).divideScalar(sz))
   magazine.quaternion.copy(q.clone().invert().multiply(lq).multiply(leftPalm.clone().invert()))
  }
 }
 function contact132(r,f){
  const up=r.cat==='up',down=r.cat==='down',loading=r.cat==='empty',idle=r.cat==='idle'
  const held=idle?0:up?smooth(f,2,r.end-4):down?1-smooth(f,6,54):1
  const support=loading?1-smooth(f,0,9):idle?0:up?smooth(f,12,r.end-3):down?1-smooth(f,4,30):1
  const load=loading?smooth(f,0,24):0
  const world=rot(root),q=rot(pistol),start=pos(pistol),at=start.clone()
  const h=bone('LeftHand'),rq=rot(hand),lq=rot(h)
  const rh=pos(hand).sub(start),lh=pos(h).sub(start)
  const s=T.MathUtils.clamp(size-1,-.20,.20)
  if(held>0){
   // Relax the clavicles before solving both elbows. The weapon's sight axis stays fixed.
   for(const side of sides){
    const c=bone(side+'Shoulder'),a=bone(side+'Arm')
    const arm=pos(a).sub(pos(c)).applyQuaternion(world.clone().invert())
    arm.y=side==='Right'?-.014:-.021
    arm.z+=.028
    aimJoint(c,a,arm.applyQuaternion(world),held*.91)
   }
   at.add(V(0,-.021,-.044).applyQuaternion(world).multiplyScalar(held*(1-load)))
   if(loading)workSpace132(f,world,q,at,rh,lh,rq,lq,s)
   if(support&&customGun&&!loading){
    const socket=V(.0625+.012*s,-.053+.008*s,-.052+.017*s).applyQuaternion(q)
    lh.lerp(socket,support)
    lq.slerp(q.clone().multiply(leftPalm),support)
   }
   for(let j=0;j<3;j++)for(const [side,off] of [['Right',rh],['Left',lh]]){
    const a=pos(bone(side+'Arm')),e=pos(bone(side+'ForeArm')),b=pos(bone(side+'Hand'))
    const v=at.clone().add(off).sub(a)
    const excess=v.length()-a.distanceTo(e)-e.distanceTo(b)+.005+(loading?load*(side==='Left'?.040:.022):0)
    if(excess>0)at.addScaledVector(v.normalize(),-excess*held)
   }
   // Give the right elbow room to pass the ribs as the arm folds and extends.
   const opening=loading ? smooth(f,0,7)*(1-smooth(f,7,19))+smooth(f,188,202) : 0
   palmIK('Right',at.clone().add(rh),rq,held*.82,load+.32*opening)
   const actual=pos(hand).sub(rh)
   palmIK('Left',actual.clone().add(lh),lq,held*.78,load*1.05)
   place(pistol,actual,q)
  }
  if(customGun){
   fingers132('Right',{Thumb:[[.94,.31,.06],[.49+.37*s,.25,.89],[-.17,.085,1]]},1)
   fingers132('Left',{
    Thumb:[[-.06,.82,.59],[-.26,.39,.9],[-.15,.05,1]],
    Index:[[-.9,-.15,.42],[-1,0,.002+.45*s],[-.9,.05,-.58]],
    Middle:[[-.88,-.04,.47],[-1,.04,-.205+.5*s],[-.83,.1,-.81]],
    Ring:[[-.89,-.03,.44],[-1,.05,-.25+s],[-.67,.08,-.78]],
    Pinky:[[-.9,.05,.38],[-1,.05,-.36+s],[-.25,.04,-1]]
   },support)
  }
  if(loading&&customGun){
   const curl=smooth(f,157,164)*(1-smooth(f,183,190))
   fingers132('Left',{
    Thumb:[[-.66,-.41,.56],[.03,-.94,.34],[.24,-.80,.43]],
    Index:[[-.34,-.94,-.09],[.04,-.99,.01],[-.06,-.43,.93]],
    Middle:[[-.51,-.82,-.04],[-.03,-.98,0],[-.12,-.40,.91]],
    Ring:[[-.81,-.61,.04],[-.26,-.98,.05],[-.16,-.48,.93]],
    Pinky:[[-.98,-.25,.04],[-.74,-.70,.04],[-.12,-.96,-.12]]
   },curl)
  }
  swingRoll()
 }
 function adjusted132(r,f,opt){
  const load=r.cat==='empty',version=opt?.legacy
  if(version){handgun(r,f);return}
  if(load)sightLine132()
  // Leave the magazine and slide keys intact. Replace only the redundant hold.
  const exit=load?smooth(f,188,224):0
  const enter=load&&opt?.fromIdle?1-smooth(f,0,29):0
  const end=opt?.exit||'ads'
  const dest=enter?opt.fromIdle:end
  if(!exit&&!enter){handgun(r,f);contact132(r,f);return}
  const extra=[pistol]
  if(customGun)extra.push(customGun.mag,customGun.slide,customGun.trigger||customGun.mount)
  const weight=enter||exit
  if(weight<1){handgun(r,Math.min(f,202));contact132(r,Math.min(f,202))}
  let sourcePose=weight<1?snapshot(extra):null
  clear()
  const ref=clips.get('main-'+(dest==='ads'?'219-0160':dest+'-0000'))
  handgun(ref,0);contact132(ref,0)
  if(sourcePose){
   const grip=offset(pistol,hand)
   blend(sourcePose,1-weight)
   stick(pistol,hand,grip)
   if(customGun&&dest==='ads'){
    // Keep the index outside the guard until the last part of the closing arc.
    const close=smooth(f,188,224)
    const a=bone('RightHandIndex1'),b=bone('RightHandIndex2'),c=bone('RightHandIndex3')
    const q=rot(pistol)
    const shift=Math.sin(Math.PI*Math.sqrt(1-close))
    aimJoint(a,b,pos(b).sub(pos(a)).normalize().addScaledVector(V(-.86,-.02,0).applyQuaternion(q),shift))
    const remaining=224-f
    aimJoint(b,c,V(.98,.04,.16+.94*(size-.9)).applyQuaternion(q),smooth(remaining,0,3.4)*(1-smooth(remaining,6,14)))
    const h=bone('LeftHand'),p=pos(h),hq=rot(h)
    const arc=smooth(f,189,199)*(1-smooth(f,201,223))
    p.addScaledVector(V(.046,.015,.073).applyQuaternion(q),arc)
    reach('Left',p);orientJoint(h,hq)
    swingRoll()
   }
  }
 }
 function dry132(r,f){
  const ads=clips.get('main-0160')
  shotgun(ads,0)
  if(f<=0||f>=r.end)return
  const ref=clips.get('0520')
  const origin=source(ref,0),p=pos(origin.R_Wep),q=rot(origin.R_Wep)
  const src=source(ref,f)
  const scale=smooth(Math.min(f,r.end-f),0,3)
  const delta=pos(src.R_Wep).sub(p).applyQuaternion(rot(root)).multiplyScalar(.28*scale)
  const turn=rot(root).multiply(rot(src.R_Wep)).multiply(q.invert()).multiply(rot(root).invert())
  const joints=sides.map(s=>offset(bone(s+'Hand'),gun))
  const pivot=pos(bone('RightArm')),swing=Q().slerp(turn,scale)
  const g=pos(gun).sub(pivot).applyQuaternion(swing).add(pivot).add(delta)
  const aim=swing.multiply(rot(gun))
  place(gun,g,aim)
  sides.forEach((s,i)=>{
   reach(s,joints[i].p.applyQuaternion(aim).add(g))
   orientJoint(bone(s+'Hand'),aim.clone().multiply(joints[i].q))
  })
  // Source index channels are static. Only the hands and weapon travel.
  root.updateMatrixWorld(true)
 }

 function corrected(r,f,opt){
  f=T.MathUtils.clamp(f,0,r.end)
  if(r.w)adjusted132(r,f,opt);else if(r.cat==='dry')dry132(r,f);else shotgun(r,f)
 }

 function run(r,f,opt){
  if(r.main)return corrected(r,f,opt)
  if(r.id==='re4-load'){let i=f<80?'0805':f<273?'0810':'0815';return run(clips.get(i),f-(i==='0805'?0:i==='0810'?80:273))}
  f=r.fixed??Math.max(0,Math.min(r.end,f))
  if(r.src==='LB'){base(r.base||r.id,(f+(r.offset||0))/60);return}
  base(up,.25)
  let w=r.w,src=source(r,f),ref=defs[w],world=rot(root),goals=anatomy.solve(src,w)
  for(let [o,s,c] of ref.list){
   if(s===src.Hip){
    let d=pos(src.Hip).sub(pos(src.root)).sub(ref.hip0).multiplyScalar(.926)
    o.position.copy(o.parent.worldToLocal(root.localToWorld(d.add(ref.hip))))
   }
   let digit=o.name.match(/Hand(Thumb|Index|Middle|Ring|Pinky)([123])$/)
   if(digit){
    const rest=anatomy.rest.get(o),child=o.children.find(j=>j.name===o.name.slice(0,-1)+(+digit[2]+1))
    const next=s.children[0]
    if(next&&child){
     const local=pos(next).sub(pos(s)).applyQuaternion(rot(o.parent).invert()).normalize()
     const delta=Q().setFromUnitVectors(child.position.clone().normalize().applyQuaternion(rest),local)
     // The shortest arc changes sign when the target passes the antipode.
     // Near that singularity retain flexion about the anatomical hinge.
     if(w&&digit[2]==='2'&&digit[1]!=='Thumb'){
      let angle=Q().angleTo(delta)
      if(angle>1.62)delta.slerp(Q().setFromAxisAngle(V(o.name.includes('Left')?-1:1,0,0),1.51),T.MathUtils.smoothstep(angle,1.62,2.52))
     }
     o.quaternion.identity().slerp(delta,Math.min(1,1.52/Math.max(.001,Q().angleTo(delta)))).multiply(rest)
    }else o.quaternion.copy(rest).premultiply(Q().setFromAxisAngle(V(1,0,0),0))
   }else o.quaternion.copy(rot(o.parent).invert().multiply(goals.get(o)||world.clone().multiply(rot(s)).multiply(c)).normalize())
   if(/(Right|Left)Arm$/.test(o.name))anatomy.preserveRoll(o,.06)
   o.updateWorldMatrix(false,false)
  }
  root.updateMatrixWorld(true)
  let floor=Math.min(...['RightFoot','LeftFoot','RightToeBase','LeftToeBase'].map(n=>root.worldToLocal(pos(bone(n))).y))
  let hips=bone('Hips'),location=root.worldToLocal(pos(hips));location.y+=.007-floor
  hips.position.copy(hips.parent.worldToLocal(root.localToWorld(location)));hips.updateMatrixWorld(true)
  let q=world.clone().multiply(rot(src.R_Wep)).multiply(ref.mount),p=pos(hand)
  if(w){
   let offset=pos(src.R_Wep).sub(pos(src.R_Arm_Hand)).applyQuaternion(world)
   if(offset.length()>.14)offset.setLength(.075)
   if(customGun)p.add(V(.038+.016*(size-1),.031+.021*(size-1),.086+.016*(size-1)).applyQuaternion(q));else p.add(offset)
   place(pistol,p,q)
   if(customGun){customGun.mount.scale.setScalar(size);customGun.move(src);if(diagnostic>=2)grasp13(root,pistol,src,r,size,f)}
   for(let [n,o] of Object.entries(parts))if(!customGun&&n!=='R_Wep'){o.position.copy(src[n].position);o.quaternion.copy(src[n].quaternion)}
   pistol.updateMatrixWorld(true)
   liveGun=pistol;gun.visible=false;pistol.visible=true
  }else{
   let contact=pos(bone('RightHandMiddle1')).lerp(p,.43)
   let off=V(-.014,-.036,-.035).applyQuaternion(q)
   place(gun,contact.sub(off),q)
   liveGun=gun
  }
  if(diagnostic===0)pistol.visible=gun.visible=false
  anatomy.helpersUpdate();root.updateMatrixWorld(true)
 }
 function muzzle(){if(customGun&&liveGun===pistol)return pos(customGun.muzzle);return liveGun?liveGun.localToWorld(V(0,0,liveGun===pistol?.17:.73)):muz.getWorldPosition(V())}
 return {install,anatomy,set stage(x){diagnostic=x},set size(x){size=x},get size(){return size},get customGun(){return customGun},read,clips,clear,run,muzzle,controls,gun,pistol,used,hand}
}

// Bind axes from inverse bind matrices, separate from the authored standing pose.
function anatomy13(root,controls,bone){
 const V=(...x)=>new T.Vector3(...x),Q=()=>new T.Quaternion(),P=o=>o.getWorldPosition(V()),W=o=>o.getWorldQuaternion(Q())
 let skin;root.traverse(o=>{if(o.isSkinnedMesh&&o.skeleton.bones.some(b=>b.name==='mixamorigHips'))skin=o.skeleton})
 const bind=new Map(),rest=new Map(),helpers=[]
 const basis=(axis,normal)=>{let y=axis.clone().normalize(),x=y.clone().cross(normal).normalize(),z=x.clone().cross(y);return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z)).normalize()}
 const cv=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(V(0,0,1),V(1,0,0),V(0,1,0)))
 skin.bones.forEach((o,i)=>{
  let m=skin.boneInverses[i].clone().invert(),p=V(),q=Q()
  m.decompose(p,q,V());bind.set(o,{p:p.applyQuaternion(cv),q:cv.clone().multiply(q.normalize())})
 })
 for(let [o,v] of bind){
  const b=bind.get(o.parent);if(b)rest.set(o,b.q.clone().invert().multiply(v.q))
  const match=o.name.match(/^LB_(.*)_(half50|roll0|roll50|twist25|twist50|twist75|twist100|carpal50)$/)
  if(match&&bone(match[1])){helpers.push([o,bone(match[1]),match[2]]);controls.push([o,o.position.clone(),o.quaternion.clone()])}
 }
 const limb={},neutral=new Map(controls.map(([o,p,q])=>[o,q]))
 function preserveRoll(o,weight){
  const axis=V(0,1,0),q=o.quaternion.clone(),n=neutral.get(o)
  const target=Q().setFromUnitVectors(axis.clone().applyQuaternion(n),axis.applyQuaternion(q)).multiply(n)
  o.quaternion.copy(target).slerp(q,weight).normalize()
 }
 for(let side of ['Left','Right'])for(let arm of [true,false]){
  const [a,b,c]=(arm?['Arm','ForeArm','Hand']:['UpLeg','Leg','Foot']).map(n=>bone(side+n))
  let d=P(b).sub(P(a)),e=P(c).sub(P(b)),axis=d.clone().cross(e).normalize()
  // The non-collinear native limb supplies the elbow / knee hinge sign.
  limb[side+arm]=[[a,d],[b,e]].map(([o,v])=>basis(v,axis).invert().multiply(W(o)))
 }
 const turn=Q().setFromAxisAngle(V(0,0,1),-Math.PI/2)
 function solve(src,w){
  let world=W(root),map=new Map(),sideSign
  function local(n){let o=bone(n);return bind.get(o).q}
  function orient(n,q){map.set(bone(n),world.clone().multiply(q))}
  for(let [n,s] of [['Hips','Hip'],['Spine','Spine_0'],['Spine1','Spine_1'],['Spine2','Spine_2'],['Neck','Neck_0'],['Head',w?'Head_0':'Head']]){
   let q=W(src[s]);if(w)q.multiply(turn)
   if(n==='Neck')q.slerp(map.get(bone('Spine2')).clone().premultiply(world.clone().invert()).multiply(local('Spine2').clone().invert()),.38)
   orient(n,q.multiply(local(n)))
  }
  for(let side of ['Left','Right']){
   let left=side==='Left',prefix=left?'L_':'R_',s=n=>src[prefix+n]
   for(let arm of [true,false]){
    let [a,b,c]=(arm?w?['Arm_Upper','Arm_Lower','Arm_Hand']:['UpperArm','Forearm','Hand']:w?['Leg_Upper','Leg_Lower','Leg_Ankle']:['Thigh','Shin','Foot']).map(s)
    let axis=(arm?V(0,w||left?-1:1,0):w?V(0,1,0):V(1,0,0)).applyQuaternion(W(a))
    let pair=limb[side+arm]
    orient(side+(arm?'Arm':'UpLeg'),basis(P(b).sub(P(a)),axis).multiply(pair[0]))
    orient(side+(arm?'ForeArm':'Leg'),basis(P(c).sub(P(b)),axis).multiply(pair[1]))
    if(arm){
     let clav=s(w?'Arm_Clavicle':'Shoulder'),shoulder=bone(side+'Shoulder')
     let q=map.get(bone('Spine2')).clone().multiply(rest.get(shoulder))
     let current=a&&bone(side+'Arm').position.clone().applyQuaternion(q).normalize()
     map.set(shoulder,q.premultiply(Q().setFromUnitVectors(current,P(a).sub(P(clav)).applyQuaternion(world).normalize())))
    }
   }
   let palm=s(w?'Arm_Hand':'Hand'),digit=n=>s(w?'Hand_'+n+'F_1':n+'F1')
   let dh=bone(side+'Hand'),bp=n=>bind.get(bone(side+'Hand'+n+'1')).p.clone()
   const frame=(origin,center,i,p)=>basis(center.sub(origin),i.sub(p))
   let palmRef=frame(bind.get(dh).p,bp('Middle'),bp('Index'),bp('Pinky'))
   let palmPose=frame(P(palm),P(digit('Middle')),P(digit('Index')),P(digit('Pinky')))
   orient(side+'Hand',palmPose.multiply(palmRef.invert()).multiply(local(side+'Hand')))
   let foot=W(s(w?'Leg_Foot':'Foot'))
   let norm=w?V(0,0,left?1:-1):V(0,1,0),fwd=w?V(left?1:-1,0,0):V(0,0,1)
   let q=basis(norm.applyQuaternion(foot),fwd.applyQuaternion(foot))
   orient(side+'Foot',q.clone().multiply(local(side+'Foot')))
   let toe=s(w?'Leg_Toes':'Toe'),rel=W(s(w?'Leg_Foot':'Foot')).invert().multiply(W(toe))
   let bend=2*Math.atan2(w?rel.y:rel.x,rel.w);bend=Math.atan2(Math.sin(bend),Math.cos(bend))
   orient(side+'ToeBase',q.multiply(Q().setFromAxisAngle(V(1,0,0),T.MathUtils.clamp(bend,-.65,.6))).multiply(local(side+'ToeBase')))
  }
  return map
 }
 function helpersUpdate(){
  for(let side of ['Right','Left']){
   let o=bone(side+'Hand'),b=rest.get(o),d=o.quaternion.clone().multiply(b.clone().invert())
   let t=Q().set(0,d.y,0,d.w).normalize(),s=d.clone().multiply(t.clone().invert())
   let angle=Q().angleTo(s)
   if(angle>1.17)o.quaternion.identity().slerp(s,1.17/angle).multiply(t).multiply(b)
  }
  const twist=q=>Q().set(0,q.y,0,q.w).normalize()
  for(let [o,main,role] of helpers){
   let delta=main.quaternion.clone().multiply(rest.get(main).clone().invert()).normalize()
   let t=twist(delta),s=delta.clone().multiply(t.clone().invert())
   if(role==='half50')o.quaternion.identity().slerp(delta,.5)
   else if(role==='roll0')o.quaternion.copy(s)
   else if(role==='roll50')o.quaternion.copy(s).multiply(Q().slerp(t,.5))
   else if(role==='carpal50')o.quaternion.identity().slerp(s,.5).multiply(t)
   else{
    let fore=main.parent,ft=twist(fore.quaternion.clone().multiply(rest.get(fore).clone().invert()))
    o.quaternion.copy(ft.clone().invert()).slerp(t,parseInt(role.slice(5))/100)
   }
   if(rest.has(o))o.quaternion.multiply(rest.get(o))
  }
 }
 return {solve,helpersUpdate,rest,bind,preserveRoll}
}
