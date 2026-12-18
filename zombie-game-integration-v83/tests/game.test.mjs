import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture,catalog} from './fixture.mjs';
import {GameZombie,runs} from '../GameZombie.js';
import {hits,crawlFor} from '../Zombie_Integration.js';
const src=fixture();
const make=index=>new GameZombie(src,catalog,{index});
test('40 phases and tempo, measured distance and gait switch',()=>{
 const actors=Array.from({length:40},(_,i)=>make(i));
 assert.equal(new Set(actors.map(a=>a.current.time)).size,40);
 assert.equal(new Set(actors.map(a=>a.rate)).size,40);
 for(const a of actors){
  for(const [run,name] of Object.entries(runs)){
   const phase=a.current.time/a.current.getClip().duration;
   a.switchRun(run);assert.equal(a.name,name);
   assert(Math.abs(phase-a.current.time/a.current.getClip().duration)<1e-7);
   const t=a.current.time;a.update(.01,2.1);
   assert(Math.abs((a.current.time-t+a.current.getClip().duration)%a.current.getClip().duration-.021/a.meta.get(name).speed)<1e-6);
  }
  a.dispose();
 }
});
test('interruptions, stun budget, return phase, lethal hand-off',()=>{
 const a=make(5);const initial=a.current.time/a.current.getClip().duration;
 for(const [key,name] of Object.entries(hits)){
  a.hit(key,{stunSeconds:.25});assert.equal(a.name,name);a.update(.05,0);
  a.hit(key,{strong:true,stunSeconds:.28});a.update(.09,0);
 }
 a.switchRun('Sprint');a.update(.19,0);assert.equal(a.name,runs.Sprint);
 assert(Math.abs(initial-a.current.time/a.current.getClip().duration)<1e-6);
 assert(Math.abs(a.current.weight-1)<1e-6);
 a.hit('head');a.update(.06,0);a.hit('torso',{lethal:true});
 assert(!a.alive&&!a.boxes.live.length);a.dispose();
});
test('all 12 crawl states, ground reaction and live capsule filtering',()=>{
 const seen=new Set();
 for(const legs of ['l','r','lr'])for(const arms of ['','l','r','lr']){
  const a=make(1);
  // Synthetic geometry lacks garment seams. Drive the state machine with a parts stub.
  a.parts.detach=k=>{a.parts.removed.add(k);if(k.startsWith('arm'))a.parts.removed.add('fore'+k);return {};};
  for(const s of legs)a.detach('leg_'+s);
  assert.equal(a.name,'LB_Collapse');a.update(2,0);a.update(.6,.3);
  for(const s of arms)a.detach('arm_'+s);
  const expected=crawlFor(a.parts.removed);assert.equal(a.name,expected);seen.add(expected);
  assert(!a.boxes.live.some(c=>a.parts.removed.has(c.key)));
  a.hit('torso');assert.equal(a.name,'IP_Ground_02');a.update(.45,.22);assert.equal(a.name,expected);
  a.dispose();
 }
 assert.equal(seen.size,12);
});
