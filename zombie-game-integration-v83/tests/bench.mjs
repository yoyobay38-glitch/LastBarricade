import {performance} from 'node:perf_hooks';
import {fixture,catalog} from './fixture.mjs';
import {GameZombie} from '../GameZombie.js';
const asset=fixture();
for(const n of [1,5,10,20,40]){
 const crowd=Array.from({length:n},(_,i)=>new GameZombie(asset,catalog,{index:i}));
 const samples=[];
 for(let k=0;k<150;k++){
  const t=performance.now();
  for(const a of crowd)a.update(1/60,2);
  if(k>=30)samples.push(performance.now()-t);
 }
 samples.sort((a,b)=>a-b);
 console.log(n,samples[60].toFixed(3),samples[114].toFixed(3));
 crowd.forEach(a=>a.dispose());
}
