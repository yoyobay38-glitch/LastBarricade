import * as T from 'three';
import {fixture} from './fixture.mjs';
export function error(bodyParts){
 const model=fixture().scene,root=new T.Group();root.add(model);
 const parts=bodyParts(model);
 root.updateMatrixWorld(true);
 root.position.set(3,0,-4);model.position.x=2;model.rotation.y=.7;
 root.updateMatrixWorld(true);
 const src=model.getObjectByName('Z_Body');
 const expected=src.getVertexPosition(24,new T.Vector3()).applyMatrix4(src.matrixWorld);
 root.position.x-=1;root.updateMatrixWorld(true);root.position.x+=1;
 const piece=parts.detach('head');piece.updateMatrixWorld(true);
 const v=piece.children[0];
 return v.getVertexPosition(0,new T.Vector3()).applyMatrix4(v.matrixWorld).distanceTo(expected);
}
