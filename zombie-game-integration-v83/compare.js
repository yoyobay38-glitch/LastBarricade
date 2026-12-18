// Compare decoded surfaces, material descriptors and embedded images.
// Return only the first mismatch in each attribute for a compact report.
export function compareAssets(original,game){
 const errors=[],ref=original.scene,other=game.scene;
 const check=(ok,name)=>{if(!ok)errors.push(name);};
 const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
 const equalJson=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 for(const key of ['materials','textures','samplers'])
   check(equalJson(original.parser.json[key],game.parser.json[key]),key);
 const names=new Set();
 ref.traverse(o=>{
   if(!o.isSkinnedMesh)return;
   names.add(o.name);
   const candidate=other.getObjectByName(o.name);
   if(!candidate?.isSkinnedMesh){errors.push(o.name+' отсутствует');return;}
   const g=o.geometry,h=candidate.geometry;
   check(equalJson(o.userData.parts,candidate.userData.parts),o.name+' parts');
   check(equal(g.index.array,h.index?.array??[]),o.name+' indices');
   check(o.material.name===candidate.material.name,o.name+' material');
   for(const [name,a] of Object.entries(g.attributes)){
     const b=h.attributes[name];
     check(b&&a.itemSize===b.itemSize&&a.normalized===b.normalized&&equal(a.array,b.array),o.name+' '+name);
   }
   for(const [i,b] of o.skeleton.bones.entries()){
     if(b.name!==candidate.skeleton.bones[i]?.name||!o.skeleton.boneInverses[i].equals(candidate.skeleton.boneInverses[i])){
       errors.push(o.name+' bind '+b.name);break;
     }
   }
 });
 other.traverse(o=>{if(o.isSkinnedMesh&&!names.has(o.name))errors.push('дополнительная сетка '+o.name);});
 return errors;
}
export async function compareImages(original,game){
 const errors=[];
 const images=a=>a.parser.json.images??[];
 const list=images(original);
 if(list.length!==images(game).length)return ['число изображений'];
 for(let i=0;i<list.length;i++){
   const bytes=async a=>new Uint8Array(await a.parser.getDependency('bufferView',images(a)[i].bufferView));
   const left=await bytes(original),right=await bytes(game);
   if(left.length!==right.length||!left.every((x,j)=>x===right[j]))errors.push('текстура '+i);
 }
 return errors;
}
