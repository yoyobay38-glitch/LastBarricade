// Unit-test fixture only. Bone positions from the repository's FBX audit.
// Boxes and two-key tracks do not represent the visual asset or its gait.
import * as T from 'three';
import audit from '../../zombie-animation-lab/FBX_Audit.json' with {type:'json'};
import catalog from '../Zombie_Animation_Catalog.json' with {type:'json'};
export {catalog};
export function fixture(){
 const scene=new T.Group(), map={},positions={},bones=[];
 for(const [name,[parent,[x,y,z]]] of Object.entries(audit.BodyParts.bones)){
   const b=map[name]=new T.Bone(); b.name=name;bones.push(b);
   positions[name]=new T.Vector3(x,z,-y);
   b.position.copy(positions[name]);
   if(parent)b.position.sub(positions[parent]);
   (map[parent]||scene).add(b);
 }
 scene.updateMatrixWorld(true);
 const skin=new T.Skeleton(bones);
 const tex=new T.DataTexture(new Uint8Array([190,140,98,255]),1,1);
 tex.needsUpdate=true;
 const mat=new T.MeshStandardMaterial({map:tex});
 const parts=[],indices=[],pos=[],uv=[],joints=[],weights=[],normals=[];
 for(const [part,name] of Object.entries({core:'spine_02',head:'head',arm_l:'upperarm_l',arm_r:'upperarm_r',forearm_l:'lowerarm_l',forearm_r:'lowerarm_r',leg_l:'calf_l',leg_r:'calf_r'})){
   const box=new T.BoxGeometry(.14,.14,.14);box.translate(...positions[name].toArray());
   parts.push({part,name,start:indices.length,count:box.index.count});
   for(const i of box.index.array)indices.push(pos.length/3+i);
   pos.push(...box.attributes.position.array);uv.push(...box.attributes.uv.array);normals.push(...box.attributes.normal.array);
   for(let i=0;i<box.attributes.position.count;i++){joints.push(bones.indexOf(map[name]),0,0,0);weights.push(1,0,0,0);}
 }
 const g=new T.BufferGeometry();g.setIndex(indices);
 for(const [key,data,size] of [['position',pos,3],['uv',uv,2],['normal',normals,3],['skinWeight',weights,4]])g.setAttribute(key,new T.Float32BufferAttribute(data,size));
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
 const mesh=new T.SkinnedMesh(g,mat);mesh.name='Z_Body';mesh.userData.parts=parts;mesh.bind(skin);scene.add(mesh);
 const animations=catalog.clips.map(({name,duration},i)=>new T.AnimationClip(name,duration,[
   new T.NumberKeyframeTrack('spine_03.rotation[z]',[0,duration/2,duration],[0,(i%5+1)*.08,0])
 ]));
 return {scene,animations};
}
