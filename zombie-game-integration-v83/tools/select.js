function assert(ok,why='Неподдерживаемая структура V2'){if(!ok)throw Error(why);}
assert.equal=(a,b,why)=>assert(a===b,why);
export const gameClips = catalog => catalog.clips.map(c=>c.name).filter(n=>
  /^IP_(Run_Front|Sprint_Front|Hit_.+|Ground_0[12]|GetUp_01|Idle_01|Leftt?Attack.*|RightAttack.*)$|^LB_(Collapse|Crawl_.+)$/.test(n));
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
  for(const image of d.images??[]){assert(!image.uri);v.add(image.bufferView);}
  const compact=(items,used)=>{
    const remap=new Map(),out=[];
    items.forEach((x,i)=>{if(used.has(i)){remap.set(i,out.length);out.push(x);}});
    return [out,i=>{assert(remap.has(i));return remap.get(i);}];
  };
  const [acc,ai]=compact(d.accessors,a),[views,vi]=compact(d.bufferViews,v);
  const chunks=[];let offset=0;
  d.bufferViews.forEach((view,i)=>{
    if(!v.has(i))return;
    const start=view.byteOffset??0;
    const bytes=g.bin.subarray(start,start+view.byteLength),pad=new Uint8Array((-bytes.length)&3);
    assert(bytes.length===view.byteLength,'Повреждён bufferView '+i);
    view.byteOffset=offset;chunks.push(bytes,pad);offset+=bytes.length+pad.length;
  });
  for(const x of acc)x.bufferView=vi(x.bufferView);
  for(const x of d.images??[])x.bufferView=vi(x.bufferView);
  for(const x of d.skins)x.inverseBindMatrices=ai(x.inverseBindMatrices);
  for(const m of d.meshes)for(const p of m.primitives){
    p.indices=ai(p.indices);
    for(const k of Object.keys(p.attributes))p.attributes[k]=ai(p.attributes[k]);
  }
  for(const c of d.animations)for(const s of c.samplers){s.input=ai(s.input);s.output=ai(s.output);}
  d.accessors=acc;d.bufferViews=views;d.buffers[0].byteLength=offset;
  const bin=new Uint8Array(offset);
  let cursor=0;
  for(const chunk of chunks){bin.set(chunk,cursor);cursor+=chunk.length;}
  const metadata=new TextEncoder().encode(JSON.stringify(d));
  const n=(metadata.length+3)&~3,raw=new Uint8Array(28+n+bin.length);
  const fields=new DataView(raw.buffer);
  for(const [at,value] of [[0,0x46546c67],[4,2],[8,raw.length],[12,n],[16,0x4e4f534a],[20+n,bin.length],[24+n,0x004e4942]])
    fields.setUint32(at,value,true);
  raw.fill(32,20,20+n);raw.set(metadata,20);raw.set(bin,28+n);
  return raw;
}
