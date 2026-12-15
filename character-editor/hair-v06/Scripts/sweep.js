const lights=scene.children.filter(g=>g.isLight).map(l=>[l,l.intensity,l.color.clone()])
const prepare=k=>{
 const cut=k==='section'||k==='sectionBase'||k==='insideOnly'
 r.localClippingEnabled=cut
 if(k==='sectionBase')k='base'
 scene.background=k==='light'?new T.Color(0xe4e5e9):bg
 const colors={outline:0xffffff,white:0xffffff,black:0,grey:0x888888,colored:0x588392}
 if(k in colors)scene.background=new T.Color(colors[k])
 scene.environmentIntensity=k==='day'?.63:.4
 lights.forEach(([l,p,c],i)=>{l.intensity=p*(k==='rim'?(i===3?3:.27):k==='bright'?2:k==='day'?1.4:1);l.color.copy(c);if(k==='day')l.color.set(0xfffaf3)})
 if(k==='dim'||k==='soft'){scene.environmentIntensity=k==='dim'?.08:.72;for(const [l,p] of lights)l.intensity=p*(k==='dim'?.18:.65)}
 for(const {o,m,hair,idx} of objects){
  o.visible=true
  if(!hair){
   if(k==='outline'){o.visible=false;continue}
   if(k==='insideOnly'){o.visible=false;continue}
   if(cut){
    o.material=m.clone()
    o.material.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),-.857)]
   }else o.material=m
   continue
  }
  if(o.material!==m&&o.material!==countMat)o.material.dispose()
  const a=o.material=m.clone(),ii=o.geometry.index
  ii.array.set(idx);ii.needsUpdate=true
  const cap=m.name==='Root shadow',base=m.name.includes('Ground')||(!objects.some(j=>j.m.name.includes('Ground'))&&o===objects.find(j=>j.hair&&j.m.name.includes('Locks'))?.o),detail=m.name.includes('Veil')||m.name.includes('Single')
  if(window.plan&&window.plan.some(c=>c.zone===k)&&!cap){
   const all=objects.filter(o=>o.hair&&o.m.name!=='Root shadow')
   const num=all.findIndex(j=>j.o===o)
   const layer=all.length===5?[4,0,1,2,3][num]:num
   let start=0
   for(const c of window.plan.filter(c=>c.layer===layer)){
    const count=(c.n-1)*(c.cols-1)*6
    if(c.zone===k)ii.array.fill(0,start,start+count)
    start+=count
   }
   if(start!==idx.length)throw Error('wrong layer '+layer)
  }
  if(k==='coverage'&&a.alphaTest)a.alphaToCoverage=true
  if(k==='noFibres'&&m.name.includes('Single'))o.visible=false
  if(k==='noBase'&&base)o.visible=false
  if(k==='pm'&&a.transparent)a.premultipliedAlpha=true
  if((k==='noMip'||k==='linear')&&a.map){a.map=a.map.clone();a.map.minFilter=k==='noMip'?T.NearestFilter:T.LinearFilter;a.map.needsUpdate=true}
  if(k==='cap')o.visible=cap
  if(k==='base')o.visible=cap||base
  if(k==='cards')o.visible=base
  if(k==='detail')o.visible=detail
  if(k==='main')o.visible=!detail&&!cap&&!base
  if(k==='noCap')o.visible=!cap
  if(k==='noDetail')o.visible=!detail
  if(k==='bald')o.visible=false
  if(k==='cull')a.side=T.FrontSide
  if(k==='two')a.side=T.DoubleSide
  if(k==='noAniso')a.anisotropy=0
  if(k==='noSpec')a.specularIntensity=1
  if(k==='normalOff')a.normalMap=null
  if(k==='wDepth')a.depthWrite=true
  if(k==='reverse')for(let i=0,j=idx.length-3;i<idx.length;i+=3,j-=3)ii.array.set(idx.subarray(j,j+3),i)
  if(['solid','mask','blend','lowmask'].includes(k)&&m.map){a.transparent=k==='blend';a.depthWrite=!a.transparent;a.alphaTest=k==='mask'?.49:k==='lowmask'?.17:0}
 }
}
function setup5(k,w,h){
 prepare(k)
 r.setSize(w,h)
 cam.aspect=w/h;cam.near=k==='clip'?.05:.001;cam.updateProjectionMatrix()
}
function rotate5(yaw,elev,d,y,z=0,x=0){
 const a=yaw*Math.PI/180,b=elev*Math.PI/180
 cam.position.set(x+d*Math.sin(a)*Math.cos(b),y+d*Math.sin(b),z+d*Math.cos(a)*Math.cos(b))
 cam.lookAt(x,y,z);r.render(scene,cam)
}
window.inspect5=(yaw=0,elev=0,d=.47,y=.894,z=0,x=0,k='all')=>{
 setup5(k,608,700);rotate5(yaw,elev,d,y,z,x)
 return {data:r.domElement.toDataURL(),calls:r.info.render.calls,triangles:r.info.render.triangles,yaw,elev,d,y,z,x,k}
}
window.info.maps=objects.filter(j=>j.hair).map(({m})=>({name:m.name,normal:!!m.normalMap,alpha:m.alphaTest,depthWrite:m.depthWrite,double:m.side===T.DoubleSide,spec:m.specularIntensity,aniso:m.anisotropy,flow:!!m.anisotropyMap,linear:m.map?.colorSpace,rough:m.roughness}))
window.grid5=(mode)=>{
 const w=168,h=180,cv=document.createElement('canvas')
 cv.width=w*8;cv.height=h*11
 const ctx=cv.getContext('2d')
 setup5(mode,w,h)
 const eyes=mode==='near',far=mode==='game'
 for(let i=0;i<11;i++)for(let j=0;j<8;j++){
  rotate5(j*45,75-15*i,eyes?.315:far?1.16:.454,eyes?.952:far?.803:.909,-.008)
  ctx.drawImage(r.domElement,w*j,h*i)
 }
 return {data:cv.toDataURL(),count:88}
}
window.motion5=()=>{
 const W=320,H=368,buf=new Uint8Array(W*H*4)
 setup5('all',W,H)
 const read=()=>gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,buf)
 const diffs=[],times=[],angles=[],meanDelta=[],bg=gl.getParameter(gl.COLOR_CLEAR_VALUE)
 let last
 for(let i=-6;i<180;i++){
  const t=performance.now()
  rotate5(i*2,12*Math.sin(i*Math.PI/90),.55,.91)
  read()
  if(i>=0){times.push(performance.now()-t);angles.push(2*i)}
  if(i>=0&&last){let s=0;for(let j=0;j<buf.length;j+=4)s+=Math.abs(last[j]-buf[j]);meanDelta.push(s/W/H)}
  last=buf.slice()
 }
 for(const v of [0,76,151,207,304]){
  let old
  for(let i=0;i<9;i++){
   rotate5(v+i*.22,0,.86,.898);read()
   if(old){let n=0,s=0
    for(let j=0;j<buf.length;j+=4){
     const u=Math.max(...[0,1,2].map(k=>Math.abs(old[j+k]-buf[j+k])));if(u>12)n++;s+=u
    }
    diffs.push([v,i,n,s/W/H])
   }
   old=buf.slice()
  }
 }
 const sorted=times.slice().sort((a,b)=>a-b)
 return {times,angles,diffs,meanDelta,median:sorted[90],p95:sorted[171]}
}
const savedPos=lights[1][0].position.clone()
window.film=(kind)=>{
 const w=336,h=376,cv=document.createElement('canvas'),N=48
 cv.width=w*8;cv.height=h*6;const ctx=cv.getContext('2d')
 setup5('all',w,h)
 const key=lights[1][0]
 for(let i=0;i<N;i++){
  const t=i/N
  if(kind==='lamp'){
   const a=t*Math.PI*2
   key.position.set(Math.sin(a),.33,Math.cos(a));key.intensity=t>.45&&t<.67?.15:3.1
   rotate5(155,2,.413,.899,-.01)
  }else if(kind==='slow')rotate5(148+20*t,-5,.334,.873,-.027)
  else if(kind==='orbit')rotate5(t*360,11*Math.cos(6.283*t),.47,.895)
  else if(kind==='zoom')rotate5(22,4,.598+.37*Math.cos(6.283*t),.92)
  else rotate5(141+70*t,7,1.08,.82)
  ctx.drawImage(r.domElement,w*(i%8),h*Math.floor(i/8))
 }
 key.position.copy(savedPos);key.intensity=lights[1][1]
 return cv.toDataURL('image/webp',.957)
}
window.temporal=(kind)=>{
 const w=352,h=368
 setup5(kind,w,h)
 for(const {o,m,hair} of objects){
  if(!hair)o.visible=false
  else{
   if(kind==='diffuse')o.material.specularIntensity=0
   if(kind==='noTransparent'&&m.transparent)o.visible=false
   if(kind==='meshonly')o.material=new T.MeshBasicMaterial({side:m.side,color:0x1b222a})
  }
 }
 const buf=new Uint8Array(w*h*4)
 const series=[]
 let f0,f1
 for(const a of [0,70,158,192,273]){
  let e1=0,e2=0,n=0
  for(let i=0;i<19;i++){
   rotate5(a+i*.093,0,.49,.897)
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf)
   if(i>=2)for(let j=1;j<buf.length;j+=4){
    const t=Math.abs(buf[j]+f0[j]-2*f1[j]);e2+=t;e1+=Math.abs(buf[j]-f1[j]);if(t>16)n++
   }
   f0=f1;f1=buf.slice()
  }
  series.push([a,e1/(17*w*h),e2/(17*w*h),n/17])
 }
 return series
}
