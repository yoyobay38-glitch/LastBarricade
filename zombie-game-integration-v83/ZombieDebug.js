import * as T from 'three';
import {runs} from './GameZombie.js';

const zones={head:'Голова',torso:'Корпус',arm_l:'Левое плечо',arm_r:'Правое плечо',forearm_l:'Левое предплечье',forearm_r:'Правое предплечье',leg_l:'Левая голень',leg_r:'Правая голень'};
const options=map=>Object.entries(map).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');

// Call only from an explicitly enabled debug session. No keyboard or input hooks.
export function mountDebug({scene,world,actors,spawn,selectModel,report,initialModel='original',initialRun='Run',gain=()=>1},parent=document.body){
 const host=document.createElement('aside');parent.append(host);
 const dom=host.attachShadow({mode:'open'});
 dom.innerHTML=`<style>
 :host{position:fixed;top:12px;right:12px;width:min(312px,94vw);z-index:10001;color:#eef6fa;font:14px/1.4 system-ui}
 section{background:#102024f5;padding:16px;border:1px solid #47635e;border-radius:12px;max-height:88vh;overflow:auto}
 strong{letter-spacing:.08em;color:#aff3cb}div,label{display:flex;gap:6px;margin-top:9px;align-items:center}
 button,select,input{accent-color:#77edbc;background:#203739;color:inherit;border:1px solid #4a6466;border-radius:5px;padding:6px;min-width:0;font:inherit}
 button,select{flex:1;cursor:pointer}button:hover{background:#355958}output{display:block;font:12px/1.6 monospace;white-space:pre-wrap;margin-top:10px;color:#adedd3}
 </style><section><strong>V8.3 · ДИАГНОСТИКА</strong>
 <div>Группа <span id="counts"></span></div>
 <label>Модель<select id="model"><option value="original">Оригинал V2</option><option value="game">Игровая</option></select></label>
 <label>Цель<select id="target"></select>Бег<select id="run">${options({Run:'Run',Sprint:'Sprint'})}</select></label>
 <div><select id="speed"><option value="1">1×</option><option value=".5">½×</option><option value=".1">⅒×</option></select><button id="pause">Пауза</button><button id="frame">+1 кадр</button></div>
 <div><label><input type="checkbox" id="skeleton">Скелет</label><label><input type="checkbox" id="boxes">Хитбоксы</label></div>
 <label>Зона<select id="zone">${options(zones)}</select></label>
 <div><button id="hit">Удар</button><button id="strong">Дробовик</button><button id="cut">Отделить</button></div>
 <div><button id="death">Ragdoll</button></div><output></output></section>`;
 const $=id=>dom.querySelector('#'+id);
 let paused=false,frames=0,helper=null,selected=null,drawn=[],count=1,busy=false;
 let elapsed=0,ticks=0,fps=0;
 const layer=new T.Group();scene.add(layer);
 const mat=new T.MeshBasicMaterial({wireframe:true,color:0x62eacc,depthTest:false,transparent:true,opacity:.23});
 function clear(){
   helper?.removeFromParent();helper?.dispose();helper=null;
   for(const m of drawn){m.removeFromParent();m.geometry.dispose();}
   drawn=[];selected=null;
 }
 function refresh(){
   clear();
   $('target').replaceChildren(...actors().map((_,i)=>new Option(String(i+1),String(i))));
 }
 function safely(fn){return async()=>{
   if(busy)return;
   busy=true;
   try{await fn();}catch(e){report(e);}finally{busy=false;}
 };}
 const target=()=>actors()[Number($('target').value)];
 for(const n of [1,5,10,20,40]){
   const button=document.createElement('button');button.textContent=n;
   button.onclick=safely(async()=>{await spawn(n,$('run').value);count=n;refresh();});
   $('counts').append(button);
 }
 let current=initialModel;$('model').value=current;$('run').value=initialRun;
 $('model').onchange=safely(async()=>{
   try{const key=$('model').value;await selectModel(key,count,$('run').value);current=key;refresh();}
   catch(e){$('model').value=current;throw e;}
 });
 $('run').onchange=safely(()=>actors().forEach(a=>a.switchRun($('run').value)));
 const pause=flag=>{paused=flag;frames=0;$('pause').textContent=flag?'Пуск':'Пауза';};
 $('pause').onclick=()=>pause(!paused);
 $('frame').onclick=()=>{if(!paused)pause(true);frames++;};
 $('zone').onchange=()=>{$('cut').disabled=$('zone').value==='torso';};
 for(const key of ['hit','strong','death','cut'])$(key).onclick=safely(()=>{
   const a=target();if(!a?.alive)return;
   const zone=$('zone').value,impulse=new T.Vector3(0,2,-12);
   if(key==='cut'){
     const part=a.detach(zone);
     if(part){scene.add(part);world.fragment(part,impulse,a.linearVelocity);}
   }else a.hit(zone,{strong:key==='strong',lethal:key==='death',stunSeconds:.36,impulse});
 });
 refresh();
 return {
  refresh,
  delta(realDt){return paused?(frames>0?(frames--,1/30):0):realDt*Number($('speed').value);},
  render(realDt){
   elapsed+=realDt;ticks++;if(elapsed>=.5){fps=ticks/elapsed;elapsed=ticks=0;}
   const a=target();
   if(a!==selected){clear();selected=a;}
   if(!a)return;
   if($('skeleton').checked&&!helper){
     helper=new T.SkeletonHelper(a.model);helper.material.depthTest=false;helper.renderOrder=110;layer.add(helper);
   }
   if(helper)helper.visible=$('skeleton').checked;
   mat.color.setHex(0x42fcd3).multiplyScalar(1/gain());
   const live=$('boxes').checked?a.boxes.live:[];
   for(let i=0;i<Math.max(live.length,drawn.length);i++){
     const c=live[i];let m=drawn[i];
     if(!c){m.visible=false;continue;}
     const len=c.a.distanceTo(c.b);
     if(!m||m.userData.c!==c||Math.abs(m.userData.len-len)>1e-4){
       if(m){m.removeFromParent();m.geometry.dispose();}
       drawn[i]=m=new T.Mesh(new T.CapsuleGeometry(c.radius,len,2,6),mat);
       m.userData={c,len};layer.add(m);m.renderOrder=100;
     }
     m.visible=true;m.position.lerpVectors(c.a,c.b,.5);
     m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3().subVectors(c.b,c.a).normalize());
   }
   dom.querySelector('output').textContent=[a.alive?a.name:'Jolt · ragdoll',
    fps.toFixed(1)+' FPS · активных тел '+world.activeBodies,
    'Зомби '+actors().length+' · '+(a.alive?a.measuredSpeed.toFixed(2):'0')+' м/с'].join('\n');
  },
  dispose(){clear();layer.removeFromParent();mat.dispose();host.remove();}
 };
}
