// Reconcile the 71 motion GLB and 15 clip game GLB. Preserve all non-motion views.
import {read,encode,validate,manifest,select} from './assets.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {gameClips} from './select.js';
const [full,small,output]=process.argv.slice(2);
const catalog=JSON.parse(readFileSync(new URL('../Zombie_Animation_Catalog.json',import.meta.url)));
const src=read(readFileSync(full)),game=read(readFileSync(small));
assert.deepEqual(manifest(src),manifest(game));
const a=src.doc,b=game.doc,offset=src.bin.length;
const bytes=(g,i)=>{
 const x=g.doc.accessors[i],v=g.doc.bufferViews[x.bufferView],start=v.byteOffset??0;
 return g.bin.subarray(start,start+v.byteLength);
};
function verify(g,clip,h,target){
 assert.deepEqual(clip.channels,target.channels);
 assert.equal(clip.samplers.length,target.samplers.length);
 clip.samplers.forEach((s,i)=>{
  for(const key of ['input','output']){
   const j=s[key],k=target.samplers[i][key];
   assert.deepEqual(bytes(g,j),bytes(h,k));
   assert.deepEqual({...g.doc.accessors[j],bufferView:0},{...h.doc.accessors[k],bufferView:0});
  }
 });
}
const refs=new Map();
function copy(i){
 if(!refs.has(i)){
  const x=b.accessors[i],v=b.bufferViews[x.bufferView];
  const bufferView=a.bufferViews.push({...v,byteOffset:offset+(v.byteOffset??0)})-1;
  refs.set(i,a.accessors.push({...x,bufferView})-1);
 }
 return refs.get(i);
}
for(const clip of b.animations){
 const original=a.animations.find(c=>c.name===clip.name);
 if(original){verify(src,original,game,clip);continue;}
 assert(clip.name.startsWith('LB_'));
 a.animations.push({...clip,samplers:clip.samplers.map(s=>({...s,input:copy(s.input),output:copy(s.output)}))});
}
const merged={doc:a,bin:Buffer.concat([src.bin,game.bin])};
a.buffers[0].byteLength=merged.bin.length;
const names=catalog.clips.map(x=>x.name);
assert.equal(names.length,84);
const all=select(merged,names),playable=select(merged,gameClips(catalog));
for(const [name,buf] of [['Zombie_V2_84.glb',all],['Zombie_Game_37.glb',playable]]){
 const out=read(buf);
 assert.deepEqual(manifest(out),manifest(game));
 for(const c of out.doc.animations)verify(merged,a.animations.find(x=>x.name===c.name),out,c);
 console.log(name,validate(out),createHash('sha256').update(buf).digest('hex'));
 writeFileSync(output+'/'+name,buf,{flag:'wx'});
}
