/* LAST BARRICADE 05.2. All vector math uses the application's THREE instance.
   Run after AnimationMixer, garment PSD, IK and procedural rotations. */
async function loadHairConfig(url='./HairDynamics_Config.json'){
 const r=await fetch(url); if(!r.ok)throw Error('Hair config '+r.status);return r.json()
}
function createHairDynamics(T,root,cfg){
 const V=(...v)=>new T.Vector3(...v), mat=()=>new T.Matrix4(), clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=(x)=>{x=clamp(x);return x*x*(3-2*x)};
 const hair=root.getObjectByName('Wavy_Shag'),gun=root.getObjectByName('ShotgunC'),gown=root.getObjectByName('Hospital_Gown');
 if(!hair||!gun||!gown)throw Error('Stage 05 requires Wavy_Shag, ShotgunC and Hospital_Gown');
 const bones=cfg.bones.map(o=>root.getObjectByName(o.name)),base=bones[0],body=gown.children[0].skeleton;
 if(bones.some(x=>!x))throw Error('Incomplete hair skeleton');
 const options={...cfg.settings,physics:true,procedural:true,collision:true,psd:true,highlight:false,visible:true,groups:{...cfg.groupScale}};
 const stats={bones:bones.length,colliders:0,activeMorphs:0,ms:0,hits:0,maxDepth:0,postHits:0,postDepth:0,resets:0,maxAngle:0};
 const inv=mat(),weapon=mat(),bodyM=body.bones.map(mat), trans=bones.map(mat);
 const locks=cfg.chains.map(c=>({...c,theta:c.angle*Math.PI/180,joints:c.bones.map(i=>({i,v:V(),p:V()}))}));
 const controls=cfg.controls.map(([i,m])=>{
  const o=gown.children[m],g=o.geometry,A=g.attributes,U=g.morphAttributes.position;
  const targets=[];for(let j=0;j<U.length;j++){const a=U[j].array,k=i*3;if(a[k]||a[k+1]||a[k+2])targets.push(j,a[k],a[k+1],a[k+2])}
  return {i,m,o,A,targets,source:V().fromBufferAttribute(A.position,i)}
 });
 const colliders=[...cfg.colliders,...controls.map(c=>({name:c.m?'Collar':'Fabric',frame:'fabric',r:c.m?cfg.collarRadius:cfg.gownRadius}))].map(c=>({...c,start:V(),end:V()}));stats.colliders=colliders.length;
 const parts=hair.children.map(o=>{
  o.frustumCulled=false;
  if(o.material.transparent){o.material.depthWrite=false;o.renderOrder=1+o.userData.hairPart}
  if(o.material.roughness<.6)o.material.roughness=.69;
  const g=o.geometry,A=g.attributes,src=A.position.array.slice(),ids=[],origColor=A.color?.array.slice();
  for(let i=0;i<src.length/3;i++)if(src[3*i+1]<.069&&o.userData.hairPart!==0)ids.push(i);
  const mask=new Float32Array(ids.length*4);
  for(let a=0;a<ids.length;a++){
   const k=3*ids[a],ox=src[k]*1000,oy=src[k+1]*1000,oz=src[k+2]*1000;
   const r0=Math.sqrt(ox*ox+(oz-17)*(oz-17)),descent=Math.max(0,-oy);
   mask[4*a]=Math.min(r0,Math.max(86,r0-clamp((20-oy)/115)*(Math.max(0,r0-108)*.23+descent*(.12+.26*smooth((20-oz)/58)))));
   mask[4*a+1]=smooth((-oz-36)/54)*smooth((-oy-12)/76);
   mask[4*a+2]=smooth((24-oz)/88)*smooth((45-oy)/40);
   mask[4*a+3]=Math.min(oz+descent*.42,Math.max(oz,-69+Math.abs(ox)*.09));
  }
  return {o,g,A,src,mask,ids:new Uint32Array(ids),origColor,morph:g.morphAttributes.position?.map(a=>a.array)}
 });
 const P=V(),Q=V(),U=V(),R=V(),S=V(),up=V(0,1,0),B=mat(),quat=new T.Quaternion(),lastQ=quat.clone(),delta=quat.clone(),pos=V(),last=V(),velocity=V(),omega=V(),drive=V(),av=V(),acc=V(),gravity=V();
 let init=false,hadColor=false,prevDt=0;
 function reset(){
  for(const l of locks)for(const j of l.joints){j.p.set(0,0,0);j.v.set(0,0,0);bones[j.i].quaternion.identity()}
  reusable=false;init=false;velocity.set(0,0,0);omega.set(0,0,0);drive.set(0,0,0);prevDt=0;stats.resets++;
 }
 // Upper surface of overlapping spherical proxies sampled on a 6 mm grid.
 const N=111,H=55,step=6,field=new Float32Array(N*N),metal=field.slice(),rear=field.slice(),aux=field.slice();
 function stamp(F,x,y,z,r){
  if(y+r< -235||Math.abs(x)>330+r||Math.abs(z)>330+r)return;
  let l=Math.max(0,Math.ceil((x-r)/step)+H),u=Math.min(N-1,Math.floor((x+r)/step)+H);
  for(let k=Math.max(0,Math.ceil((z-r)/step)+H),end=Math.min(N-1,Math.floor((z+r)/step)+H);k<=end;k++){
   let d=r*r-((k-H)*step-z)**2;
   for(let i=l;i<=u;i++){let b=d-((i-H)*step-x)**2;if(b>0){let j=k*N+i;F[j]=Math.max(F[j],y+Math.sqrt(b))}}
  }
 }
 function soften(F){
  for(let j=1;j<N-1;j++)for(let i=j*N+1;i<(j+1)*N-1;i++)aux[i]=Math.max(F[i],(2*F[i]+F[i-1]+F[i+1])*.25);
  for(let j=N+1;j<F.length-N-1;j++)F[j]=Math.max(F[j],(2*aux[j]+aux[j-N]+aux[j+N])*.25);
 }
 function height(f,x,z){
  x=x/step+H;z=z/step+H;if(x<1||z<1||x>=N-2||z>=N-2)return -400;
  const a=x|0,b=z|0,i=b*N+a,t=x-a,v=z-b;
  return (f[i]*(1-t)+f[i+1]*t)*(1-v)+(f[i+N]*(1-t)+f[i+N+1]*t)*v
 }
 function frame(){
  root.updateMatrixWorld(true);inv.copy(base.matrixWorld).invert();weapon.multiplyMatrices(inv,gun.matrixWorld);
  for(let i=0;i<bodyM.length;i++)bodyM[i].multiplyMatrices(inv,body.bones[i].matrixWorld).multiply(body.boneInverses[i]);
  base.matrixWorld.decompose(pos,quat,S);
 }
 function mapPoint(pt,f,v){
  v.fromArray(pt);if(f==='head')return v;
  if(f==='gun')return v.multiplyScalar(.001).applyMatrix4(weapon).multiplyScalar(1000);
  return v.applyMatrix4(bodyM[f]).multiplyScalar(1000)
 }
 function updateColliders(){
  rear.fill(-400);field.fill(-400);metal.fill(-400);
  for(let j=0;j<cfg.colliders.length;j++){
   const c=colliders[j],f=c.frame;
   mapPoint(c.a,f,c.start);mapPoint(c.b||c.a,f,c.end);
   if(f==='head')continue;
   let r=c.r*(f==='gun'?weapon.getMaxScaleOnAxis():1);
   c.radius=r;
   const n=Math.max(1,Math.ceil(c.start.distanceTo(c.end)/Math.max(7,r*.48)));
   for(let k=0;k<=n;k++){
    P.lerpVectors(c.start,c.end,k/n);
    if(f===38)continue;
    stamp(f==='gun'?metal:field,P.x,P.y,P.z,r);
   }
  }
  for(let a=0;a<controls.length;a++){
   const {o,i,A,source,targets:d,m}=controls[a],weights=o.morphTargetInfluences;
   let x=source.x,y=source.y,z=source.z;
   for(let j=0;j<d.length;j+=4){let w=weights[d[j]];x+=w*d[j+1];y+=w*d[j+2];z+=w*d[j+3]}
   const c=colliders[cfg.colliders.length+a],p=c.start;p.set(0,0,0);
   for(let k=4*i;k<4*i+4;k++){let w=A.skinWeight.array[k];if(w)p.addScaledVector(Q.set(x,y,z).applyMatrix4(bodyM[A.skinIndex.array[k]]),w)}
   p.multiplyScalar(1000);p.y-=c.r-(m?6.4:5);c.end.copy(p);
   stamp(field,p.x,p.y,p.z,c.r);
   const sy=p.y+c.r-(m?6.4:5);
   if(p.z<12)stamp(rear,p.x,-p.z-(m?11:16),sy,m?19:26);
  }
  // Extend contact normals across triangle edges and between samples.
  for(const F of [field,metal,rear]){
   const drop=F===rear?5:F===metal?5.23:4.32;
   for(let i=N;i<F.length;i++)F[i]=Math.max(F[i],F[i-1]-drop,F[i-N]-drop);
   for(let i=F.length-N-1;i>=0;i--)F[i]=Math.max(F[i],F[i+1]-drop,F[i+N]-drop);
   soften(F)
  }
 }
 let mix=[1,0,0];
 function morph(){
  // Read weapon-space stock and bore attitude, no dependency on clip names.
  const a=weapon.elements;
  const roll=Math.abs(a[1])/weapon.getMaxScaleOnAxis();
  const high=smooth((a[13]+.23)/.18),side=smooth((roll-.37)/.48);
  mix=options.psd?[1-high,high*(1-side),high*side]:[0,0,0];
  stats.activeMorphs=mix.filter(x=>x>.001).length;
  for(const {o,morph} of parts)if(morph)for(let i=0;i<3;i++)o.morphTargetInfluences[i]=mix[i];
 }
 const deformation=createHairDeformationController(T,options),staticQ=V(),totalQ=V();
 function spring(dt){
  if(!Number.isFinite(dt)||dt<0||dt>.2||init&&(pos.distanceToSquared(last)>.16||Math.abs(lastQ.dot(quat))<.78)){reset();dt=0}
  deformation.evaluate(quat);
  if(!init){last.copy(pos);lastQ.copy(quat);init=true}
  if(dt>1e-6&&options.physics){
   U.copy(pos).sub(last).multiplyScalar(1/dt);
   delta.copy(lastQ).invert().multiply(quat);R.set(delta.x,delta.y,delta.z).multiplyScalar((delta.w<0?-2:2)/dt);
   const ds=Math.max(.005,(dt+prevDt)*.5);
   acc.copy(U).sub(velocity).multiplyScalar(1/ds).applyQuaternion(delta.copy(quat).invert()).clampLength(0,26);
   av.copy(R).sub(omega).multiplyScalar(1/ds).clampLength(0,135);
   velocity.copy(U);omega.copy(R);prevDt=dt;
  }else{acc.set(0,0,0);av.set(0,0,0)}
  last.copy(pos);lastQ.copy(quat);
  const n=Math.max(1,Math.ceil(dt*180)),h=dt/n,limit=options.bend*Math.PI/180;
  stats.maxAngle=stats.secondary=0;
  for(let sub=0;sub<n;sub++){
   drive.lerp(P.set(acc.z*.0056-av.x*.00112,-av.y*.0014-omega.y*.018,-acc.x*.0056-av.z*.00112),1-Math.exp(-h*31));
   for(const l of locks){
    for(let k=0;k<l.joints.length;k++){
     const j=l.joints[k],gain=options.groups[l.zone]*(.19+.19*k),freq=(33-4.5*k+(l.zone==='B'?10:0))*Math.sqrt(options.stiffness);
     Q.copy(drive).multiplyScalar(gain*options.inertia);
     if(k)Q.addScaledVector(l.joints[k-1].p,.16);
     Q.clampLength(0,limit*gain);
     j.v.addScaledVector(R.copy(Q).sub(j.p),freq*freq*h).multiplyScalar(Math.exp(-1.53*options.damping*freq*h));
     j.p.addScaledVector(j.v,h).clampLength(0,limit*gain);
     if(!options.physics){j.p.set(0,0,0);j.v.set(0,0,0)}
     if(sub===n-1){
      deformation.offset(l,k,staticQ);
      totalQ.copy(staticQ).add(j.p).clampLength(0,k===0?.30:.54);
      const ang=totalQ.length();stats.maxAngle=Math.max(stats.maxAngle,ang*57.29578);stats.secondary=Math.max(stats.secondary,j.p.length()*57.29578);
      bones[j.i].quaternion.setFromAxisAngle(totalQ.normalize(),ang)
     }
    }
   }
  }
 }
 function skinPoint(A,i,p){
  const e=B.elements,W=A.skinWeight.array,J=A.skinIndex.array;
  let m0=0,m1=0,m2=0,m4=0,m5=0,m6=0,m8=0,m9=0,m10=0,m12=0,m13=0,m14=0;
  for(let k=i*4;k<i*4+4;k++){
   const w=W[k];if(!w)break;
   const a=trans[J[k]].elements;
   m0+=a[0]*w;m1+=a[1]*w;m2+=a[2]*w;m4+=a[4]*w;m5+=a[5]*w;m6+=a[6]*w;m8+=a[8]*w;m9+=a[9]*w;m10+=a[10]*w;m12+=a[12]*w;m13+=a[13]*w;m14+=a[14]*w;
  }
  e[0]=m0;e[1]=m1;e[2]=m2;e[4]=m4;e[5]=m5;e[6]=m6;e[8]=m8;e[9]=m9;e[10]=m10;
  const x=p.x,y=p.y,z=p.z;
  return p.set(m0*x+m4*y+m8*z+m12,m1*x+m5*y+m9*z+m13,m2*x+m6*y+m10*z+m14)
 }
 const neckCollider=colliders.find(c=>c.name==='Neck');
 function measure(a,b){return Math.max(height(field,a,b),height(metal,a,b))+options.margin}
 function solve(){
  stats.hits=stats.maxDepth=stats.postHits=stats.postDepth=0;
  base.updateMatrixWorld(true);
  const bind=parts[0].o.skeleton.boneInverses;
  for(let i=0;i<bones.length;i++)trans[i].multiplyMatrices(inv,bones[i].matrixWorld).multiply(bind[i]);
  const flex0=options.procedural?smooth((deformation.pitch-.09)/.50)*Math.min(1,options.gravity):0;
  const lean0=options.procedural?smooth((deformation.pitch-.055)/.32):0;
  for(const {o,A,src,mask,ids,origColor,morph:ms} of parts){
   if(!ids.length)continue;
   const dest=A.position.array,color=A.color;
   if(color&&(options.highlight||hadColor)){color.array.set(origColor);color.needsUpdate=true}
   for(let a=0;a<ids.length;a++){
    const i=ids[a],k=i*3;
    P.fromArray(src,k);
    if(ms)for(let j=0;j<3;j++)if(mix[j])P.addScaledVector(Q.fromArray(ms[j],k),mix[j]);
    skinPoint(A,i,P).multiplyScalar(1000);
    let x=P.x,y=P.y,z=P.z,margin=options.margin;

    const penetration=measure(x,z)-y;
    if(penetration>0){stats.hits++;stats.maxDepth=Math.max(penetration,stats.maxDepth)}
    if(options.collision){
     // Root-relative shell. Allow travel along the lock and limit only inward motion.
     const ox=src[k]*1000,oy=src[k+1]*1000,oz=src[k+2]*1000;
     const minR=mask[a*4];
     let rr=Math.sqrt(x*x+(z-17)*(z-17));
     if(rr<minR&&rr>.01){x*=minR/rr;z=17+(z-17)*minR/rr}
     if(oz<24&&oy<45){
      const drop=clamp((-oy-28)/112),back=clamp((-oz-48)/50);
      const keep=mask[a*4+3];
      const flex=flex0;
      const blend=flex*back*drop;
      y+=blend*(oy-7*drop-y);
      if(oy>-24&&oy<45&&oz<-30){
       z-=3.6*clamp((45-oy)/16)*clamp((oy+24)/20)*clamp((-oz-30)/18)
      }
      z-=Math.max(0,z-keep)*mask[a*4+2]
     }
     if(Math.abs(ox)>70&&oy<68&&oy>-40&&Math.abs(oz-8)<49){
      let safe=Math.min(Math.abs(ox),103-.008*(oy-40)**2-.01*(oz-5)**2);
      if(x*Math.sign(ox)<safe)x=Math.sign(ox)*safe
     }
     // Head contacts use an exterior ellipsoid test. Root shadow and crown stay locked.
     for(let j=0;j<4;j++){
      const c=colliders[j],r=c.r;
      if(Math.abs(y-c.start.y)>=r[1]||Math.abs(x-c.start.x)>=r[0]||Math.abs(z-c.start.z)>=r[2])continue;
      const d=Q.set((x-c.start.x)/r[0],(y-c.start.y)/r[1],(z-c.start.z)/r[2]).length();
      if(d<1&&d>0){x=c.start.x+(x-c.start.x)/d;y=c.start.y+(y-c.start.y)/d;z=c.start.z+(z-c.start.z)/d}
     }
     const neck=neckCollider;
     if(y<10){
      U.copy(neck.end).sub(neck.start);Q.set(x,y,z).sub(neck.start);
      R.copy(neck.start).addScaledVector(U,clamp(Q.dot(U)/U.lengthSq()));
      Q.set(x,y,z).sub(R);if(Q.length()<neck.r+margin){Q.setLength(Q.length()+smooth((10-y)/18)*(neck.r+margin-Q.length())).add(R);x=Q.x;y=Q.y;z=Q.z}
     }
     // The stock can sweep in underneath a lock. Move it to the outside, then project onto the support.
     let w=height(metal,x,z)+margin-y;
     if(w>0&&x<0){x-=Math.min(w*.56,27)*smooth(-x/58)}
     // A height-only graph treats a vertical collar as a shelf. For the back curtain,
     // also resolve from behind and use a continuous transition between directions.
     const rearMask=mask[a*4+1];
     const leanMask=lean0;
     const slide=rearMask*leanMask;
     if(slide>0){
      let yy=y+(Math.min(y,oy-4)-y)*slide;
      let zz=Math.min(z,-height(rear,x,yy)-margin);
      yy=Math.max(yy,height(metal,x,zz)+margin);
      y+=slide*(yy-y);z+=slide*(zz-z);
     }
     const distY=measure(x,z)-y;
     const d=distY*(1-slide);
     if(d>0){
      const s=Math.min(.36*d,23)/Math.max(55,Math.hypot(x,z));x+=x*s;z+=z*s;
      y+=Math.max(.12*d,(measure(x,z)-y)*(1-slide))+Math.min(5,.18*d);
     }
     if(slide>0){
      const gapY=measure(x,z)-y,gapZ=height(rear,x,y)+margin+z;
      if(gapY>0&&gapZ>0){
       const lift=Math.min(gapY/(1.0001-slide),gapZ/(slide+.0001));
       y+=lift*(1-slide);z-=lift*slide;
       const tail=Math.min(measure(x,z)-y,height(rear,x,y)+margin+z);
       if(tail>0){if(slide>.5)z-=tail;else y+=tail}
      }
      y=Math.max(y,height(metal,x,z)+margin);
     }
    }
    const after=(options.procedural&&src[k+2]<-.036&&src[k+1]<-.012&&deformation.pitch>.055)?Math.max(height(metal,x,z)+margin-y,Math.min(measure(x,z)-y,height(rear,x,y)+margin+z)):measure(x,z)-y;
    if(after>.01){stats.postHits++;stats.postDepth=Math.max(stats.postDepth,after)}
    if(color&&options.highlight&&(penetration>.2||after>.01)){
     const j=i*color.itemSize;color.array[j]=3;color.array[j+1]=after>.01?0:.23;color.array[j+2]=0
    }
    Q.set(x-P.x,y-P.y,z-P.z).multiplyScalar(.001);
    if(Q.lengthSq()>1e-16){
     const e=B.elements;dest[k]=src[k]+e[0]*Q.x+e[1]*Q.y+e[2]*Q.z;dest[k+1]=src[k+1]+e[4]*Q.x+e[5]*Q.y+e[6]*Q.z;dest[k+2]=src[k+2]+e[8]*Q.x+e[9]*Q.y+e[10]*Q.z
    }else{dest[k]=src[k];dest[k+1]=src[k+1];dest[k+2]=src[k+2]}
   }
   A.position.needsUpdate=true
  }
  hadColor=options.highlight
 }
 // Reuse only a settled contact pass. Compare against the last SOLVED pose,
 // so even slow accumulated motion invalidates the result. Never cache time samples.
 const prev=new Float64Array(16*(bodyM.length+1)+bones.length*4+controls.length*3+32);
 let reusable=false;
 function samePose(){
  let changed=!reusable,idx=0;
  function push(v){if(Math.abs(prev[idx]-v)>1e-8)changed=true;next[idx++]=v}
  for(const v of weapon.elements)push(v);
  for(const m of bodyM)for(const v of m.elements)push(v);
  for(const b of bones){const q=b.quaternion;push(q.x);push(q.y);push(q.z);push(q.w)}
  for(const o of gown.children)for(const v of o.morphTargetInfluences||[])push(v);
  push(deformation.pitch);push(options.gravity);push(options.margin);
  push(+options.procedural);push(+options.psd);push(+options.highlight);push(+options.collision);
  if(idx>prev.length)return false;
  if(changed){prev.set(next);reusable=true}
  return !changed
 }
 const next=prev.slice();
 function update(dt=0){
  const t=performance.now();hair.visible=options.visible;frame();morph();spring(dt);
  stats.reused=samePose();
  if(!stats.reused){updateColliders();solve()}else base.updateMatrixWorld(true);
  stats.ms=performance.now()-t;return stats
 }
 function setEnabled(v){options.physics=!!v;reset()}
 function dispose(){reset();for(const {A,src,origColor} of parts){A.position.array.set(src);A.position.needsUpdate=true;if(origColor){A.color.array.set(origColor);A.color.needsUpdate=true}}}
 return {deformation,options,bones,colliders,base,stats,update,reset,updateColliders,setEnabled,dispose,diagnostics:()=>({...stats,weights:mix.slice()})}
}

const LBHairConfig = {
 "version": "05.2",
 "bones": [
  {
   "name": "Hair_Root",
   "pos": [
    0,
    0,
    0
   ],
   "parent": -1
  },
  {
   "name": "Hair_Front_L_1",
   "pos": [
    0.024917955246765777,
    0.11900000000000001,
    0.11694045980642764
   ],
   "parent": 0
  },
  {
   "name": "Hair_Front_L_2",
   "pos": [
    0.027821017993961788,
    0.091,
    0.12858400852173957
   ],
   "parent": 1
  },
  {
   "name": "Hair_Temple_L_1",
   "pos": [
    0.07431448254773944,
    0.062,
    0.08391306063588583
   ],
   "parent": 0
  },
  {
   "name": "Hair_Temple_L_2",
   "pos": [
    0.08174593080251337,
    0.0,
    0.09060436669947441
   ],
   "parent": 3
  },
  {
   "name": "Hair_Temple_L_3",
   "pos": [
    0.0899205238827647,
    -0.062,
    0.09796480336942184
   ],
   "parent": 4
  },
  {
   "name": "Hair_Side_L_1",
   "pos": [
    0.09743700647852353,
    0.062,
    0.03949510543438649
   ],
   "parent": 0
  },
  {
   "name": "Hair_Side_L_2",
   "pos": [
    0.10718070712637588,
    0.0,
    0.04174461597782514
   ],
   "parent": 6
  },
  {
   "name": "Hair_Side_L_3",
   "pos": [
    0.11789877783901347,
    -0.062,
    0.044219077575607654
   ],
   "parent": 7
  },
  {
   "name": "Hair_SideRear_L_1",
   "pos": [
    0.09659258262890683,
    0.062,
    -0.008881904510252085
   ],
   "parent": 0
  },
  {
   "name": "Hair_SideRear_L_2",
   "pos": [
    0.10625184089179751,
    0.0,
    -0.011470094961277294
   ],
   "parent": 9
  },
  {
   "name": "Hair_SideRear_L_3",
   "pos": [
    0.11687702498097727,
    -0.062,
    -0.014317104457405022
   ],
   "parent": 10
  },
  {
   "name": "Hair_Back_L_1",
   "pos": [
    0.08025964115155858,
    0.07100000000000001,
    -0.055266105486756686
   ],
   "parent": 0
  },
  {
   "name": "Hair_Back_L_2",
   "pos": [
    0.09214995835919688,
    0.009000000000000001,
    -0.06597219518849842
   ],
   "parent": 12
  },
  {
   "name": "Hair_Back_L_3",
   "pos": [
    0.10329713074135781,
    -0.051000000000000004,
    -0.0760091542838813
   ],
   "parent": 13
  },
  {
   "name": "Hair_Nape_L_1",
   "pos": [
    0.04392755745218645,
    0.07100000000000001,
    -0.08166290942540089
   ],
   "parent": 0
  },
  {
   "name": "Hair_Nape_L_2",
   "pos": [
    0.050435343741399255,
    0.009000000000000001,
    -0.09627963674768249
   ],
   "parent": 15
  },
  {
   "name": "Hair_Nape_L_3",
   "pos": [
    0.05653639338753626,
    -0.051000000000000004,
    -0.10998281861232151
   ],
   "parent": 16
  },
  {
   "name": "Hair_Back_C_1",
   "pos": [
    1.3226185430791415e-17,
    0.07100000000000001,
    -0.091
   ],
   "parent": 0
  },
  {
   "name": "Hair_Back_C_2",
   "pos": [
    1.518562030942718e-17,
    0.009000000000000001,
    -0.107
   ],
   "parent": 18
  },
  {
   "name": "Hair_Back_C_3",
   "pos": [
    1.7022590508148212e-17,
    -0.051000000000000004,
    -0.122
   ],
   "parent": 19
  },
  {
   "name": "Hair_Nape_R_1",
   "pos": [
    -0.04392755745218642,
    0.07100000000000001,
    -0.0816629094254009
   ],
   "parent": 0
  },
  {
   "name": "Hair_Nape_R_2",
   "pos": [
    -0.05043534374139922,
    0.009000000000000001,
    -0.0962796367476825
   ],
   "parent": 21
  },
  {
   "name": "Hair_Nape_R_3",
   "pos": [
    -0.05653639338753623,
    -0.051000000000000004,
    -0.10998281861232152
   ],
   "parent": 22
  },
  {
   "name": "Hair_Back_R_1",
   "pos": [
    -0.0802596411515586,
    0.07100000000000001,
    -0.05526610548675667
   ],
   "parent": 0
  },
  {
   "name": "Hair_Back_R_2",
   "pos": [
    -0.0921499583591969,
    0.009000000000000001,
    -0.06597219518849841
   ],
   "parent": 24
  },
  {
   "name": "Hair_Back_R_3",
   "pos": [
    -0.10329713074135782,
    -0.051000000000000004,
    -0.07600915428388128
   ],
   "parent": 25
  },
  {
   "name": "Hair_SideRear_R_1",
   "pos": [
    -0.09659258262890683,
    0.062,
    -0.008881904510252064
   ],
   "parent": 0
  },
  {
   "name": "Hair_SideRear_R_2",
   "pos": [
    -0.10625184089179751,
    0.0,
    -0.01147009496127727
   ],
   "parent": 27
  },
  {
   "name": "Hair_SideRear_R_3",
   "pos": [
    -0.11687702498097727,
    -0.062,
    -0.014317104457404995
   ],
   "parent": 28
  },
  {
   "name": "Hair_Side_R_1",
   "pos": [
    -0.09743700647852353,
    0.062,
    0.03949510543438649
   ],
   "parent": 0
  },
  {
   "name": "Hair_Side_R_2",
   "pos": [
    -0.10718070712637588,
    0.0,
    0.04174461597782514
   ],
   "parent": 30
  },
  {
   "name": "Hair_Side_R_3",
   "pos": [
    -0.11789877783901347,
    -0.062,
    0.044219077575607654
   ],
   "parent": 31
  },
  {
   "name": "Hair_Temple_R_1",
   "pos": [
    -0.07431448254773947,
    0.062,
    0.08391306063588579
   ],
   "parent": 0
  },
  {
   "name": "Hair_Temple_R_2",
   "pos": [
    -0.0817459308025134,
    0.0,
    0.09060436669947436
   ],
   "parent": 33
  },
  {
   "name": "Hair_Temple_R_3",
   "pos": [
    -0.08992052388276474,
    -0.062,
    0.09796480336942179
   ],
   "parent": 34
  },
  {
   "name": "Hair_Front_R_1",
   "pos": [
    -0.02491795524676579,
    0.11900000000000001,
    0.11694045980642764
   ],
   "parent": 0
  },
  {
   "name": "Hair_Front_R_2",
   "pos": [
    -0.02782101799396181,
    0.091,
    0.12858400852173957
   ],
   "parent": 36
  }
 ],
 "chains": [
  {
   "zone": "B",
   "angle": 14,
   "bones": [
    1,
    2
   ],
   "name": "Front_L"
  },
  {
   "zone": "C",
   "angle": 48,
   "bones": [
    3,
    4,
    5
   ],
   "name": "Temple_L"
  },
  {
   "zone": "C",
   "angle": 77,
   "bones": [
    6,
    7,
    8
   ],
   "name": "Side_L"
  },
  {
   "zone": "C",
   "angle": 105,
   "bones": [
    9,
    10,
    11
   ],
   "name": "SideRear_L"
  },
  {
   "zone": "D",
   "angle": 132,
   "bones": [
    12,
    13,
    14
   ],
   "name": "Back_L"
  },
  {
   "zone": "D",
   "angle": 156,
   "bones": [
    15,
    16,
    17
   ],
   "name": "Nape_L"
  },
  {
   "zone": "D",
   "angle": 180,
   "bones": [
    18,
    19,
    20
   ],
   "name": "Back_C"
  },
  {
   "zone": "D",
   "angle": 204,
   "bones": [
    21,
    22,
    23
   ],
   "name": "Nape_R"
  },
  {
   "zone": "D",
   "angle": 228,
   "bones": [
    24,
    25,
    26
   ],
   "name": "Back_R"
  },
  {
   "zone": "C",
   "angle": 255,
   "bones": [
    27,
    28,
    29
   ],
   "name": "SideRear_R"
  },
  {
   "zone": "C",
   "angle": 283,
   "bones": [
    30,
    31,
    32
   ],
   "name": "Side_R"
  },
  {
   "zone": "C",
   "angle": 312,
   "bones": [
    33,
    34,
    35
   ],
   "name": "Temple_R"
  },
  {
   "zone": "B",
   "angle": 346,
   "bones": [
    36,
    37
   ],
   "name": "Front_R"
  }
 ],
 "controls": [
  [
   6888,
   0
  ],
  [
   19727,
   0
  ],
  [
   17158,
   0
  ],
  [
   6922,
   0
  ],
  [
   18916,
   0
  ],
  [
   8553,
   0
  ],
  [
   18527,
   0
  ],
  [
   8221,
   0
  ],
  [
   8775,
   0
  ],
  [
   9638,
   0
  ],
  [
   17103,
   0
  ],
  [
   17287,
   0
  ],
  [
   8110,
   0
  ],
  [
   18672,
   0
  ],
  [
   7730,
   0
  ],
  [
   7767,
   0
  ],
  [
   18074,
   0
  ],
  [
   18060,
   0
  ],
  [
   7053,
   0
  ],
  [
   8842,
   0
  ],
  [
   17604,
   0
  ],
  [
   17808,
   0
  ],
  [
   7719,
   0
  ],
  [
   7337,
   0
  ],
  [
   7463,
   0
  ],
  [
   8266,
   0
  ],
  [
   17339,
   0
  ],
  [
   7153,
   0
  ],
  [
   8544,
   0
  ],
  [
   18193,
   0
  ],
  [
   8526,
   0
  ],
  [
   18436,
   0
  ],
  [
   9722,
   0
  ],
  [
   17940,
   0
  ],
  [
   7060,
   0
  ],
  [
   17077,
   0
  ],
  [
   8173,
   0
  ],
  [
   18663,
   0
  ],
  [
   17492,
   0
  ],
  [
   7598,
   0
  ],
  [
   17614,
   0
  ],
  [
   8745,
   0
  ],
  [
   18887,
   0
  ],
  [
   17776,
   0
  ],
  [
   17743,
   0
  ],
  [
   18646,
   0
  ],
  [
   7095,
   0
  ],
  [
   7328,
   0
  ],
  [
   7291,
   0
  ],
  [
   17095,
   0
  ],
  [
   7640,
   0
  ],
  [
   8128,
   0
  ],
  [
   7995,
   0
  ],
  [
   9653,
   0
  ],
  [
   6896,
   0
  ],
  [
   18372,
   0
  ],
  [
   18347,
   0
  ],
  [
   18021,
   0
  ],
  [
   17402,
   0
  ],
  [
   7830,
   0
  ],
  [
   8732,
   0
  ],
  [
   19722,
   0
  ],
  [
   17236,
   0
  ],
  [
   8166,
   0
  ],
  [
   18187,
   0
  ],
  [
   8300,
   0
  ],
  [
   17446,
   0
  ],
  [
   7048,
   0
  ],
  [
   7489,
   0
  ],
  [
   7810,
   0
  ],
  [
   17583,
   0
  ],
  [
   18323,
   0
  ],
  [
   6928,
   0
  ],
  [
   17716,
   0
  ],
  [
   7869,
   0
  ],
  [
   9604,
   0
  ],
  [
   7284,
   0
  ],
  [
   18857,
   0
  ],
  [
   17390,
   0
  ],
  [
   17135,
   0
  ],
  [
   8520,
   0
  ],
  [
   7750,
   0
  ],
  [
   7552,
   0
  ],
  [
   20470,
   0
  ],
  [
   18512,
   0
  ],
  [
   18683,
   0
  ],
  [
   7234,
   0
  ],
  [
   7176,
   0
  ],
  [
   8475,
   0
  ],
  [
   19697,
   0
  ],
  [
   7443,
   0
  ],
  [
   7779,
   0
  ],
  [
   8563,
   0
  ],
  [
   18357,
   0
  ],
  [
   18072,
   0
  ],
  [
   7616,
   0
  ],
  [
   17754,
   0
  ],
  [
   17980,
   0
  ],
  [
   8417,
   0
  ],
  [
   8061,
   0
  ],
  [
   8531,
   0
  ],
  [
   18711,
   0
  ],
  [
   7895,
   0
  ],
  [
   17693,
   0
  ],
  [
   18740,
   0
  ],
  [
   7425,
   0
  ],
  [
   8251,
   0
  ],
  [
   18305,
   0
  ],
  [
   18678,
   0
  ],
  [
   17368,
   0
  ],
  [
   17072,
   0
  ],
  [
   17109,
   0
  ],
  [
   17577,
   0
  ],
  [
   17081,
   0
  ],
  [
   7112,
   0
  ],
  [
   20561,
   0
  ],
  [
   8351,
   0
  ],
  [
   7505,
   0
  ],
  [
   18110,
   0
  ],
  [
   7275,
   0
  ],
  [
   18007,
   0
  ],
  [
   17992,
   0
  ],
  [
   17812,
   0
  ],
  [
   18386,
   0
  ],
  [
   17427,
   0
  ],
  [
   6991,
   0
  ],
  [
   7888,
   0
  ],
  [
   8315,
   0
  ],
  [
   7934,
   0
  ],
  [
   7385,
   0
  ],
  [
   18172,
   0
  ],
  [
   7951,
   0
  ],
  [
   18814,
   0
  ],
  [
   7375,
   0
  ],
  [
   17527,
   0
  ],
  [
   17799,
   0
  ],
  [
   7856,
   0
  ],
  [
   8549,
   0
  ],
  [
   17397,
   0
  ],
  [
   17482,
   0
  ],
  [
   6956,
   0
  ],
  [
   7972,
   0
  ],
  [
   7010,
   0
  ],
  [
   8593,
   0
  ],
  [
   18352,
   0
  ],
  [
   17450,
   0
  ],
  [
   8690,
   0
  ],
  [
   17312,
   0
  ],
  [
   8779,
   0
  ],
  [
   8213,
   0
  ],
  [
   18754,
   0
  ],
  [
   7629,
   0
  ],
  [
   7142,
   0
  ],
  [
   17820,
   0
  ],
  [
   7910,
   0
  ],
  [
   8089,
   0
  ],
  [
   17099,
   0
  ],
  [
   8051,
   0
  ],
  [
   7396,
   0
  ],
  [
   6892,
   0
  ],
  [
   7510,
   0
  ],
  [
   19586,
   0
  ],
  [
   8537,
   0
  ],
  [
   9687,
   0
  ],
  [
   7222,
   0
  ],
  [
   18784,
   0
  ],
  [
   8187,
   0
  ],
  [
   18180,
   0
  ],
  [
   7771,
   0
  ],
  [
   7547,
   0
  ],
  [
   7333,
   0
  ],
  [
   7108,
   0
  ],
  [
   19666,
   0
  ],
  [
   7593,
   0
  ],
  [
   8011,
   0
  ],
  [
   7661,
   0
  ],
  [
   9754,
   0
  ],
  [
   17068,
   0
  ],
  [
   18163,
   0
  ],
  [
   17903,
   0
  ],
  [
   7244,
   0
  ],
  [
   17625,
   0
  ],
  [
   17804,
   0
  ],
  [
   8030,
   0
  ],
  [
   17274,
   0
  ],
  [
   18564,
   0
  ],
  [
   18675,
   0
  ],
  [
   8845,
   0
  ],
  [
   17291,
   0
  ],
  [
   18295,
   0
  ],
  [
   18197,
   0
  ],
  [
   7116,
   0
  ],
  [
   7345,
   0
  ],
  [
   18214,
   0
  ],
  [
   8394,
   0
  ],
  [
   18156,
   0
  ],
  [
   7676,
   0
  ],
  [
   18666,
   0
  ],
  [
   7340,
   0
  ],
  [
   7208,
   0
  ],
  [
   8145,
   0
  ],
  [
   8624,
   0
  ],
  [
   8409,
   0
  ],
  [
   17857,
   0
  ],
  [
   17897,
   0
  ],
  [
   7947,
   0
  ],
  [
   8810,
   0
  ],
  [
   7681,
   0
  ],
  [
   8231,
   0
  ],
  [
   8421,
   0
  ],
  [
   17306,
   0
  ],
  [
   8281,
   0
  ],
  [
   17587,
   0
  ],
  [
   19615,
   0
  ],
  [
   7454,
   0
  ],
  [
   8151,
   0
  ],
  [
   8492,
   0
  ],
  [
   18129,
   0
  ],
  [
   18659,
   0
  ],
  [
   17590,
   0
  ],
  [
   8453,
   0
  ],
  [
   17302,
   0
  ],
  [
   6972,
   0
  ],
  [
   17910,
   0
  ],
  [
   9719,
   0
  ],
  [
   8630,
   0
  ],
  [
   7612,
   0
  ],
  [
   7653,
   0
  ],
  [
   17225,
   0
  ],
  [
   18045,
   0
  ],
  [
   18496,
   0
  ],
  [
   17320,
   0
  ],
  [
   19689,
   0
  ],
  [
   17260,
   0
  ],
  [
   18578,
   0
  ],
  [
   18029,
   0
  ],
  [
   18242,
   0
  ],
  [
   7072,
   0
  ],
  [
   7164,
   0
  ],
  [
   17594,
   0
  ],
  [
   18707,
   0
  ],
  [
   8399,
   0
  ],
  [
   18416,
   0
  ],
  [
   17211,
   0
  ],
  [
   8697,
   0
  ],
  [
   17639,
   0
  ],
  [
   17792,
   0
  ],
  [
   18669,
   0
  ],
  [
   7502,
   0
  ],
  [
   18484,
   0
  ],
  [
   7004,
   0
  ],
  [
   19659,
   0
  ],
  [
   17538,
   0
  ],
  [
   7532,
   0
  ],
  [
   18524,
   0
  ],
  [
   8439,
   0
  ],
  [
   17435,
   0
  ],
  [
   17460,
   0
  ],
  [
   7197,
   0
  ],
  [
   7834,
   0
  ],
  [
   17253,
   0
  ],
  [
   18520,
   0
  ],
  [
   8131,
   0
  ],
  [
   7513,
   0
  ],
  [
   7384,
   0
  ],
  [
   7916,
   0
  ],
  [
   7230,
   0
  ],
  [
   19592,
   0
  ],
  [
   17842,
   0
  ],
  [
   7560,
   0
  ],
  [
   0,
   1
  ],
  [
   33,
   1
  ],
  [
   17,
   1
  ],
  [
   50,
   1
  ],
  [
   25,
   1
  ],
  [
   9,
   1
  ],
  [
   58,
   1
  ],
  [
   42,
   1
  ],
  [
   871,
   1
  ],
  [
   879,
   1
  ],
  [
   903,
   1
  ],
  [
   911,
   1
  ],
  [
   821,
   1
  ],
  [
   797,
   1
  ],
  [
   829,
   1
  ],
  [
   853,
   1
  ],
  [
   20,
   1
  ],
  [
   14,
   1
  ],
  [
   866,
   1
  ],
  [
   884,
   1
  ],
  [
   744,
   1
  ],
  [
   6,
   1
  ],
  [
   28,
   1
  ],
  [
   47,
   1
  ],
  [
   53,
   1
  ],
  [
   906,
   1
  ],
  [
   898,
   1
  ],
  [
   916,
   1
  ],
  [
   61,
   1
  ],
  [
   39,
   1
  ],
  [
   860,
   1
  ],
  [
   890,
   1
  ],
  [
   23,
   1
  ],
  [
   11,
   1
  ],
  [
   136,
   1
  ],
  [
   162,
   1
  ],
  [
   1177,
   1
  ],
  [
   1165,
   1
  ],
  [
   8022,
   0
  ],
  [
   9116,
   0
  ],
  [
   9115,
   0
  ],
  [
   563,
   1
  ],
  [
   694,
   1
  ],
  [
   761,
   1
  ],
  [
   564,
   1
  ]
 ],
 "settings": {
  "stiffness": 1,
  "damping": 1,
  "gravity": 1,
  "inertia": 1,
  "margin": 1.5,
  "bend": 21
 },
 "colliders": [
  {
   "name": "Skull",
   "frame": "head",
   "a": [
    0,
    76,
    16
   ],
   "r": [
    82,
    100,
    99
   ]
  },
  {
   "name": "Face",
   "frame": "head",
   "a": [
    0,
    36,
    68
   ],
   "r": [
    65,
    72,
    63
   ]
  },
  {
   "name": "Ear -1",
   "frame": "head",
   "a": [
    -84,
    43,
    6
   ],
   "r": [
    11,
    26,
    15
   ]
  },
  {
   "name": "Ear 1",
   "frame": "head",
   "a": [
    84,
    43,
    6
   ],
   "r": [
    11,
    26,
    15
   ]
  },
  {
   "name": "Stock",
   "frame": "gun",
   "a": [
    0,
    -119,
    -394
   ],
   "b": [
    0,
    -11,
    -395
   ],
   "r": 32
  },
  {
   "name": "Stock",
   "frame": "gun",
   "a": [
    0,
    -51,
    -370
   ],
   "b": [
    0,
    -10,
    -263
   ],
   "r": 33
  },
  {
   "name": "Stock",
   "frame": "gun",
   "a": [
    0,
    -11,
    -390
   ],
   "b": [
    0,
    -3,
    -184
   ],
   "r": 34
  },
  {
   "name": "Stock",
   "frame": "gun",
   "a": [
    0,
    0,
    -187
   ],
   "b": [
    0,
    6,
    -82
   ],
   "r": 36
  },
  {
   "name": "Shotgun",
   "frame": "gun",
   "a": [
    0,
    40,
    -95
   ],
   "b": [
    0,
    40,
    380
   ],
   "r": 51
  },
  {
   "name": "Shotgun",
   "frame": "gun",
   "a": [
    0,
    26,
    380
   ],
   "b": [
    0,
    26,
    772
   ],
   "r": 44
  },
  {
   "name": "Shotgun",
   "frame": "gun",
   "a": [
    0,
    -30,
    -108
   ],
   "b": [
    0,
    -110,
    -48
   ],
   "r": 37
  },
  {
   "name": "Butt",
   "frame": "gun",
   "a": [
    0,
    -114,
    -400
   ],
   "b": [
    0,
    -9,
    -400
   ],
   "r": 32
  },
  {
   "name": "Butt",
   "frame": "gun",
   "a": [
    0,
    -114,
    -380
   ],
   "b": [
    0,
    -9,
    -380
   ],
   "r": 32
  },
  {
   "name": "Butt",
   "frame": "gun",
   "a": [
    0,
    -53,
    -355
   ],
   "b": [
    0,
    -9,
    -355
   ],
   "r": 32
  },
  {
   "name": "Neck",
   "frame": 38,
   "a": [
    -0.19542747437667046,
    0.195271956399206,
    34.18038211422478
   ],
   "b": [
    0.585822479177714,
    0.19527165247734155,
    39.64914125270115
   ],
   "r": 63
  },
  {
   "name": "Clavicle",
   "frame": 14,
   "a": [
    -0.58605845862181,
    2.9296719043756485,
    31.055326775290816
   ],
   "b": [
    -1.3673093037009698,
    8.789048559425375,
    31.05535129483593
   ],
   "r": 33
  },
  {
   "name": "Sleeve",
   "frame": 15,
   "a": [
    -1.3673093037009698,
    8.789048559425375,
    31.05535129483593
   ],
   "b": [
    -0.7813713488559767,
    16.40623676215891,
    30.860038539489594
   ],
   "r": 69
  },
  {
   "name": "Forearm",
   "frame": 16,
   "a": [
    -0.19543339401098353,
    24.023424964892442,
    30.664725784143258
   ],
   "b": [
    0.9152817525795233,
    36.63115381841112,
    30.768817413797066
   ],
   "r": 38
  },
  {
   "name": "Hand",
   "frame": 17,
   "a": [
    0.9152817525795233,
    36.63115381841112,
    30.768817413797066
   ],
   "b": [
    3.16287723989324,
    43.54710388068693,
    30.42267790098414
   ],
   "r": 45
  },
  {
   "name": "Clavicle",
   "frame": 41,
   "a": [
    -0.5860552002938636,
    -2.1484897669544725,
    31.05535974845703
   ],
   "b": [
    -1.7579372655675187,
    -8.007863374905712,
    30.664742225759316
   ],
   "r": 33
  },
  {
   "name": "Sleeve",
   "frame": 42,
   "a": [
    -1.7579372655675187,
    -8.007863374905712,
    30.664742225759316
   ],
   "b": [
    -2.148556573461666,
    -15.820361079046325,
    30.46942444237662
   ],
   "r": 69
  },
  {
   "name": "Forearm",
   "frame": 43,
   "a": [
    -2.5391758813558125,
    -23.63285878318694,
    30.274106658993922
   ],
   "b": [
    -2.077752298615325,
    -36.87766719230959,
    30.741461822355625
   ],
   "r": 38
  },
  {
   "name": "Hand",
   "frame": 44,
   "a": [
    -2.077752298615325,
    -36.87766719230959,
    30.741461822355625
   ],
   "b": [
    -0.45874325446714564,
    -43.643210321651125,
    30.336521927132896
   ],
   "r": 45
  },
  {
   "name": "Chest",
   "frame": 13,
   "a": [
    1.9975860807959032,
    -4.3929639962562765,
    28.943258472656044
   ],
   "b": [
    1.9975873805402782,
    4.78350690190094,
    28.94325887945823
   ],
   "r": 52
  },
  {
   "name": "Back",
   "frame": 13,
   "a": [
    -2.7082962407105287,
    -4.216492802424799,
    28.119729282460938
   ],
   "b": [
    -2.7082949909563214,
    4.6070369073417545,
    28.119729673616884
   ],
   "r": 46
  },
  {
   "name": "Comb",
   "frame": "gun",
   "a": [
    0,
    11,
    -393
   ],
   "b": [
    0,
    11,
    -230
   ],
   "r": 29
  },
  {
   "name": "Comb",
   "frame": "gun",
   "a": [
    0,
    22,
    -245
   ],
   "b": [
    0,
    22,
    -150
   ],
   "r": 31
  },
  {
   "name": "Comb",
   "frame": "gun",
   "a": [
    0,
    -25,
    -396
   ],
   "b": [
    0,
    -25,
    -270
   ],
   "r": 29
  },
  {
   "name": "Comb",
   "frame": "gun",
   "a": [
    0,
    38,
    -160
   ],
   "b": [
    0,
    38,
    -30
   ],
   "r": 32
  },
  {
   "name": "Grip",
   "frame": "gun",
   "a": [
    0,
    -116,
    -100
   ],
   "b": [
    0,
    8,
    -100
   ],
   "r": 33
  },
  {
   "name": "Grip",
   "frame": "gun",
   "a": [
    0,
    -116,
    -70
   ],
   "b": [
    0,
    8,
    -70
   ],
   "r": 33
  },
  {
   "name": "Grip",
   "frame": "gun",
   "a": [
    0,
    -116,
    -40
   ],
   "b": [
    0,
    8,
    -40
   ],
   "r": 33
  },
  {
   "name": "Stock edge",
   "frame": "gun",
   "a": [
    0,
    -49,
    -322
   ],
   "b": [
    0,
    -49,
    -180
   ],
   "r": 40
  },
  {
   "name": "Stock edge",
   "frame": "gun",
   "a": [
    0,
    36,
    -314
   ],
   "b": [
    0,
    36,
    -165
   ],
   "r": 40
  },
  {
   "name": "Stock edge",
   "frame": "gun",
   "a": [
    0,
    -25,
    -280
   ],
   "b": [
    0,
    -25,
    -174
   ],
   "r": 39
  },
  {
   "name": "Receiver",
   "frame": "gun",
   "a": [
    -19,
    -32,
    -9
   ],
   "b": [
    -19,
    0,
    -15
   ],
   "r": 14
  },
  {
   "name": "Heel",
   "frame": "gun",
   "a": [
    -22,
    -95,
    -405
   ],
   "b": [
    -22,
    4,
    -405
   ],
   "r": 25
  }
 ],
 "units": "m for bones, mm for proxy distances, skin-local for numeric frame endpoints",
 "groupScale": {
  "B": 0.18,
  "C": 0.66,
  "D": 1
 },
 "gownRadius": 43,
 "collarRadius": 17
};
