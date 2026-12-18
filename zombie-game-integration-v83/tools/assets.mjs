// Narrow V2 reader. No re-export through a scene graph or edits to HTML.
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {seams} from '../Seams.js';
const catalog = JSON.parse(readFileSync(new URL('../Zombie_Animation_Catalog.json',import.meta.url)));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const clips = catalog.clips.map(c=>c.name).filter(n=>
  /^IP_(Run_Front|Sprint_Front|Hit_.+|Ground_0[12]|GetUp_01|Idle_01|Leftt?Attack.*|RightAttack.*)$|^LB_(Collapse|Crawl_.+)$/.test(n));
export function embedded(bytes) {
  const text=bytes.toString('latin1'), results=[];
  // Include data URLs and long raw string literals, also those split across lines.
  const pattern=/(?:;base64,|["'`])([a-zA-Z0-9+/=\r\n]{64,})/g;
  for(const match of text.matchAll(pattern)) {
    const raw=match[1], decoded=Buffer.from(raw,'base64');
    results.push({size:decoded.length,raw:hash(raw),sha256:hash(decoded)});
  }
  assert(results.length,'Не обнаружены встроенные ресурсы HTML');
  return results;
}
export function read(buf) {
  assert.equal(buf.toString('ascii',0,4),'glTF');
  assert.equal(buf.readUInt32LE(4),2);
  assert.equal(buf.readUInt32LE(8),buf.length);
  const end=20+buf.readUInt32LE(12);
  assert.equal(buf.toString('ascii',16,20),'JSON');
  assert.equal(buf.toString('ascii',end+4,end+8),'BIN\0');
  const doc=JSON.parse(buf.toString('utf8',20,end)),bin=buf.subarray(end+8);
  assert.equal(buf.readUInt32LE(end),bin.length);
  assert.equal(doc.buffers.length,1);
  assert(!doc.buffers[0].uri && bin.length-doc.buffers[0].byteLength>=0 && bin.length-doc.buffers[0].byteLength<=3);
  for(const v of doc.bufferViews) assert(v.buffer===0&&(v.byteOffset??0)>=0&&(v.byteOffset??0)+v.byteLength<=doc.buffers[0].byteLength);
  return {doc,bin};
}
export function encode(doc,bin) {
  const meta=Buffer.from(JSON.stringify(doc)),n=(meta.length+3)&~3,m=(bin.length+3)&~3;
  const out=Buffer.alloc(28+n+m);
  out.write('glTF');out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8);
  out.writeUInt32LE(n,12);out.write('JSON',16);out.fill(32,20,20+n);meta.copy(out,20);
  out.writeUInt32LE(m,20+n);out.write('BIN\0',24+n);bin.copy(out,28+n);
  return out;
}
const slice=(g,i)=>{
  const v=g.doc.bufferViews[i],p=v.byteOffset??0;
  return g.bin.subarray(p,p+v.byteLength);
};
// Keep all non-animation data in original order, including metadata and embedded images.
export function select(g,names) {
  const d=structuredClone(g.doc),a=new Set(),v=new Set();
  assert(!d.extensionsUsed?.length && !d.accessors.some(x=>x.sparse),'Ожидается формат V2 без расширений и sparse');
  const required=new Set(names);
  d.animations=d.animations.filter(x=>required.delete(x.name));
  assert.equal(required.size,0,'Нет клипов '+[...required].join(', '));
  for(const m of d.meshes)for(const p of m.primitives){
    assert(!p.targets); a.add(p.indices);Object.values(p.attributes).forEach(i=>a.add(i));
  }
  for(const s of d.skins)a.add(s.inverseBindMatrices);
  for(const c of d.animations)for(const s of c.samplers){a.add(s.input);a.add(s.output);}
  for(const i of a)v.add(d.accessors[i].bufferView);
  for(const image of d.images){assert(!image.uri);v.add(image.bufferView);}
  const compact=(items,used)=>{
    const remap=new Map(),out=[];
    items.forEach((x,i)=>{if(used.has(i)){remap.set(i,out.length);out.push(x);}});
    return [out,i=>{assert(remap.has(i));return remap.get(i);}];
  };
  const [acc,ai]=compact(d.accessors,a),[views,vi]=compact(d.bufferViews,v);
  const chunks=[];let offset=0;
  d.bufferViews.forEach((view,i)=>{
    if(!v.has(i))return;
    const bytes=slice(g,i),pad=Buffer.alloc((-bytes.length)&3);
    view.byteOffset=offset;chunks.push(bytes,pad);offset+=bytes.length+pad.length;
  });
  for(const x of acc)x.bufferView=vi(x.bufferView);
  for(const x of d.images)x.bufferView=vi(x.bufferView);
  for(const x of d.skins)x.inverseBindMatrices=ai(x.inverseBindMatrices);
  for(const m of d.meshes)for(const p of m.primitives){
    p.indices=ai(p.indices);
    for(const k of Object.keys(p.attributes))p.attributes[k]=ai(p.attributes[k]);
  }
  for(const c of d.animations)for(const s of c.samplers){s.input=ai(s.input);s.output=ai(s.output);}
  d.accessors=acc;d.bufferViews=views;d.buffers[0].byteLength=offset;
  return encode(d,Buffer.concat(chunks));
}
export function manifest(g) {
  const d=g.doc,access=i=>{
    const {bufferView,...meta}=d.accessors[i],{byteOffset,...view}=d.bufferViews[bufferView];
    return {meta,view,sha256:hash(slice(g,bufferView))};
  };
  const {animations,accessors,bufferViews,buffers,images,meshes,skins,...scene}=d;
  return {scene,images:images.map(({bufferView,...x})=>({...x,sha256:hash(slice(g,bufferView))})),
    skins:skins.map(s=>({...s,inverseBindMatrices:access(s.inverseBindMatrices)})),
    meshes:meshes.map(m=>({...m,primitives:m.primitives.map(p=>({...p,indices:access(p.indices),
      attributes:Object.fromEntries(Object.entries(p.attributes).map(([k,i])=>[k,access(i)]))}))}))};
}
export function validate(g) {
  const d=g.doc;
  assert.equal(d.skins[0].joints.length,catalog.bones);
  let vertices=0,triangles=0;
  const regions=new Map();
  for(const node of d.nodes.filter(n=>n.mesh!=null)){
    const prim=d.meshes[node.mesh].primitives;
    assert.equal(prim.length,1);
    const p=prim[0],a=d.accessors[p.indices],n=d.accessors[p.attributes.POSITION].count;
    for(const k of ['POSITION','NORMAL','TANGENT','TEXCOORD_0','JOINTS_0','WEIGHTS_0'])assert.equal(d.accessors[p.attributes[k]].count,n,k);
    assert.equal(a.componentType,5123);
    assert(!d.bufferViews[a.bufferView].byteStride);
    const data=slice(g,a.bufferView),indices=new Uint16Array(data.buffer,data.byteOffset+(a.byteOffset??0),a.count);
    let start=0;
    for(const part of node.extras.parts){
      assert(part.start===start&&part.count>0&&part.count%3===0);
      const used=new Set(indices.subarray(start,start+part.count));
      for(const i of used)assert(i<n,'Индекс вне сетки '+node.name);
      const key=node.name+'/'+part.part;
      if(!regions.has(key))regions.set(key,new Set());
      for(const i of used)regions.get(key).add(i);
      start+=part.count;
    }
    assert.equal(start,a.count);vertices+=n;triangles+=a.count/3;
  }
  for(const [key,seam] of Object.entries(seams)){
    const parent=key.startsWith('fore')?key.slice(4):'core';
    for(const [side,part] of [['body',parent],['piece',key]])for(const i of seam[side])
      assert(regions.get(seam.mesh+'/'+part)?.has(i),key+' '+side+' '+i);
  }
  assert.equal(vertices,catalog.vertices);assert.equal(triangles,catalog.triangles);
  return {vertices,triangles,animations:d.animations.length};
}
function run([mode,src,dest]) {
  const raw=readFileSync(src);
  if(mode==='html'){
    const list=embedded(raw);
    if(dest)assert.deepEqual(embedded(readFileSync(dest)),list);
    return {sha256:hash(raw),embedded:list};
  }
  const g=read(raw),stats=validate(g);
  if(mode==='inspect')return {...stats,sha256:hash(raw),manifest:manifest(g)};
  assert(['compare','build'].includes(mode));
  const data=mode==='build'?select(g,clips):readFileSync(dest),game=read(data);
  const result=validate(game);
  assert.deepEqual(manifest(game),manifest(g),'Различаются геометрия, материалы, скелет или метаданные');
  if(mode==='build')writeFileSync(dest,data,{flag:'wx'});
  return {source:hash(raw),game:hash(data),stats,result,clips:game.doc.animations.map(x=>x.name)};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  console.log(JSON.stringify(run(process.argv.slice(2)),null,2));
