// Offline Pistol_2 adapter. Geometry and textures come exclusively from the selected archive.
async function pistolZip13(file){
 const data=fflate.unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:x=>/\.fbx$|_(Base_Color|Metallic|Roughness|Normal_OpenGL|Mixed_AO)\.png$/i.test(x.name)&&x.originalSize<48*1024*1024})
 const part=name=>{const k=Object.keys(data).find(k=>k.endsWith('/'+name)||k===name);if(!k)throw Error('Не найден '+name);return data[k]}
 const fbx=part('Pistol 2.fbx'),asset=new T.FBXLoader().parse(fbx.buffer.slice(fbx.byteOffset,fbx.byteOffset+fbx.byteLength),'')
 const V=(...v)=>new T.Vector3(...v),Q=()=>new T.Quaternion(),group=(n,parent)=>{let o=new T.Group();o.name=n;parent?.add(o);return o}
 const mount=group('Pistol_2'),slide=group('Slide_mount',mount),trigger=group('Trigger_mount',mount),mag=group('Magazine_mount',mount),muzzle=group('Muzzle',mount)
 // Original FBX is in cm and points along -Z. Each carrier has a distinct mechanical pivot.
 let carriers=new Map()
 for(let [p,x,y,z] of [[mount,0,0,0],[mag,0,-.009,.017],[trigger,0,.021,.068],[slide,0,.05,.059]]){
  p.position.set(x,y,z);let o=group(p.name+'_FBX',p);o.position.copy(V(0,-.076,.058).sub(p.position));o.scale.setScalar(.01);o.rotation.y=Math.PI
  carriers.set(p,o)
 }
 const mats={}
 async function tex(id,s){
  const bytes=part(id+'_'+s+'.png'),url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}))
  try{const t=await new T.TextureLoader().loadAsync(url);if(t.image.width!==4096||t.image.height!==4096)throw Error('Неверное разрешение '+s)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.name=id+'_'+s;if(s==='Base_Color')t.encoding=T.sRGBEncoding;return t}finally{URL.revokeObjectURL(url)}
 }
 for(let n of ['Body','Slide','Bullet']){
  const [map,normalMap,metalnessMap,roughnessMap,aoMap]=await Promise.all(['Base_Color','Normal_OpenGL','Metallic','Roughness','Mixed_AO'].map(s=>tex(n,s)))
  mats[n]=new T.MeshStandardMaterial({name:n,map,normalMap,metalnessMap,roughnessMap,aoMap,roughness:1,metalness:1})
 }
 let meshes=[];asset.updateMatrixWorld(true);asset.traverse(o=>{if(o.isMesh)meshes.push(o)})
 if(!asset.getObjectByName('Slide1')||!asset.getObjectByName('Magazine'))throw Error('Нужен Pistol 2.fbx')
 for(let o of meshes){
  let n=o.name,p=/^(Slide1|Front_Sight_|Rear_Sight|Left_Mode_Changer|Right_Mode_Changer)$/.test(n)?slide:/^(Magazine$|Magazine_back_Part|Magazine_Cap|Bullet_)/.test(n)?mag:n==='Trigger'?trigger:mount
  let m=o.matrixWorld.clone();carriers.get(p).add(o);m.decompose(o.position,o.quaternion,o.scale)
  o.material=mats[o.material.name.split(':').pop()]||mats.Slide
  if(!o.geometry.attributes.uv2)o.geometry.setAttribute('uv2',o.geometry.attributes.uv)
  o.frustumCulled=false
 }
 mount.updateMatrixWorld(true)
 const barrel=new T.Box3().setFromObject(mount.getObjectByName('Barrel'))
 barrel.getCenter(muzzle.position);muzzle.position.z=barrel.max.z
 const rest=mag.position.clone(),slideZ=slide.position.z
 function move(src){
  slide.position.z=slideZ+src.wp_Slide.position.z-.075
  trigger.quaternion.copy(src.wp_Trigger.quaternion)
  mag.position.copy(rest);mag.quaternion.identity()
  const m=src.wp_Magazine_full
  mag.position.add(m.position).sub(V(0,.008,.008));mag.quaternion.copy(m.quaternion)
 }
 const box=new T.Box3();for(let o of meshes){const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++)box.expandByPoint(V().fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld))}
 const dims=box.getSize(V())
 return {dims,mount,move,muzzle,mag,slide,trigger,meshes}
}
function grasp13(root,pistol,src,r,size,f){
 const V=(...v)=>new T.Vector3(...v),Q=()=>new T.Quaternion(),pos=o=>o.getWorldPosition(V()),rot=o=>o.getWorldQuaternion(Q()),bone=n=>root.getObjectByName('mixamorig'+n)
 const basis=(a,b)=>{let z=a.normalize(),x=b.cross(z).normalize(),y=z.clone().cross(x);return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))}
 const worldQ=rot(pistol),here=pos(pistol)
 function set(o,q,w){o.quaternion.slerp(rot(o.parent).invert().multiply(q),w);o.updateMatrixWorld(true)}
 function point(o,b,d,w){
  let from=pos(b).sub(pos(o)).normalize()
  set(o,Q().setFromUnitVectors(from,d.normalize()).multiply(rot(o)),w)
 }
 // Rotate the upper arm and forearm around their existing joints. No scaling or bone translations.
 function reach(side,target,w,fold){
  const a=bone(side+'Arm'),b=bone(side+'ForeArm'),h=bone(side+'Hand')
  const clavicle=bone(side+'Shoulder')
  let delta=target.clone().sub(pos(a)),over=delta.length()-pos(b).distanceTo(pos(a))-pos(h).distanceTo(pos(b))+.004
  if(over>0){
   let axis=pos(a).sub(pos(clavicle)),swing=Q().setFromUnitVectors(axis.clone().normalize(),axis.clone().addScaledVector(delta.normalize(),Math.min(over,.018)).normalize())
   set(clavicle,swing.multiply(rot(clavicle)),w)
  }
  const shoulder=pos(a),elbow=pos(b),wrist=pos(h),u=elbow.distanceTo(shoulder),v=wrist.distanceTo(elbow)
  const d=target.clone().sub(shoulder),len=Math.max(Math.abs(u-v)+.0001,Math.min(u+v-.0001,d.length()))
  d.normalize();let x=(u*u+len*len-v*v)/(2*len),pole=elbow.sub(shoulder)
  pole.addScaledVector(V(0,0,1).applyQuaternion(worldQ),.09*fold)
  pole.addScaledVector(d,-pole.dot(d)).normalize()
  point(a,b,pole.multiplyScalar(Math.sqrt(Math.max(0,u*u-x*x))).addScaledVector(d,x),w)
  point(b,h,target.clone().sub(pos(b)),w)
 }
 const local=(x,y,z)=>V(x,y,z).applyQuaternion(worldQ).add(here)
 for(let side of ['Right','Left']){
  let right=side==='Right',h=bone(side+'Hand'),digit=(n,i)=>bone(side+'Hand'+n+i)
  let gap=pos(src.L_Arm_Hand).distanceTo(pos(src.R_Wep))
  let w=right?1:T.MathUtils.smoothstep(.208-gap,0,.116)
  if(!right&&['reload','empty','extra','draw','away'].includes(r.cat))w*=1-T.MathUtils.smoothstep(Math.min(f,r.end-f),0,18)
  if(w<=0||(!right&&r.kind==='experiment'))continue
  const ds=T.MathUtils.clamp(size-.999,-.25,.25)
  let across=0,fold=0
  if(!right){
   let target=local(.063+.017*ds,-.049+.013*ds,-.056+.043*ds)
   // Use the source contact in weapon space so recoil does not switch grips.
   const contact=pos(src.L_Arm_Hand).sub(pos(src.R_Wep)).applyQuaternion(rot(src.R_Wep).invert())
   across=T.MathUtils.smoothstep(contact.x,.054,.075)*T.MathUtils.smoothstep(contact.z,-.042,-.016)*T.MathUtils.smoothstep(-contact.y,.016,.038)
   target.lerp(local(.151+.014*ds,-.052+.01*ds,.001+.04*ds),across)
   // Let the wrist pivot below the palm under recoil when the elbow closes.
   fold=across*T.MathUtils.smoothstep(pos(bone(side+'Arm')).sub(here).applyQuaternion(worldQ.clone().invert()).y*-1,-.083,.108)
   target.add(V(-.084*fold,-.078*fold,.04*fold).applyQuaternion(worldQ))
   reach(side,target,w,fold)
  }
  const old=basis(pos(digit('Middle',1)).sub(pos(h)),pos(digit('Index',1)).sub(pos(digit('Pinky',1))))
  const dest=right?basis(V(-.012-.12*ds,.105+.11*ds,1),V(-.10,1,.14)):basis(V(-.12-.71*across+.68*fold,.105+.69*fold,1-.44*across-.32*fold),V(.05,1,0))
  set(h,worldQ.clone().multiply(dest).multiply(old.invert()).multiply(rot(h)),w)
  const dirs=right?{
   Index:[[.25,.08,1],[.87,.02,.59],[.72,.1,-.44]],
   Middle:[[.52,-.1,.91],[1,0,-.05],[.33,.03,-1]],
   Ring:[[.71,-.04,.74],[1,0,-.14],[.23,.03,-1]],
   Pinky:[[.65,-.03,.78],[1,0,-.14],[.05,.05,-1]],
   Thumb:[[.95,.04,.055],[.94,.38,.38],[.10,.26,1]]
  }:{
   Index:[[-.88,-.13,.43],[-1,0,-.28],[-.3,.03,-1]],
   Middle:[[-.89,-.07,.43],[-1,0,-.33],[-.32,.05,-1]],
   Ring:[[-.9,-.08,.41],[-1,0,-.36],[-.3,0,-1]],
   Pinky:[[-.9,-.03,.36],[-1,0,-.44],[-.26,0,-1]],
   Thumb:[[.34,.85,.42],[-.36,.58,.77],[-.26,.21,1]]
  }
  for(let [name,chain] of Object.entries(dirs))chain.forEach((v,i)=>{
   if(right&&name==='Index'&&i===2&&r.cat==='fire')v[2]-=Math.abs(src.wp_Trigger.quaternion.x)*2
   let d=V(...v)
   // Preserve clearance at the grip panels as the radius increases.
   const wide=Math.max(0,ds)
   if(right&&i===1&&name==='Pinky')d.z+=.23+wide*1.27
   if(right&&i===1&&name==='Ring')d.z+=.025+wide*1.18
   if(right&&i===1&&name==='Middle')d.z+=wide*.96
   if(right&&i===0&&name==='Index')d.y+=.05*T.MathUtils.smoothstep(ds,-.09,-.02)
   if(right&&i===2&&name==='Pinky')d.x+=.21+.65*wide
   if(right&&i===2&&(name==='Ring'||name==='Middle'))d.x+=.98*wide
   if(!right&&i===0&&name==='Index')d.y-=.118
   if(!right&&name==='Thumb')d.x-=across*.63
   if(name!=='Thumb'){
    if(i===0)d.z+=ds*.84
    if(i===1)d.z+=ds*.39
    if(i===2)d.x+=(right?1:-1)*ds*.85
    if(right&&name==='Index'&&['idle','draw','away','reload','empty'].includes(r.cat))d=V(-.08,.18,1)
   }
   point(digit(name,i+1),digit(name,i+2),d.applyQuaternion(worldQ),w)
  })
 }
}

