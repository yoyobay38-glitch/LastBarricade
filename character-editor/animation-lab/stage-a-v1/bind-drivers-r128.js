import * as T from 'three';
import {createCorrectives} from './corrective-driver.js';
// Apply all active morphs on a separate render buffer, avoiding the r128 hardware limit.
// GLB attributes, weights and metadata are retained for re-use by other renderers.
export function bindDrivers(g){
 const desc=g.parser.json.meshes.find(m=>m.extras?.lbDrivers)?.extras?.lbDrivers;
 if(!desc)return null;
 let body;g.scene.traverse(o=>{if(o.isSkinnedMesh&&o.morphTargetDictionary?.[desc[0].shape]!==undefined)body=o});
 if(!body)throw Error('Не найдена сетка для lbDrivers');
 const baked=g.animations.some(c=>c.tracks.some(t=>t.name.endsWith('.morphTargetInfluences')));
 if(baked)return null;
 body.userData.lbDrivers=desc;
 const update=createCorrectives(g.scene),basis=body.geometry,render=new T.BufferGeometry();
 render.setIndex(basis.index);for(const [k,v]of Object.entries(basis.attributes))render.setAttribute(k,v);
 const channels=[];
 for(const attr of ['position','normal']){
  const src=basis.attributes[attr],morph=basis.morphAttributes[attr];if(!morph)continue;
  const dst=src.clone().setUsage(T.DynamicDrawUsage);render.setAttribute(attr,dst);
  const sparse=morph.map(m=>{
   const ids=[],ds=[];
   for(let i=0;i<m.array.length;i++){const val=m.array[i]-(basis.morphTargetsRelative?0:src.array[i]);if(val!==0){ids.push(i);ds.push(val)}}
   return [new Uint32Array(ids),new Float32Array(ds)]
  });
  channels.push({src,dst,sparse});
 }
 body.geometry=render;body.material.morphNormals=false;body.material.morphTargets=false;body.material.needsUpdate=true;
 return enabled=>{
  if(enabled)update();else body.morphTargetInfluences.fill(0);
  for(const {src,dst,sparse}of channels){
   const a=dst.array;a.set(src.array);
   for(let i=0;i<sparse.length;i++){
    const w=body.morphTargetInfluences[i];if(!w)continue;
    const [ids,d]=sparse[i];for(let j=0;j<ids.length;j++)a[ids[j]]+=w*d[j];
   }
   dst.needsUpdate=true
  }
  return desc.map(d=>[d.shape,body.morphTargetInfluences[body.morphTargetDictionary[d.shape]]])
 }
}
