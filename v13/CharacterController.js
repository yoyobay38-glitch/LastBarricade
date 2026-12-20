// LAST BARRICADE 12.0 — one transport in seconds, one writer for each round.
(function(global){
'use strict'
const cfg={capacity:6,reserve:36,buffer:.350,up:.25,down:.30,fire:.35,recovery:.0833333333,cycle:.683,pumpStart:.35,
  start:88/60,end:106/60,tail:237/60,duration:4.6,seam:5/60,poseBlend:.0666666667,
  clips:{up:'Shotgun_Idle_To_ADS',down:'Shotgun_ADS_To_Idle',fire:'Shotgun_ADS_Fire_A',reload:'Shotgun_Reload_D'}}
const reserved=['WEAPON_HOLSTER','WEAPON_EQUIP','WEAPON_SWITCH']
const sat=x=>Math.max(0,Math.min(1,x))
const smooth=x=>sat(x)**2*(3-2*sat(x))
class AnimationEvents{
 constructor(hook){this.log=[];this.hook=hook}
 send(c,event,extra={}){
  const row={at:c.clock,state:c.state,event,clip:c.pose().id,time:c.pose().time,ammo:c.weapon.ammo,reserve:c.weapon.reserve,...extra}
  this.log.push(row);if(this.log.length>200)this.log.shift()
  this.hook?.(row,c)
 }
}
class InputBuffer{
 constructor(window){this.window=window;this.clear()}
 clear(){this.until=-Infinity}
 put(t){this.until=t+this.window}
 consume(t){const yes=t<=this.until+1e-9;this.clear();return yes}
}
class InputController{
 constructor(c){this.c=c;this.clear()}
 clear(){this.left=this.right=false}
 edge(button,down){
  const c=this.c,k=button===2?'right':button===0?'left':null
  if(!k||down===this[k]||c.paused&&down)return
  this[k]=down
  if(k==='right')c.aim(down)
  else if(down)c.trigger()
 }
 blur(){this.clear();this.c.aim(false);this.c.buffer.clear()}
}
class WeaponController{
 constructor(config){this.config=config;this.id='shotgun'}
 load(ammo,reserve){
  this.ammo=Math.floor(sat((Number(ammo)||0)/this.config.capacity)*this.config.capacity)
  this.reserve=Math.max(0,Math.min(9999,Math.trunc(Number(reserve)||0)))
  this.empty=false
 }
 get canLoad(){return this.ammo<this.config.capacity&&this.reserve>0}
 insert(){if(!this.canLoad)return false;this.reserve--;this.ammo++;this.empty=false;return true}
 commit(){if(!this.ammo)return false;this.ammo--;this.empty=false;return true}
}
class CameraController{
 constructor(){this.zoom=0}
 target(c){return +(c.input.right&&(!c.reload.active||c.reload.interrupt||c.reload.earlyAim))}
 update(c,dt){const target=this.target(c);this.zoom+= (target-this.zoom)*(1-Math.exp(-dt*12));if(Math.abs(target-this.zoom)<.001)this.zoom=target}
}
class ReloadController{
 constructor(c){this.c=c;this.clear()}
 clear(){this.active=this.interrupt=this.leaving=this.earlyAim=false;this.count=0}
 begin(){
  const c=this.c
  if(c.paused||!c.weapon.canLoad||this.active||c.firing||c.state==='EMPTY_CLICK')return
  c.buffer.clear();this.clear();this.active=true;c.weapon.empty=false
  if(c.lift>1e-8)c.lower()
  else c.enter('RELOAD_START')
  c.emit('RELOAD_BEGIN')
 }
 window(){
  const c=this.c
  if(c.weapon.insert()){++this.count;c.emit('SHELL_INSERTED',{index:this.count})}
  c.emit('RELOAD_INSERT_COMPLETE');c.emit('RELOAD_INTERRUPT_WINDOW')
  if(!c.weapon.canLoad||this.interrupt&&c.input.right){
   this.leaving=true;this.earlyAim=this.interrupt
   if(this.interrupt)c.emit('RELOAD_INTERRUPTED')
   this.interrupt=false;c.enter('RELOAD_END')
  }else c.enter('RELOAD_INSERT')
 }
}
class CharacterController{
 constructor(options={},hook){
  this.cfg={...cfg,...options};this.weapon=new WeaponController(this.cfg);this.events=new AnimationEvents(hook)
  this.buffer=new InputBuffer(this.cfg.buffer);this.input=new InputController(this)
  this.reload=new ReloadController(this);this.camera=new CameraController()
  this.reset()
 }
 equip(weapon){
  if(this.firing||this.reload.active||this.state!=='IDLE')return false
  this.weapon=weapon;this.weapon.empty=false;this.buffer.clear();this.emit('WEAPON_EQUIPPED',{id:weapon.id});return true
 }
 reset(ammo=this.cfg.capacity,reserve=this.cfg.reserve){
  this.clock=this.t=this.lift=this.camera.zoom=0;this.paused=false;this.input.clear();this.buffer.clear();this.reload.clear()
  this.weapon.load(ammo,reserve);this.state='IDLE';this.previous='—';this.serial=(this.serial||0)+1
  this.events.log.length=0;this.emit('IDLE_READY')
 }
 get weaponReady(){return !this.paused&&!this.reload.active&&!this.firing&&this.weapon.ammo>0}
 get firing(){return ['FIRE','FIRE_RECOVERY','PUMP'].includes(this.state)}
 get raising(){return this.state==='IDLE_TO_ADS'||this.state==='RELOAD_TO_ADS'}
 get ready(){return this.state==='ADS'&&this.input.right&&!this.reload.active&&!this.paused}
 get requested(){return this.reload.active&&!this.reload.interrupt&&!this.reload.leaving?'RELOAD':this.input.right?'ADS':'IDLE'}
 get cooldown(){return this.firing?Math.max(0,this.cycle-this.fireTime):0}
 get fireTime(){return this.state==='FIRE'?this.t:this.state==='PUMP'?this.t+this.cfg.pumpStart:this.t+this.cfg.recovery}
 emit(k,x){this.events.send(this,k,x)}
 enter(s,t=0){
  this.previous=this.state;this.state=s;this.t=t;this.serial++
  this.emit('STATE',{from:this.previous})
 }
 lower(){this.enter('ADS_TO_IDLE',(1-this.lift)*this.cfg.down)}
 raise(fromReload=false){this.enter(fromReload?'RELOAD_TO_ADS':'IDLE_TO_ADS',this.lift*this.cfg.up)}
 aim(down){
  if(!down)this.buffer.clear()
  if(this.reload.active){
   if(!this.reload.leaving)this.reload.interrupt=down;else this.reload.earlyAim=down
   return
  }
  if(this.firing||this.state==='EMPTY_CLICK')return
  if(down&&(this.state==='IDLE'||this.state==='ADS_TO_IDLE'))this.raise()
  if(!down&&(this.raising||this.state==='ADS'))this.lower()
 }
 trigger(){
  if(this.paused||this.reload.active)return
  if(this.state==='IDLE'){this.reload.begin();return}
  if(this.raising&&this.input.right&&this.weapon.ammo){this.buffer.put(this.clock);return}
  if(!this.ready)return
  if(!this.weapon.ammo){
   if(this.weapon.empty&&this.weapon.canLoad){this.reload.begin();return}
   this.weapon.empty=true;this.enter('EMPTY_CLICK');this.emit('DRY_CLICK');this.finish();return
  }
  this.buffer.clear();this.cycle=Math.max(this.cfg.fire,this.cfg.cycle)
  this.enter('FIRE');if(this.weapon.commit())this.emit('FIRE_COMMIT')
 }
 idle(){this.lift=0;this.enter('IDLE');this.emit('IDLE_READY')}
 ads(){
  this.lift=1;this.enter('ADS');this.emit('ADS_READY');this.emit('WEAPON_READY')
  if(this.buffer.consume(this.clock))this.trigger()
 }
 pose(){
  const {cfg:k,state:s,t}=this
  if(this.raising)return {id:'up',time:t}
  if(s==='ADS_TO_IDLE')return {id:'down',time:t}
  if(this.firing)return {id:'fire',time:Math.min(k.fire,this.fireTime)}
  if(s==='RELOAD_START')return {id:'reload',time:t}
  if(s==='RELOAD_INSERT'){
   const r=k.start+t,f=Math.min(k.seam,(k.end-k.start)*.48)
   return {id:'reload',time:r,other:r-(k.end-k.start),mix:smooth(1-(k.end-r)/f)}
  }
  if(s==='RELOAD_END')return {id:'reload',time:k.tail+t,other:k.start+t,mix:1-smooth(t/k.seam)}
  return {id:'up',time:s==='ADS'||s==='EMPTY_CLICK'?k.up:0}
 }
 limit(){
  const k=this.cfg
  switch(this.state){
   case 'IDLE_TO_ADS':case 'RELOAD_TO_ADS':return k.up
   case 'ADS_TO_IDLE':return k.down
   case 'FIRE':return k.recovery
   case 'FIRE_RECOVERY':return k.pumpStart-k.recovery
   case 'PUMP':return this.cycle-k.pumpStart
   case 'RELOAD_START':return k.start
   case 'RELOAD_INSERT':return k.end-k.start
   case 'RELOAD_END':return k.duration-k.tail
   case 'RELOAD_TO_IDLE':case 'EMPTY_CLICK':return 0
   default:return Infinity
  }
 }
 finish(){
  switch(this.state){
   case 'EMPTY_CLICK':this.enter('ADS');break
   case 'RELOAD_TO_ADS':case 'IDLE_TO_ADS':this.ads();break
   case 'ADS_TO_IDLE':this.lift=0;if(this.reload.active)this.enter('RELOAD_START');else this.idle();break
   case 'FIRE':this.enter('FIRE_RECOVERY');break
   case 'FIRE_RECOVERY':this.enter('PUMP');this.emit('PUMP_START');break
   case 'PUMP':
    this.emit('PUMP_COMPLETE')
    if(this.input.right){this.enter('ADS');this.emit('WEAPON_READY')}
    else {this.lower();this.emit('WEAPON_READY')}
    break
   case 'RELOAD_START':this.emit('RELOAD_START_COMPLETE');this.enter('RELOAD_INSERT');break
   case 'RELOAD_INSERT':this.reload.window();break
   case 'RELOAD_END':
    this.emit('RELOAD_END_COMPLETE');this.reload.active=this.reload.leaving=this.reload.interrupt=false
    if(this.input.right)this.raise(true);else {this.enter('RELOAD_TO_IDLE');this.idle()}
    break
  }
 }
 advance(dt){
  if(this.paused||!(dt>=0&&Number.isFinite(dt)))return
  for(let n=0;n<80;n++){
   const end=this.limit(),step=Math.max(0,Math.min(dt,end-this.t))
   this.t+=step;this.clock+=step;dt-=step;this.camera.update(this,step)
   if(this.clock>this.buffer.until+1e-9)this.buffer.clear()
   if(this.raising)this.lift=sat(this.t/this.cfg.up)
   if(this.state==='ADS_TO_IDLE')this.lift=1-sat(this.t/this.cfg.down)
   if(this.t+1e-9<end)return
   this.finish()
  }
  throw Error('Unexpected animation cycle')
 }
}
global.LBMotion={CharacterController,AnimationEvents,InputBuffer,InputController,WeaponController,ReloadController,CameraController,cfg,reserved,smooth}
})(globalThis)
