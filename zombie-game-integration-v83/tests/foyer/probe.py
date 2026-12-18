from harness import *
folder=sys.argv[1]
with sync_playwright() as p:
 b,page,q=launch(p,folder,672,378)
 setup(q)
 print(q("""for(let i=0;i<4;i++){let z=mkZ(false);z.root.position.set([-.85,.5,1.7,-1.65][i],0,[-2.3,-3.5,-4.5,-5][i]);z.sp=1.8;Z.push(z);v8Sync(z,0);}frame();
 window.getLum=()=>{let target=comp.writeBuffer,w=target.width,h=target.height,buf=new Uint16Array(w*h*4),ar=[];
 ren.readRenderTargetPixels(target,0,0,w,h,buf);for(let i=0;i<buf.length;i+=4)ar.push(T.DataUtils.fromHalfFloat(buf[i+1]));ar.sort((a,b)=>a-b);return [target.texture.colorSpace,ar.filter(x=>!Number.isFinite(x)).length,...[.1,.5,.9,.95,.99].map(k=>ar[Math.floor(k*ar.length)])]};
 window.maps=[];Z[0].v8.model.traverse(o=>{if(o.isSkinnedMesh){let m=o.material;maps.push([o.name,m.map?.colorSpace,m.normalMap?.colorSpace,m.roughnessMap?.colorSpace,m.alphaTest,m.transparent,maps.length&&o.skeleton===Z[1].v8.model.getObjectByName(o.name).skeleton,ren.properties.get(m).toneMapping]);}});
 [getLum(),maps,ren.outputColorSpace,ren.toneMapping,ren.toneMappingExposure,ren.getContext().getError()]"""))
 print(q("""window.checks={total:0,bad:[]};window.observe=o=>{if(!o.material?.map)return;o.onAfterRender=()=>{let gl=ren.getContext(),p=gl.getParameter(gl.CURRENT_PROGRAM),active=gl.getParameter(gl.ACTIVE_TEXTURE);for(let name of ['map','normalMap','metalnessMap','aoMap','roughnessMap','boneTexture']){let u=gl.getUniformLocation(p,name);if(!u)continue;let unit=gl.getUniform(p,u);gl.activeTexture(gl.TEXTURE0+unit);let actual=gl.getParameter(gl.TEXTURE_BINDING_2D),expected=ren.properties.get(name==='boneTexture'?o.skeleton.boneTexture:o.material[name]).__webglTexture;checks.total++;if(actual!==expected)checks.bad.push([name,o.name,unit]);}gl.activeTexture(active);};};for(let z of Z)z.v8.model.traverse(observe);
 window.frags=[];for(let key of ['head','forearm_l','arm_l','leg_l','arm_r','leg_r']){let f=Z[0].v8.detach(key);f.traverse(observe);frags.push(f);scene.add(f);}
 for(let i=0;i<10;i++){for(let [j,f] of frags.entries())f.position.z=-((i+2*j)%9);comp.render(.016);}
 [checks.total,checks.bad.length,checks.bad.slice(0,10)]"""))
 b.close()
