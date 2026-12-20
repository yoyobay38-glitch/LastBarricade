/* LB 05.2. Local rotation vector in radians, evaluated from WORLD down in Hair_Root space.
   Independent of dt, history, weapon and secondary motion. */
function createHairDeformationController(T,options){
 const down=new T.Vector3(0,-1,0),local=down.clone(),q=new T.Quaternion();
 let pitch=0,roll=0;
 function evaluate(rotation){
  local.copy(down).normalize().applyQuaternion(q.copy(rotation).invert());
  pitch=Math.atan2(local.z,Math.max(.18,-local.y));
  roll=Math.asin(Math.max(-1,Math.min(1,local.x)));
 }
 function offset(l,k,out){
  out.set(0,0,0);
  if(!options.procedural)return out;
  const rear=(1-Math.cos(l.theta))*.5,sign=Math.sin(l.theta);
  const d=options.gravity,lat=roll*sign;
  const freedom=l.zone==='B'?.13:(.38+.65*rear)*(1+.17*Math.tanh(3*lat));
  const amount=1.05*Math.tanh(pitch/1.05);
  const lean=.5+.5*Math.tanh(6*(pitch-.14));
  const pitchScale=.65+.57*lean;
  const f=k===0?.155:k===1?.43:.59;
  const side=k===0?.18:k===1?.41:.41;
  // Shorter outer side travels farther in roll. Give the rear edge a visible turn-under.
  out.x=-d*freedom*(amount*f*pitchScale+rear*rear*lean*(k===2?.114:k===1?.030:0));
  out.z=d*freedom*side*roll*(.93+.11*rear);
  out.y=-.065*d*roll*rear*sign*sign*(k+1);
  return out.clampLength(0,(k===0?.21:.44))
 }
 return {evaluate,offset,down,local,get pitch(){return pitch},get roll(){return roll}}
}
