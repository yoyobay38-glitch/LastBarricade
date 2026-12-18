import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {fixture} from './fixture.mjs';
import {writeFileSync} from 'node:fs';
import {QuaternionKeyframeTrack} from 'three';
globalThis.FileReader=class {
 async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend();}
};
const {scene,animations}=fixture();
scene.getObjectByName('Z_Body').material.map=null;
for(const a of animations)a.tracks=[new QuaternionKeyframeTrack('spine_03.quaternion',[0,a.duration],[0,0,0,1,0,0,.6,.8])];
const data=await new GLTFExporter().parseAsync(scene,{animations,binary:true});
writeFileSync(process.argv[2],new Uint8Array(data));
