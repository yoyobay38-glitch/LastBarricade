// Diagnostic controls use the live scene and the same character and event clock.
function openAnimationLab(){
 $('ov').style.display='none';document.title='Last Barricade · Animation Debug Lab'
 reset()
 document.body.style.cursor='default'
 labPanel.hidden=true;labPanel.style.visibility='hidden';adaptiveHud.style.visibility='hidden';directorHud.style.visibility='hidden'
 const sheet=document.createElement('style')
 sheet.textContent=`
 #top,#hp,#ammo{display:none!important}
 #motionPanel,#motionBar{position:fixed;z-index:900;background:#0b1519f5;border:1px solid #d7eef129;color:#e6edef;font:13px/1.45 system-ui,sans-serif;letter-spacing:0;box-shadow:0 10px 32px #0004;border-radius:12px;box-sizing:border-box}
 #motionPanel{top:12px;right:12px;bottom:12px;width:306px;padding:15px 16px;overflow:auto;scrollbar-width:thin}
 #motionPanel h2{font:bold 17px system-ui;margin:3px 0 13px}
 #motionPanel h3,#motionBar b{font:bold 10px system-ui;text-transform:uppercase;color:#9fbbc1;letter-spacing:1.5px;margin:14px 0 8px}
 #motionPanel .k{color:#87dcc1;font:600 11px monospace;letter-spacing:1.8px}
 #motionPanel section{border-top:1px solid #b3c9cd29;margin-top:14px}
 #motionPanel .row{display:flex;justify-content:space-between;align-items:center;gap:6px;margin:6px 0}
 #motionPanel button,#motionPanel select,#motionPanel input{min-width:0;box-sizing:border-box;border:1px solid #b2c8cc36;background:#202e33;color:#f0f7f8;font:500 12px system-ui;border-radius:6px;padding:6px 8px;cursor:pointer;letter-spacing:0;margin:0;line-height:16px}
 #motionPanel button:hover{background:#345057}#motionPanel input{width:59px;padding:5px 3px}
 #motionPanel .go{background:#a6dfcc;color:#0a2720;font-weight:bold}
 #motionPanel .values{font:12px/1.7 monospace;text-align:right;color:#eff6f7}
 #motionPanel .values span{float:left;font:12px/1.7 system-ui;color:#a1b4bc}
 #motionPanel .values strong{color:#97e4c8}
 #motionPanel small,#motionBar small{font:11px/1.4 system-ui;color:#a1b4bc}
 #motionPanel pre{white-space:pre-wrap;font:11px/1.55 monospace;color:#cfe5e4}
 #motionBar{left:15px;bottom:15px;right:334px;padding:14px 19px 13px}
 #motionBar .rail{position:relative;display:flex;margin:14px 0 9px;background:#334448;height:9px;border-radius:3px}
 #motionBar .rail i{position:absolute;background:#fff;width:2px;height:21px;top:-6px}
 #motionBar .rail em{position:absolute;background:#edbd78;width:2px;height:15px;top:-3px}
 #motionBar .times{display:flex;justify-content:space-between;gap:7px;font:11px/1.4 monospace}
 #motionPanel .status{background:#172b2d;padding:9px 10px;border-radius:6px;color:#99e6c8;font:600 14px monospace}
 #motionPanel details summary{cursor:pointer;margin-top:12px;color:#bcd2da}
 @media(max-width:850px){#motionPanel{width:260px}#motionBar{right:283px}.times{flex-wrap:wrap}}
 `
 document.head.append(sheet)
 const panel=document.createElement('aside'),bar=document.createElement('div')
 panel.id='motionPanel';bar.id='motionBar'
 panel.innerHTML=`<div class=k>LAST BARRICADE　 /　 12.0</div><h2>Animation Debug Lab</h2>
 <div class=status id=smNow></div><div class=values id=smRead></div>
 <section><h3>Воспроизведение</h3>
 <div class=row><button class=go id=smPause>Пауза</button><button id=smStep>+ 1 кадр</button><select id=smRate><option value=1>1×</option><option value=.5>0,5×</option><option value=.25>0,25×</option><option value=.1>0,1×</option></select></div>
 <div class=row><button id=smCam>Свободная камера</button><button id=smReset>Сбросить</button></div>
 <small id=smHelp></small></section>
 <section><h3>Патроны · HP ∞ · без противников</h3><div class=row><label>Заряд <input type=number min=0 max=6 id=smLoad value=0></label><label>Запас <input type=number min=0 max=9999 id=smStock value=36></label></div>
 <div class=row><button id=smApply>Установить</button><button class=go id=smReload>Перезарядить · R</button></div></section>
 <details><summary>Границы Reload D, секунды</summary>
 <div class=row><label>Вход <input type=number step=.001 id=smStart></label><label>Конец <input type=number step=.001 id=smEnd></label></div>
 <div class=row><label>Выход <input type=number step=.001 id=smTail></label><label>Стык <input type=number step=.001 id=smSeam></label></div>
 <div class=row><button id=smSet>Применить</button><button id=smDefaults>Исходные</button></div><small id=smError>Изменения действуют только в лаборатории.</small></details>
 <section><h3>События и переходы</h3><pre id=smLog></pre><button id=smSave>Скачать журнал JSON</button></section>`
 bar.innerHTML=`<b>Reload D 　 / 　 <span id=smClock></span></b><span id=smRounds style="float:right;color:#aff2d6;font:bold 16px monospace"></span>
 <div class=rail><div id=smA style="background:#688992"></div><div id=smB style="background:#72dcb9"></div><div id=smGap></div><div id=smC style="background:#92adc2"></div><em id=smMark></em><i id=smCursor></i></div><div class=times id=smLegend></div>
 <small style="color:#f2c989" id=smEvent></small>`
 document.body.append(panel,bar)
 const c=player,k=c.cfg,can=ren.domElement
 let yaw=-.55,pitch=.14,distance=1.85,focus=new T.Vector3(0,1.18,0),drag=false
 function labels(){
  const pct=x=>100*x/k.duration+'%'
  $('smA').style.width=pct(k.start);$('smB').style.width=pct(k.end-k.start);$('smGap').style.width=pct(k.tail-k.end);$('smC').style.width=pct(k.duration-k.tail);$('smMark').style.left=pct(k.end)
  $('smLegend').innerHTML='<span>Start · 0</span><span style="color:#8ce5c6">Insert · '+k.start.toFixed(3)+'–'+k.end.toFixed(3)+'</span><span>End · '+k.tail.toFixed(3)+'–4.600</span>'
  $('smEvent').textContent='ShellInserted + InterruptWindow　/　'+k.end.toFixed(3)+' с'
 }
 let lastLog=null
 debugUI={paused:false,rate:1,free:false,
  camera(){
   if(!this.free)return
   cam.position.setFromSphericalCoords(distance,Math.PI/2-pitch,yaw).add(focus).add(P.position)
   cam.fov=42;cam.setViewOffset(innerWidth,innerHeight,panel.offsetWidth/2,55,innerWidth,innerHeight);cam.lookAt(P.position.clone().add(focus));cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
  },
  draw(){
   const a=c.pose(),yes=x=>x?'да':'—'
   $('smNow').textContent=c.state
   const rows=[['Предыдущее',c.previous],['Запрос',c.requested],['Клип',k.clips[a.id].replace('Shotgun_','')],['Время · вес',a.time.toFixed(3)+' с · '+gownTest.view.mixWeight.toFixed(2)],['ПКМ · ЛКМ',yes(c.input.right)+' · '+yes(c.input.left)],['Прерывание',yes(c.reload.interrupt)],['Оружие · ADS',yes(c.weaponReady)+' · '+yes(c.ready)],['Камера',this.free?'ORBIT':(cameraAim()?'ADS ':'IDLE ')+Math.round(ads*100)+'%'],['Буфер',Math.round(Math.max(0,c.buffer.until-c.clock)*1000)+' мс']]
   $('smRead').innerHTML=rows.map(([key,x])=>'<div><span>'+key+'</span>'+x+'</div>').join('')
   $('smRounds').textContent=ammo+' / '+c.weapon.reserve
   $('smClock').textContent=(a.id==='reload'?a.time.toFixed(3):'0.000')+' с'
   $('smCursor').style.left=(a.id==='reload'?a.time/k.duration*100:0)+'%'
   if(lastLog!==c.events.log.at(-1)){
    lastLog=c.events.log.at(-1)
    $('smLog').textContent=c.events.log.slice(-12).reverse().map(x=>x.at.toFixed(3)+'  '+(x.event==='STATE'?'→ '+x.state:x.event)).join('\n')
   }
  }}
 const ui=debugUI
 function pause(v){ui.paused=v;advanceOnce=0;$('smPause').textContent=v?'Пуск':'Пауза'}
 function resetLab(a=6,r=36){refreshPlayer(a,r);kick=flashT=recoilLeft=0;orbit=visualYaw=aimYaw=aimPitch=0;parkPitch=-.08;P.rotation.y=0;advanceOnce=0;gownUpdate(0);ui.draw()}
 $('smReset').onclick=()=>{yaw=-.55;pitch=.14;distance=1.85;focus.set(0,1.18,0);resetLab(+$('smLoad').value,+$('smStock').value);pause(false)}
 $('smApply').onclick=()=>resetLab(+$('smLoad').value,+$('smStock').value)
 $('smReload').onclick=()=>{aud();startReload()}
 $('smRate').onchange=e=>ui.rate=Number(e.target.value)
 $('smPause').onclick=()=>pause(!ui.paused)
 $('smStep').onclick=()=>{if(!ui.paused)pause(true);advanceOnce+=1/60}
 function help(){$('smHelp').textContent='ЛКМ — зарядка или огонь. ПКМ — ADS. Средняя кнопка — вращение.'+(ui.free?' Колесо — зум, Shift + средняя — сдвиг.':'')}
 $('smCam').onclick=()=>{ui.free=!ui.free;if(!ui.free)cam.clearViewOffset();$('smCam').textContent=ui.free?'Камера за плечом':'Свободная камера';help()}
 can.addEventListener('mousedown',e=>{if(e.button===1){e.preventDefault();drag=true}})
 addEventListener('mouseup',e=>{if(e.button===1)drag=false})
 addEventListener('mousemove',e=>{
  if(!drag||!(e.buttons&4))return
  if(!ui.free){orbit-=e.movementX*.0025;parkPitch-=e.movementY*.0025;clampView();return}
  if(e.shiftKey){focus.addScaledVector(new T.Vector3(1,0,0).applyQuaternion(cam.quaternion),-distance*e.movementX*.001);focus.y+=distance*e.movementY*.001}
  else{yaw-=e.movementX*.009;pitch=T.MathUtils.clamp(pitch+e.movementY*.008,-1.5,1.5)}
 })
 can.addEventListener('wheel',e=>{if(ui.free)distance=T.MathUtils.clamp(distance*Math.exp(.001*e.deltaY),.32,6)})
 const fields=['start','end','tail','seam'],el=x=>$('sm'+x[0].toUpperCase()+x.slice(1))
 const fill=cfg=>fields.forEach(x=>el(x).value=+cfg[x].toFixed(6))
 $('smSet').onclick=()=>{
  const [a,b,d,f]=fields.map(x=>el(x).valueAsNumber)
  if(!(a>.2&&b-a>=.12&&d>b&&d<4.55&&f>=.01&&f<=Math.min(.16,(b-a)*.47,k.duration-d))){
   $('smError').textContent='Проверьте границы. Стык 0,01–0,16 с и короче половины цикла.';return}
  Object.assign(k,{start:a,end:b,tail:d,seam:f});labels();resetLab(+$('smLoad').value,+$('smStock').value);$('smError').textContent='Применено к текущему сеансу.'
 }
 $('smDefaults').onclick=()=>{fill(LBMotion.cfg);$('smSet').click()}
 $('smSave').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({config:k,events:c.events.log},null,2)],{type:'application/json'}));a.download='Animation_Log.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
 fill(k);labels();help();resetLab(0,36)
}
