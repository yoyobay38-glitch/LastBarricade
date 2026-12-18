import {test} from 'node:test';
import assert from 'node:assert/strict';
import {read,encode,manifest,select,embedded} from '../tools/assets.mjs';
test('interleaved views and shifted references',()=>{
  const d={buffers:[{byteLength:32}],bufferViews:Array.from({length:8},(_,i)=>({buffer:0,byteOffset:i*4,byteLength:4})),
    accessors:[0,1,2,3,4,5,6].map(bufferView=>({bufferView})),images:[{bufferView:7}],skins:[{inverseBindMatrices:4}],
    meshes:[{primitives:[{indices:2,attributes:{POSITION:3}}]}],nodes:[{extras:{parts:[{start:0,count:3}]}}],
    animations:['remove','keep'].map((name,i)=>({name,samplers:[{input:i*5,output:i*5+1}]}))};
  const src=read(encode(d,Buffer.from(Array.from({length:32},(_,i)=>i))));
  const out=read(select(src,['keep']));
  assert.deepEqual(manifest(out),manifest(src));assert.equal(out.bin.length,24);
  assert.deepEqual(out.doc.animations[0].samplers,[{input:3,output:4}]);
  assert.throws(()=>select(src,['missing']));
  out.bin[0]^=1;assert.notDeepEqual(manifest(out),manifest(src));
});
test('embedded HTML hashes detect a single changed byte',()=>{
  const data='A'.repeat(120);
  const html=x=>Buffer.from('<img src="data:image/png;base64,'+data+x+'AAA"><script>let a="'+data+'"</script>');
  assert.equal(embedded(html('A')).length,2);assert.notDeepEqual(embedded(html('A')),embedded(html('B')));
});
