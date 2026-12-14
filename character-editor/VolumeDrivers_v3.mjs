// Last Barricade • Three.js GLTFLoader • Heroine_Body_Volume_v3 and Heroine_Elbow_Pilot.
// Call attachVolumeDrivers(gltf) once at rest, then update() after mixer.update(dt) each frame.
// For a custom mixer without a rest reset, call update(false) to zero the procedural targets.
const rad=Math.PI/180,clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
function corrections(r,enabled){
 const body=r.meshes[0].o;
 if(!r.drivers)return;
 const weights=body.morphTargetInfluences;
 r.drivers.forEach((list,i)=>{
  let w=1;
  for(const {b,axis,degrees} of list){
   const q=b.local.clone().invert().multiply(b.node.quaternion).normalize();
   if(q.w<0)q.set(-q.x,-q.y,-q.z,-q.w);
   const v=q.x*axis[0]+q.y*axis[1]+q.z*axis[2];
   w*=clamp(2*Math.atan2(v,q.w)/(degrees*rad),0,1.15);
  }
  const {curve,center,width,degrees}=list[0];
  if(center!=null){
   const y=clamp((Math.min(140,w*degrees)-center)/width,-1,1);
   weights[i]=enabled?((center===0?0:.5)+y*(1-.5*Math.abs(y)))*([0,140].includes(center)?2:1):0;
   return;
  }
  weights[i]=(enabled)?
    (list[0].curve==='Flex'?w*w*Math.max(0,1-w)/.147456:list.length===1?w*w:w):0;
 });
}

export function attachVolumeDrivers(gltf){
 const json=gltf.parser.json;
 let body;
 gltf.scene.traverse(o=>{if(o.isSkinnedMesh && o.name==='Heroine_Body')body=o});
 const mesh=json.meshes.find(m=>m.name==='Heroine_Body'), specs=mesh?.extras?.lbPoseDrivers;
 if(!body||!specs||specs.length!==body.morphTargetInfluences?.length)throw Error('Expected a Last Barricade GLB with pose drivers');
 const skin=json.skins[0],bones=new Map();
 if(skin.joints.length!==body.skeleton.bones.length)throw Error('Skeleton length mismatch');
 for(let i=0;i<skin.joints.length;i++){
  const node=body.skeleton.bones[i],n=json.nodes[skin.joints[i]];
  if(n.name!==node.name)throw Error('Unexpected joint order: '+n.name);
  bones.set(n.name,{node,local:node.quaternion.clone().fromArray(n.rotation||[0,0,0,1]).normalize()});
 }
 const drivers=specs.map(list=>list.map(d=>{
  if(!bones.has(d.bone))throw Error('Missing joint '+d.bone);
  return {...d,b:bones.get(d.bone)};
 }));
 const r={meshes:[{o:body}],drivers};
 return (enabled=true)=>corrections(r,enabled);
}
