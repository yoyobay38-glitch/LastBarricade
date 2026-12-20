// Local library import. Parse only data blocks, never evaluate the imported document.
function motionBank13(gl){
 const V=(...v)=>new T.Vector3(...v),Q=()=>new T.Quaternion(),pos=o=>o.getWorldPosition(V()),rot=o=>o.getWorldQuaternion(Q())
 const root=gl.scene, bone=n=>root.getObjectByName('mixamorig'+n)
 const gun=root.getObjectByName('ShotgunC'),hand=bone('RightHand'),pistol=new T.Group(),parts={}
 root.add(pistol);pistol.visible=false
 const ink=new T.MeshStandardMaterial({color:0x26292a,roughness:.65})
 const pump=new T.Mesh(new T.BoxGeometry(.067,.059,.16),ink);gun.add(pump);pump.visible=false
 const clips=new Map, native=new Map, rigs={}, controls=[],used=new Map
 const defs={};let bank,liveGun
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
 function clear(){
  for(let [o,p,q] of controls){o.position.copy(p);o.quaternion.copy(q)}
  for(let [d,x] of used)put(d,x)
  gun.visible=true;pistol.visible=pump.visible=false;liveGun=null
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
  pistol.clear();parts.R_Wep=pistol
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
    if(delta){let a=r.data.tracks[b.name]||{};if(a.T)o.position.add(curve(a.T,f));if(a.R)o.quaternion.multiply(curve(a.R,f,true))}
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
 function run(r,f){
  if(r.id==='re4-load'){let i=f<80?'0805':f<273?'0810':'0815';return run(clips.get(i),f-(i==='0805'?0:i==='0810'?80:273))}
  f=r.fixed??Math.max(0,Math.min(r.end,f))
  if(r.src==='LB'){base(r.base||r.id,(f+(r.offset||0))/60);return}
  base(up,.25)
  let w=r.w,src=source(r,f),ref=defs[w],world=rot(root)
  for(let [o,s,c] of ref.list){
   if(s===src.Hip){
    let d=pos(src.Hip).sub(pos(src.root)).sub(ref.hip0).multiplyScalar(.926)
    o.position.copy(o.parent.worldToLocal(root.localToWorld(d.add(ref.hip))))
   }
   o.quaternion.copy(rot(o.parent).invert().multiply(world).multiply(rot(s)).multiply(c));o.updateWorldMatrix(false,false)
  }
  root.updateMatrixWorld(true)
  let floor=Math.min(...['RightFoot','LeftFoot','RightToeBase','LeftToeBase'].map(n=>root.worldToLocal(pos(bone(n))).y))
  let hips=bone('Hips'),location=root.worldToLocal(pos(hips));location.y+=.014-floor
  hips.position.copy(hips.parent.worldToLocal(root.localToWorld(location)));hips.updateMatrixWorld(true)
  let q=world.clone().multiply(rot(src.R_Wep)).multiply(ref.mount),p=pos(hand)
  if(w){
   let offset=pos(src.R_Wep).sub(pos(src.R_Arm_Hand)).applyQuaternion(world)
   if(offset.length()>.14)offset.setLength(.075)
   p.add(offset)
   place(pistol,p,q)
   for(let [n,o] of Object.entries(parts))if(n!=='R_Wep'){o.position.copy(src[n].position);o.quaternion.copy(src[n].quaternion)}
   pistol.updateMatrixWorld(true)
   liveGun=pistol;gun.visible=false;pistol.visible=true
  }else{
   let contact=pos(bone('RightHandMiddle1')).lerp(p,.43)
   let off=V(-.014,-.036,-.035).applyQuaternion(q)
   place(gun,contact.sub(off),q)
   let wi=({'0500':'0512','0510':'0513','0158':'0500','0541':'0543'})[r.id]||r.id
   let c=Object.entries(bank.shot.weapon.clips).find(([n])=>n.includes('_'+wi+'_'))?.[1]
   let shift=curve(c?.tracks._01?.T,f)?.z??.425
   pump.visible=true;pump.position.set(0,-.01,.28+shift-.425)
   liveGun=gun
  }
 }
 function muzzle(){return liveGun?liveGun.localToWorld(V(0,0,liveGun===pistol?.17:.73)):muz.getWorldPosition(V())}
 return {read,clips,clear,run,muzzle,controls,gun,pistol,used,hand}
}

