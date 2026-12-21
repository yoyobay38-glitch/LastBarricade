function install13(){
const c=player,key='lastbarricade.motion.13', el=id=>document.getElementById('l13'+id)
let clearance,bank,open=false,show=false,playing=false,tick=0,selected,prv,view='side',yaw=-1.2,tilt=.08,dist=2.55,drag,desired,ready=false
let cfg={v:13,map:{},params:{}}, saved,fade,active,last,slot,queue=[],pending,serial=0,combat=0,libReady=false
const cat={idle:'Idle · ожидание',combat:'Combat Idle',up:'Вход в ADS',ads:'Удержание ADS',down:'Выход из ADS',fire:'Выстрел',dry:'Холостой выстрел',pump:'Движение цевья',reload:'Перезарядка',empty:'Полная перезарядка',start:'Перезарядка · начало',insert:'Перезарядка · патрон',end:'Перезарядка · конец',draw:'Достать оружие',away:'Убрать оружие',parts:'Механизмы',extra:'Прочие и слои'}
const panel=document.createElement('aside')
panel.id='lb13';panel.hidden=true;document.body.append(panel)
panel.innerHTML=`<style>
#lb13,#lb13 *{box-sizing:border-box;font:13px/1.35 "Segoe UI",sans-serif;letter-spacing:0;text-transform:none;cursor:auto;text-align:left}
#lb13{position:fixed;right:12px;top:12px;width:min(370px,96vw);max-height:calc(100dvh - 24px);overflow:auto;display:block;scrollbar-width:thin;border:1px solid #45504f;background:#10191efa;color:#edf2f0;padding:15px;border-radius:13px;z-index:1100;box-shadow:0 8px 38px #0007;user-select:none}
#lb13[hidden],#lb13 [hidden]{display:none!important}
#lb13:not([hidden]){display:block!important}#lb13>*{flex-shrink:0}#lb13 .row{margin:5px 0}#lb13 #l13name{height:auto;min-height:18px;padding:3px 0}#lb13 h2{font-size:20px;font-weight:650;margin:0}
#lb13 h3,#lb13 small{display:block;color:#a9bdbd;font-size:12px;margin:5px 0}
#lb13 h3{color:#84dac0;font-weight:600;margin-top:11px}
#lb13 label{color:#bccbce;font-size:12px}
#lb13 button,#lb13 select,#lb13 input:not([type=checkbox]){background:#202f36;border:1px solid #41535c;padding:6px 8px;color:#f2f6f6;border-radius:6px;min-width:0;width:100%;margin:2px 0;cursor:pointer}
#lb13 input{accent-color:#71dfc0}
#lb13 button{text-align:center;font-weight:550}
#lb13 button:hover{background:#37494c}
#lb13 button.go{background:#8be7c5;color:#0e2526;border-color:#8be7c5}
#lb13 .row{display:flex;align-items:center;gap:6px}
#lb13 .row>*{flex:1;min-width:0}
#lb13 #l13msg{color:#ebc480;overflow-wrap:anywhere}
#lb13 #l13name{overflow-wrap:anywhere;color:#c8ddd9;font:12px/1.35 Consolas,monospace}
#lb13 details{margin:8px 0;border-top:1px solid #354047;padding-top:8px}
#lb13 summary{cursor:pointer;color:#a1ddcb;font-weight:bold}
#lb13 input[type=range]{padding:0}
#lab13entry{position:fixed;bottom:16px;right:16px;z-index:2001;color:#8be7c5;background:#142121;padding:11px 19px;border:1px solid #609383;border-radius:7px;cursor:pointer}
</style>
<div class="row"><h2>Анимации</h2><button id="l13settings">Настройки LAB</button></div>
<small>V13.2　 /　 LAB　 ·　 60 кадров/с　 ·　 <a style="color:#8be7c5;cursor:pointer" href="./">Меню игры</a></small>
<div class="row"><button id="l13load">Анимации · HTML</button><button id="l13zip">Pistol_2 · ZIP</button></div>
<input hidden type=file accept=".zip" id="l13file"><small id="l13model">Pistol_2 · выберите локальный ZIP</small>
<section id="l13scale" hidden><div class="row"><label>Размер пистолета</label><strong id="l13pct"></strong><button id="l13standard">Сброс 100%</button></div><input type="range" id="l13size" min="50" max="150" step="1" value="100"><small id="l13dims"></small><small style="color:#ffc276" id="l13warn"></small></section>
<input hidden type=file accept=".html" id="private13"><small id="l13lib">Библиотека остаётся в браузере</small>
<div class="row"><select id="l13weapon"><option value="0">Дробовик</option><option value="1">Пистолет</option></select><select id="l13source"><option value="">Все источники</option><option value="LB">Last Barricade</option><option>RE4</option><option>RE9</option></select></div>
<select id="l13pack"><option value="main">Основные исправленные анимации</option><option value="original">Исходная библиотека</option><option value="all">Все анимации</option></select>
<div id="l13primary"><label id="l13stance">Ожидание с пистолетом<select id="l13idle"><option value="004">004-0000 · основной Idle</option><option value="346">346-0000 · у бедра</option></select></label>
<button id="l13use">Применить исправленный набор</button></div>
<select id="l13cat"></select>
<input id="l13find" placeholder="Поиск по ID или имени">
<select id="l13clip"></select><div id="l13name"></div>
<div class="row"><button id="l13assign">Назначить</button><button id="l13unset">Снять назначение</button></div><small id="l13bound"></small>
<div class="row" id="l13compare" hidden><label>Просмотр<select id="l13version"><option value="new">V13.2</option><option value="old">V13.1</option></select></label><label id="l13after">После затвора<select id="l13exit"><option value="ads">ADS</option><option value="004">Idle 004</option><option value="346">Idle 346</option></select></label></div>
<h3 id="l13clock">Просмотр</h3>
<input type=range min=0 step=1 value=0 id="l13time">
<div class="row"><button id="l13play">Пуск</button><button id="l13prev">−1</button><button id="l13next">+1</button><button id="l13again">Повтор</button><label><input id="l13loop" type=checkbox>Цикл</label></div>
<div id="l13params"></div>
<div class="row"><button id="l13default">Сброс клипа</button><select id="l13cam"><option value="game">Игровая</option><option value="ads">За плечом · ADS</option><option value="front">Спереди</option><option value="back">Сзади</option><option value="left">Слева</option><option value="side" selected>Справа</option><option value="free">Свободная</option><option value="hand">Кисти и оружие</option><option value="thumb">Большой палец</option><option value="top">Хват сверху</option><option value="muzzle">Хват спереди</option><option value="grip">Правая кисть</option><option value="other">Левая кисть</option><option value="rear">Плечи сзади</option><option value="fore">Плечи спереди</option><option value="head">Голова и руки</option></select></div>
<div class="row"><label><input type=checkbox checked id="l13physics">Физика волос</label><label><input type=checkbox checked id="l13hair">Волосы</label><label><input type=checkbox checked id="l13cloth">Одежда</label></div>
<small id="l13msg"></small>
<div class="row"><button id="l13empty">0 патронов</button><button id="l13fill">Пополнить</button></div><button class="go" id="l13resume">Проверить в игре　 →</button>
<small>ПКМ — ADS · ЛКМ — выстрел · R — зарядить<br>1 / 2 — оружие · V или Esc — вернуться в LAB</small>
<details><summary>Наборы и настройки</summary>

<button id="l13save">Сохранить настройки</button>
<button id="l13preset">Применить набор выбранного оружия</button>
<button id="l13clear">Вернуть исходные настройки</button>
<div class="row"><button id="l13export">Экспорт JSON</button><button id="l13import">Импорт JSON</button></div>
<input id="l13json" type=file accept=".json" hidden>
<button id="l13forgetGun">Отключить Pistol_2</button>
<button id="l13forget">Отключить локальную библиотеку</button>
<div id="l13list"></div></details>`
const entry=document.createElement('button');entry.id='lab13entry';entry.textContent='Анимации · V';entry.hidden=true;document.body.append(entry)
const fields={rate:['Скорость ×',.05,5,.05],a:['Старт',0,1e5,1],b:['Конец',0,1e5,1],in:['Вход, с',0,5,.01],out:['Выход, с',0,5,.01],event:['Событие, кадр',0,1e5,1]}
for(let x of [['rate','a','b'],['in','out','event']])el('params').insertAdjacentHTML('beforeend','<div class="row">'+x.map(k=>{let [s,min,max,step]=fields[k];return '<label>'+s+'<input type=number id="l13'+k+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>'}).join('')+'</div>')
function msg(x){el('msg').textContent=x}
function okCat(r,k){return k===r.cat||k==='reload'&&r.main&&r.cat==='empty'||k==='empty'&&r.cat==='reload'||k==='combat'&&r.cat==='idle'||k==='idle'&&r.cat==='combat'||k==='end'&&r.cat==='end'}
const w=()=>+el('weapon').value,clip=id=>bank?.clips.get(id)
function get(k,i=WP){let r=clip(cfg.map[i+':'+k]);return r&&r.w===i&&okCat(r,k)?r:null}
const reload132=r=>r?.main&&r.w&&r.take==='219-1201'
const compareOld=()=>selected?.main&&selected.w&&el('version').value==='old'
const limit=(r,before=false)=>reload132(r)&&!before?224:r.end
function tune(r,before=false){
 let u=cfg.params[r.id]||{},x={rate:1,a:0,b:r.end,in:r.main?0:.06,out:r.main?0:.06,loop:['idle','combat','ads'].includes(r.cat),event:['reload','empty'].includes(r.cat)?Math.round(.5*r.end):r.cat==='insert'?r.end:0}
 for(let [k,[,min,max]] of Object.entries(fields))if(Number.isFinite(u[k]))x[k]=Math.min(max,Math.max(min,u[k]))
 x.b=Math.min(limit(r,before),Math.round(x.b));x.a=Math.min(Math.round(x.a),x.b);x.event=Math.min(x.b,Math.max(x.a,Math.round(x.event)));if(typeof u.loop==='boolean')x.loop=u.loop
 return x
}
function persist(){try{localStorage.setItem(key,JSON.stringify(cfg));return true}catch{msg('Локальное хранилище недоступно. Экспортируйте JSON.');return false}}
function restore(o){if(o?.v!==13||!o.map||!o.params||typeof o.map!=='object'||typeof o.params!=='object'||Array.isArray(o.map)||Array.isArray(o.params))throw Error('Ожидается конфигурация V13');cfg={v:13,map:{...o.map},params:{...o.params},idle:o.idle==='346'?'346':'004',size:Math.min(150,Math.max(50,Math.round(Number(o.size)||100))) } ;if(bank)applySize();}
try{restore(JSON.parse(localStorage.getItem(key)))}catch{}
function dbfile(mode,file,name="file"){return new Promise((resolve,reject)=>{
 const op=indexedDB.open('LB13.library',1);op.onupgradeneeded=()=>op.result.createObjectStore('local');op.onerror=()=>reject(op.error)
 op.onsuccess=()=>{let db=op.result,t=db.transaction('local',mode==='get'?'readonly':'readwrite'),st=t.objectStore('local'),q=mode==='get'?st.get(name):mode==='del'?st.delete(name):st.put(file,name)
 t.oncomplete=()=>{db.close();resolve(q.result)};t.onabort=()=>reject(t.error)}
})}
async function load(f,save){
 if(!f)return
 el('lib').textContent='Чтение локального HTML…'
 try{
  if(f.size>150000000)throw Error('Ожидается HTML-библиотека оружия')
  bank.read(await f.text());libReady=true
  el('lib').textContent='Локально · RE9 + RE4 · '+[...bank.clips.values()].filter(r=>!r.main&&r.src!=='LB').length+' исходных · 16 исправленных';el('pack').value='main';el('idle').value=cfg.idle||'004'
  if(get('ads',0)?.main&&!get('dry',0))cfg.map['0:dry']='main-0520'
  refresh();if(save){try{await dbfile('put',f);msg('Библиотека сохранена только в этом браузере.')}catch{msg('Работает до закрытия страницы. Не удалось сохранить файл.')}} 
 }catch(e){el('lib').textContent='Ошибка чтения · '+e.message;console.error(e)}
}
function options(){
 let k=el('cat').value;el('cat').replaceChildren(new Option('Все категории','all'))
 for(let [id,label] of Object.entries(cat))if(!w()||!['pump','start','insert','end'].includes(id))el('cat').add(new Option(label,id))
 el('cat').value=[...el('cat').options].some(o=>o.value===k)?k:'all'
}
function sets(i=w()){
 const alt=cfg.idle||'004'
 return i?{idle:alt+'-0000',combat:alt+'-0000',ads:'219-0160',up:'219-0140-'+alt,down:'219-0161-'+alt,fire:'219-1100',dry:'219-1120',reload:'219-1201',empty:'219-1201'}:{idle:'LB-idle',up:'0140',ads:'0160',fire:'0500',dry:'0520',down:'0158'}
}
function setMain(i=w()){
 if(!libReady)return
 const s=sets(i)
 for(let [k,id] of Object.entries(s))cfg.map[i+':'+k]='main-'+id
 if(!i)delete cfg.map['0:pump']
 persist();binding()
}
function pickIdle(v){
 cfg.idle=el('idle').value=v
 if(!get('idle',1)?.main)setMain(1)
 for(let k of ['idle','combat','up','down'])cfg.map['1:'+k]='main-'+sets(1)[k]
 persist();list()
}
el('pack').onchange=()=>{el('source').value=el('find').value='';el('cat').value='all';list()}
el('idle').onchange=()=>pickIdle(el('idle').value)
el('use').onclick=()=>{setMain();binding();msg('Исправленный набор назначен для игры.')}
function list(){
 let pack=el('pack').value
 el('primary').hidden=!libReady||pack!=='main';el('stance').hidden=!w()
 el('idle').value=cfg.idle||'004'
 if(!libReady){pack='original';el('pack').value='original'}
 let k=el('cat').value,i=w(),s=el('source').value,q=el('find').value.toLowerCase()
 const pref=i?['004-0000','346-0000','219-0140','219-0160','219-0161','219-1100','219-1120','219-1200','219-1201']:['LB-idle','LB-ads','Shotgun_Idle_To_ADS','Shotgun_ADS_Fire_A','Shotgun_Reload_D']
 let arr=[...bank.clips.values()].filter(r=>r.w===i&&(pack==='all'||(pack==='main'?r.main&&(!r.variant||r.variant===(cfg.idle||'004')):!r.main))&&(!s||r.src===s)&&(k==='all'||okCat(r,k))&&[r.name,r.id,...(r.aliases||[])].join(' ').toLowerCase().includes(q))
 let rank=r=>r.main?(r.take===(cfg.idle||'004')+'-0000'?-2:-1):pref.includes(r.id)?pref.indexOf(r.id):99
 arr.sort((a,b)=>rank(a)-rank(b))
 let box=el('clip');box.replaceChildren()
 for(let r of arr)box.add(new Option((r.main?'✓ ':'')+r.src+' · '+(r.take||r.id)+' · '+cat[r.cat],r.id))
 let id=get(k,i)?.id
 if(arr.some(r=>r.id===id))box.value=id
 choose()
}
function refresh(){options();list();applySize()}
function binding(){
 if(!selected)return
 let k=slotKey(),r=get(k,w())
 el('bound').textContent=cat[k]+' · '+(r?r.src+' '+r.id:w()&&pistol[k]?'по умолчанию '+pistol[k]:'штатный режим')
 el('list').replaceChildren()
 for(let [id,s] of Object.entries(cat)){let r=get(id,w());if(r)el('list').append(Object.assign(document.createElement('small'),{textContent:s+' • '+r.src+' '+r.id}))}
}
function slotKey(){return el('cat').value==='all'?selected.cat:el('cat').value}
function sync(){
 if(!selected)return
 let x=tune(selected,compareOld());for(let k of ['a','b','event'])el(k).max=selected.end;for(let k in fields)el(k).value=x[k]
 el('loop').checked=x.loop;el('time').max=limit(selected,compareOld())
 binding()
}
function comparison(){
 el('compare').hidden=!(selected?.main&&selected.w)
 el('after').hidden=!reload132(selected)||compareOld()
}
el('version').onchange=()=>{
 comparison();sync();seek(tick);prv=null
 msg(compareOld()?'Сравнение с V13.1. Игра использует V13.2.':'Исправленный вариант V13.2')
}
el('exit').onchange=()=>{prv=null}
function choose(){
 selected=clip(el('clip').value);playing=false;prv=null;comparison()
 el('assign').disabled=!selected||['extra','parts'].includes(selected.cat)
 el('name').textContent=selected?selected.name+(selected.aliases?.length>1?' · '+selected.aliases.join('/'):''):'Нет клипов. Проверьте фильтр или подключите HTML.'
 el('bound').textContent='';el('list').replaceChildren()
 if(!selected){el('clock').textContent='—';el('name').textContent=libReady?'Нет клипов по выбранному фильтру':'Выберите «Анимации · HTML» и подключите локальную библиотеку.';return}
 tick=tune(selected).a;sync()
 msg(selected.cat==='parts'?'Детали wp0111 · поза рук статична':selected.kind==='experiment'?'Экспериментальный слой, возможны искажения':selected.main?'Смотрите клип или примените набор для игры.':selected.w&&!get('idle',1)?'Набор пистолета внизу → «Наборы и настройки».':'')
}
for(let k in fields)el(k).onchange=update
el('loop').onchange=update
function update(){if(!selected)return
 let x={loop:el('loop').checked};for(let k in fields)x[k]=+el(k).value
 cfg.params[selected.id]=x;sync();let u=tune(selected);tick=Math.min(u.b,Math.max(u.a,tick));persist()
}
el('weapon').onchange=()=>{el('source').value='';el('find').value='';el('cat').value='all';refresh()}
el('source').onchange=el('cat').onchange=list;el('find').oninput=list;el('clip').onchange=choose
el('assign').onclick=()=>{if(!selected)return;if(selected.main&&selected.w&&selected.cat==='idle'){pickIdle(selected.take.slice(0,3));binding();return}cfg.map[w()+':'+slotKey()]=selected.id;persist();binding();msg('Назначено · '+cat[slotKey()])}
el('unset').onclick=()=>{if(!selected)return;delete cfg.map[w()+':'+slotKey()];binding();persist()}
el('save').onclick=()=>{if(persist())msg('Настройки сохранены на этом устройстве')}
el('clear').onclick=()=>{cfg={v:13,map:{},params:{}};persist();el('weapon').value=0;el('weapon').onchange();msg('Восстановлены исходные движения')}
el('default').onclick=()=>{if(selected){delete cfg.params[selected.id];persist();choose()}}
el('preset').onclick=()=>{
 if(!libReady)return msg('Сначала подключите библиотеку HTML')
 if(el('pack').value==='main'){setMain();return msg('Основной набор назначен')}
 let defaults=w()?{idle:'004-0000',combat:'346-0000',up:'219-0140',ads:'219-0160',down:'219-0161',fire:'219-1100',dry:'219-1120',reload:'219-1200',empty:'219-1201',draw:'219-1301',away:'219-1311'}:{idle:'0158-idle',up:'0140',ads:'0160',down:'0158',fire:'0500',dry:'0520',pump:'0510',start:'0805',insert:'0810',end:'0815',draw:'0541',away:'0551'}
 for(let k in cat)delete cfg.map[w()+':'+k]
 for(let [k,id] of Object.entries(defaults))cfg.map[w()+':'+k]=id
 persist();binding();msg('Набор применён. Назначения можно менять отдельно.')
}
el('export').onclick=()=>{let a=document.createElement('a');a.download='LB-V13-motion.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(cfg,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
el('import').onclick=()=>el('json').click()
el('json').onchange=async e=>{try{restore(JSON.parse(await e.target.files[0].text()));persist();refresh();msg('Настройки импортированы')}catch(err){msg(err.message)}e.target.value=''}
el('load').onclick=()=>$('private13').click()
$('private13').onchange=e=>{load(e.target.files[0],true);e.target.value=''}
el('forget').onclick=async()=>{await dbfile('del');location.reload()}
el('play').onclick=()=>{if(selected){if(!playing&&tick>=tune(selected).b)tick=tune(selected).a;playing=!playing}}
el('again').onclick=()=>{if(selected){tick=tune(selected).a;playing=true}}
function seek(v){if(selected){playing=false;tick=Math.max(0,Math.min(limit(selected,compareOld()),v))}}
el('time').oninput=e=>seek(+e.target.value);el('prev').onclick=()=>seek(Math.floor(tick)-1);el('next').onclick=()=>seek(Math.floor(tick)+1)

el('zip').onclick=()=>el('file').click()
el('file').onchange=e=>{attach(e.target.files[0],true);e.target.value=''}
el('forgetGun').onclick=async()=>{await dbfile('del',null,'gun');location.reload()}
async function attach(f,save){
 if(!f)return
 el('zip').disabled=true
 try{
  el('model').textContent='Pistol_2 · загрузка FBX и материалов 4K…'
  const item=await pistolZip13(f)
  bank.install(item);applySize()
  el('model').textContent='Pistol_2 · '+item.meshes.length+' деталей · 4K · локально'
  if(save){
   if(libReady){el('weapon').value=1;el('weapon').onchange()}
   try{await dbfile('put',f,'gun')}catch{msg('ZIP подключён только на этот сеанс')}
  }
 }catch(e){el('model').textContent=e.message;console.error(e)}
 finally{el('zip').disabled=false}
}

function applySize(){
 let gun=bank?.customGun
 el('scale').hidden=!w()||!gun
 if(!gun)return
 let pct=cfg.size||100,d=gun.dims
 bank.size=.217/d.z*pct/100;el('size').value=pct
 el('pct').textContent=pct+'%'
 el('dims').textContent='Д × В × Ш　'+[d.z,d.y,d.x].map(x=>(x*100*bank.size).toFixed(2)).join(' × ')+' см'
 el('warn').textContent=pct<85||pct>120?'Предел коррекции хвата. Возможны зазоры или пересечения.':''
}
el('size').oninput=e=>{cfg.size=+e.target.value;applySize();persist()}
el('standard').onclick=()=>{cfg.size=100;applySize();persist()}
const V=(...a)=>new T.Vector3(...a)
function visible(){
 let root=gownTest.root
 for(let [n,k] of [['Wavy_Shag','hair'],['Hospital_Gown','cloth']]){let o=root.getObjectByName(n);if(o)o.visible=el(k).checked}
}
el('physics').onchange=()=>{let v=gownTest.view;if(v){v.hair=el('physics').checked?saved:null;v.hair?.reset()}}
el('cloth').onchange=el('hair').onchange=visible
el('cam').onchange=()=>view=el('cam').value
function camera(){
 if(!open||view==='game')return
 let p=P.position.clone(),a={front:Math.PI,back:0,side:Math.PI/2,left:-Math.PI/2,hand:1.9,ads:.18}[view]??yaw
 let target=view==='hand'?bank.hand.getWorldPosition(V()):p.add(V(0,view==='ads'?1.34:.87,0))
 let radius=view==='hand'?.86:view==='ads'?.9:view==='free'?dist:2.58
 let t=view==='free'?tilt:.10
 cam.fov=view==='ads'?40:48;cam.updateProjectionMatrix()
 const detail={thumb:[1,.64,-.64],grip:[-1,.25,.24],top:[.1,1,.25],muzzle:[.27,.45,1],other:[1,.13,.31],rear:[0,.14,1],fore:[0,.08,-1],head:[1,.1,-.04]}[view]
 if(detail&&selected){
  const palm=!['rear','fore','head'].includes(view),weapon=selected.w?bank.pistol:bank.gun
  let dir=V(...detail).normalize()
  if(palm){
   const q=weapon.getWorldQuaternion(new T.Quaternion())
   if(selected.w)dir.applyQuaternion(q)
   target=selected.w?weapon.getWorldPosition(V()).add(V(0,-.021,.009).applyQuaternion(q)):bank.hand.getWorldPosition(V()).lerp(gownTest.root.getObjectByName('mixamorigLeftHand').getWorldPosition(V()),.38)
   radius=selected.w?(view==='thumb'?.37:.5):1.1
  }else{target=P.position.clone().add(V(0,1.35,-.18));radius=1.28}
  cam.fov=39;cam.updateProjectionMatrix()
  const lateral=V(0,1,0).cross(dir).normalize().multiplyScalar(radius*Math.min(.45,197/innerWidth*cam.aspect*.71))
  target.add(lateral);cam.position.copy(target).addScaledVector(dir,radius)
  cam.lookAt(target);cam.updateMatrixWorld(true);return
 }
 let vector=V(Math.sin(a)*Math.cos(t),Math.sin(t),Math.cos(a)*Math.cos(t)).multiplyScalar(radius)
 let right=V(Math.cos(a),0,-Math.sin(a)).multiplyScalar(radius*Math.min(.48,184/innerWidth*cam.aspect*.89))
 cam.position.copy(target).add(vector).add(right);cam.lookAt(target.add(right));cam.updateMatrixWorld(true)
}
ren.domElement.addEventListener('pointerdown',e=>{if(open){drag=[e.clientX,e.clientY];ren.domElement.setPointerCapture(e.pointerId)}})
ren.domElement.addEventListener('pointermove',e=>{if(open&&drag){view=el('cam').value='free';yaw-=(e.clientX-drag[0])*.012;tilt=Math.max(-1.45,Math.min(1.45,tilt+(e.clientY-drag[1])*.009));drag=[e.clientX,e.clientY]}})
ren.domElement.addEventListener('pointerup',()=>drag=null)
ren.domElement.addEventListener('wheel',e=>{if(open){view=el('cam').value='free';dist=Math.min(5,Math.max(.35,dist*Math.exp(e.deltaY*.001)))}})
function preview(dt){
 if(!selected)return
 let x=tune(selected,compareOld())
 if(playing){tick+=dt*60*x.rate;if(tick>x.b){if(x.loop)tick=x.a+(tick-x.a)%(x.b-x.a+1);else{tick=x.b;playing=false}}}
 el('time').value=Math.floor(tick);el('clock').textContent='Кадр '+Math.floor(tick)+' / '+limit(selected,compareOld())+'　·　'+(tick/60).toFixed(2)+' с　·　'+(selected.src==='LB'?'Last Barricade':selected.src)
 el('play').textContent=playing?'Пауза':'Пуск'
 let v=gownTest.view
 if(prv!==selected){v.hair?.reset();prv=selected}
 bank.clear();bank.run(selected,tick,{legacy:compareOld(),exit:el('exit').value});v.gownPSD.update(dt,true);v.dirty=true;v.cloth();if(selected.src!=='LB')clearance(selected,tick);gownTest.root.updateMatrixWorld(true);v.hair?.update(dt)
}
function setup(gl){
 bank=motionBank13(gl);clearance=gownClearance13(gl.scene);saved=gownTest.view.hair;ready=true
 refresh();dbfile("get",null,"gun").then(f=>attach(f,false)).catch(()=>{});dbfile('get').then(f=>f&&load(f,false)).catch(()=>msg('Браузер ограничил сохранение библиотеки'))
}
function start(){if(new URLSearchParams(location.search).has('lab')){setStage(explicitStage=6);beginPlay()}}
function reset(){
 active=null;last=null;fade=null;pending=null;combat=0;queue=[];desired=null;c.custom13=false;c.cfg.capacity=6;c.weapon.id='shotgun'
 wpAmmo=[[6,36],[12,48]]
 show=stage===6&&!debugMode
 if(ready){bank.clear();pg.visible=false;el('weapon').value=0;el('weapon').onchange()}
}
function menu(paused){
 open=!!(paused&&show&&stage===6&&ready&&!debugMode)
 panel.hidden=!open;entry.hidden=!(paused&&!show&&stage===6&&ready&&!debugMode)
 if(open){pauseHint.style.display='none';document.body.style.cursor='auto'}
}
entry.onclick=()=>{show=true}
el('settings').onclick=()=>{show=false;bank.clear();gownUpdate(0)}
addEventListener('keydown',e=>{
 if(open&&e.target.closest?.('#lb13')){e.stopImmediatePropagation();return}
 if(stage===6&&state==='play'&&!debugMode&&(e.code==='KeyV'||e.code==='Escape')){show=true;if(document.pointerLockElement)document.exitPointerLock()}
},true)
panel.addEventListener('mousedown',e=>e.stopPropagation())
panel.addEventListener('click',e=>e.stopPropagation())
el('resume').onclick=()=>{
 if(w()&&!libReady)return msg('Подключите HTML с пистолетными движениями')
 if(selected?.main&&el('pack').value==='main'&&!get('idle',w())?.main)setMain();playing=false;show=false;open=false;panel.hidden=true;bank.clear();last=null;fade=null
 if(WP!==w())equip(w(),true)
 else if(c.custom13||custom()){queue=[];active=null;c.input.clear();c.reload.clear();c.enter('IDLE');c.lift=0;c.custom13=custom()}
 aud();if(AC?.state==='suspended')AC.resume();captureMouse()
}
let wpAmmo=[[6,36],[12,48]]
function rounds(full){
 const i=w(),n=full?MAG[i]:0
 wpAmmo[i]=[n,i?48:36]
 if(i===WP){c.weapon.load(...wpAmmo[i]);mirror(c);hudAmmo()}
 msg('После возврата в игру · '+n+' / '+wpAmmo[i][1])
}
el('empty').onclick=()=>rounds(false)
el('fill').onclick=()=>rounds(true)
const old={};for(let k of ['trigger','aim','advance','pose'])old[k]=c[k].bind(c)
const oldReload=c.reload.begin.bind(c.reload)
function custom(){return !debugMode&&(WP===1||Object.keys(cat).some(k=>get(k)))}
const lb={idle:'LB-idle',ads:'LB-ads',up:'Shotgun_Idle_To_ADS',down:'Shotgun_ADS_To_Idle',fire:'Shotgun_ADS_Fire_A',start:'LB-start',insert:'LB-insert',end:'LB-end'}
const pistol={idle:'004-0000',up:'219-0140',ads:'219-0160',down:'219-0161',fire:'219-1100',dry:'219-1120',reload:'219-1200',empty:'219-1201',draw:'219-1301',away:'219-1311'}
function resolve(k){return get(k)||clip((WP?pistol:lb)[k])}
function switchNow(n){
 wpAmmo[WP]=[c.weapon.ammo,c.weapon.reserve];AM[WP]=c.weapon.ammo
 WP=n;c.cfg.capacity=MAG[n];c.weapon.id=n?'pistol':'shotgun';c.weapon.load(...wpAmmo[n]);c.buffer.clear()
 c.reload.clear();c.input.clear();c.custom13=custom();c.lift=0;combat=0;active=null;queue=[];pending=null
 c.enter('IDLE');mirror(c);applyW();pg.visible=false;hudAmmo()
 if(resolve('draw'))schedule(['draw'])
}
function equip(n,force=false){
 if(!ready||n===WP||n===2||n===1&&!libReady||!force&&(c.firing||c.reload.active||pending!==null&&pending!==undefined))return
 if(!force&&resolve('away')){pending=n;schedule(['away'])}else switchNow(n)
}
const states={fire:'FIRE',pump:'PUMP',up:'IDLE_TO_ADS',down:'ADS_TO_IDLE',dry:'EMPTY_CLICK',reload:'RELOAD_START',empty:'RELOAD_START',start:'RELOAD_START',insert:'RELOAD_INSERT',end:'RELOAD_END',draw:'WEAPON_EQUIP',away:'WEAPON_HOLSTER'}
function schedule(a){queue=a.slice();next()}
function next(){
 if(!queue.length){
  if(pending!=null){switchNow(pending);return}
  if(c.reload.active){c.reload.clear();c.emit('RELOAD_END_COMPLETE')}
  if(c.input.right&&c.lift<1){schedule(['up']);return}
  if(!c.input.right&&c.lift>0){schedule(['down']);return}
  active=null;c.enter(c.input.right?'ADS':'IDLE')
  if(c.input.right&&c.buffer.consume(c.clock))c.trigger()
  return
 }
 let k=queue.shift(),r=resolve(k)
 if(!r)return next()
 let x=tune(r),duration=(x.b-x.a+1)/(60*x.rate)
 active={k,r,x,duration,fromIdle:reload132(r)&&!c.lift?(cfg.idle||'004'):null,event:(x.event-x.a)/(60*x.rate),sent:false}
 c.custom13=true;c.cycle=duration;c.enter(states[k]);if(k==='fire'||k==='pump')c.cycle=duration
 event()
}
function event(){
 let a=active;if(!a||a.sent||c.t+1e-8<a.event)return
 a.sent=true;let k=a.k
 if(k==='fire'&&c.weapon.commit()){combat=3;c.emit('FIRE_COMMIT')}
 else if(k==='dry')c.emit('DRY_CLICK')
 else if(k==='insert'||k==='reload'||k==='empty'){
  let n=0;while(c.weapon.insert()){n++;if(k==='insert')break}
  if(n)c.emit('SHELL_INSERTED',{count:n})
 }else c.emit('MARKER_'+k.toUpperCase())
}
c.trigger=function(){
 if(!custom())return old.trigger()
 if(c.paused||c.reload.active)return
 if(active){if(active.k==='up')c.buffer.put(c.clock);return}
 if(!c.input.right){c.reload.begin();return}
 if(!c.weapon.ammo){if(resolve('dry'))schedule(['dry']);else c.emit('DRY_CLICK');return}
 schedule(resolve('pump')?['fire','pump']:['fire'])
}
c.aim=function(down){
 if(!custom())return old.aim(down)
 if(!down)c.buffer.clear()
 if(active){if(c.reload.active)c.reload.interrupt=down;return}
 if(down&&!c.lift)schedule(['up']);if(!down&&c.lift)schedule(['down'])
}
c.reload.begin=function(){
 if(!custom())return oldReload()
 if(active||c.paused||!c.weapon.canLoad)return
 c.reload.clear();c.reload.active=true;c.emit('RELOAD_BEGIN')
 let list=[]
 if(c.lift&&!get('reload')?.main)list.push('down')
 if(!c.weapon.ammo&&get('empty'))list.push('empty')
 else if(get('reload'))list.push('reload')
 else if(WP)list.push(c.weapon.ammo?'reload':'empty')
 else list.push('start','insert','end')
 schedule(list)
}
c.advance=function(dt){
 if(!custom()){c.custom13=false;return old.advance(dt)}
 c.custom13=true;if(c.paused)return
 combat=Math.max(0,combat-dt)
 for(let j=0;j<40&&dt>0;j++){
  let a=active,step=a?Math.min(dt,Math.max(0,a.duration-c.t)):dt
  c.t+=step;c.clock+=step;c.camera.update(c,step);dt-=step
  if(!a)break
  if(a.k==='up'||a.k==='down')c.lift=a.k==='up'?c.t/a.duration:1-c.t/a.duration
  event()
  if(c.t+1e-8<a.duration)break
  if(a.k==='up')c.lift=1
  if(reload132(a.r)){c.lift=+!!c.input.right;combat=0}
  if(a.k==='down'){c.lift=0;if(combat>0||!c.reload.active)combat=2.5}
  if(a.k==='insert'&&c.weapon.canLoad&&!c.reload.interrupt)queue.unshift('insert')
  next()
 }
}
function current(){
 let k=active?.k||(c.input.right?'ads':combat>0&&get('combat')?'combat':'idle')
 let r=active?.r||resolve(k)
 if(!r)return null
 let x=active?.x||tune(r),z=c.t*60*x.rate
 const exit=reload132(r)?(c.input.right?'ads':cfg.idle||'004'):null
 return {r,x,exit,fromIdle:active?.fromIdle,f:x.a+Math.min(x.b-x.a,!active&&x.loop?z%(x.b-x.a+1):z),id:r.id+'/'+c.serial}
}
c.pose=function(){
 if(!c.custom13)return old.pose()
 return {id:'up',time:c.lift*.25}
}
function pose(dt){
 if(!ready)return
 if(!custom()){if(last){bank.clear();last=null;gownTest.view.lastPose=null}return}
 let m=current();if(!m)return
 let v=gownTest.view
 const reroute=last&&last.id===m.id&&last.exit!==m.exit&&m.f>188
 const follow=last&&last.exit&&last.id!==m.id&&fade&&fade.t<fade.d
 if(last&&(last.id!==m.id||reroute)){
  const loopExit=last.r.main&&last.r.cat==='idle'&&m.r.cat==='up'&&last.f>0
  fade={src:last.snap,t:0,d:Math.max(m.x.in,last.x.out,loopExit?.125:0,reroute||follow?.135:0,last.exit&&last.exit!==(c.input.right?'ads':cfg.idle||'004')?.135:0)}
 }
 bank.clear();bank.run(m.r,m.f,{exit:m.exit,fromIdle:m.fromIdle})
 if(fade&&fade.t<fade.d){
  fade.t+=dt;let alpha=LBMotion.smooth(Math.min(1,fade.t/fade.d))
  const lock=m.r.w&&m.r.main&&bank.customGun&&last?.r.w
  const wrist=bank.hand,gun=bank.pistol
  const rel=lock?wrist.matrixWorld.clone().invert().multiply(gun.matrixWorld):null
  for(let [o,p,q] of fade.src){o.position.lerp(p,1-alpha);o.quaternion.slerp(q,1-alpha)}
  if(lock){
   wrist.updateWorldMatrix(true,false)
   gun.parent.matrixWorld.clone().invert().multiply(wrist.matrixWorld).multiply(rel).decompose(gun.position,gun.quaternion,gun.scale)
  }
 }
 last={...m,snap:[...bank.controls.map(a=>a[0]),bank.gun,bank.pistol].map(o=>[o,o.position.clone(),o.quaternion.clone()])}
 v.gownPSD.update(dt,true);v.dirty=true;visible()
 for(let h of v.head)h.base.copy(h.bone.quaternion)
}
return {postCloth(){if(last&&last.r.src!=='LB')clearance(last.r,last.f)},setup,start,menu,preview,camera,equip,pose,reset,get open(){return open},get bank(){return bank},muzzle:()=>bank.muzzle()}
}
// Pose-space clearance of the garment only. All positions below use the skin's original mesh units.
function basicClearance13(root){
 const jacket=root.getObjectByName('Hospital_Gown'),items=[]
 jacket.traverse(o=>{
  if(!o.isSkinnedMesh)return
  const {position,skinWeight,skinIndex}=o.geometry.attributes,indices=[]
  for(let i=0;i<position.count;i++)if(position.getZ(i)>11&&position.getZ(i)<33&&Math.abs(position.getY(i))<16)indices.push(i)
  items.push({o,position,skinWeight,skinIndex,indices,chest:o.skeleton.bones.findIndex(b=>b.name==='mixamorigSpine2')})
 })
 const m=new T.Matrix4(),a=new T.Matrix4(),inv=new T.Matrix4(),v=new T.Vector3()
 return function(){
  root.updateMatrixWorld(true)
  for(let {o,position,skinWeight,skinIndex,indices,chest} of items){
   let s=o.skeleton
   s.update()
   inv.fromArray(s.boneMatrices,chest*16).invert()
   for(let i of indices){
    const e=m.elements;e.fill(0)
    for(let j=0;j<4;j++){
     let w=skinWeight.array[4*i+j];if(!w)continue
     let k=skinIndex.array[4*i+j]*16
     for(let l=0;l<16;l++)e[l]+=w*s.boneMatrices[k+l]
    }
    a.multiplyMatrices(inv,m)
    v.fromBufferAttribute(position,i).applyMatrix4(a)
    if(v.z<13||v.z>32)continue
    const u=T.MathUtils.smoothstep(v.z,13,23),t=T.MathUtils.smoothstep(v.z,25,32)
    const x0=1.3-.6*u-1.45*t,y0=.15
    let x=v.x-x0,y=v.y-y0
    let radius=Math.hypot(x/(5.85+2.35*u-1.35*t),y/(7.1+2.12*u))
    if(radius>=1||radius<.1)continue
    let k=(1/radius-1)*T.MathUtils.smoothstep(v.z,13,18)*(1-T.MathUtils.smoothstep(v.z,28,32))
    v.x+=x*k;v.y+=y*k;v.applyMatrix4(a.invert())
    position.setXYZ(i,v.x,v.y,v.z)
   }
   position.needsUpdate=true
  }
 }
}


// Use a gravity-aligned skirt below the belt and progressively restore
// the shoulder PSD near the collar. Work in the skin's original units.
function gownClearance13(root){
 const previous=basicClearance13(root),surfaces=[]
 root.getObjectByName('Hospital_Gown').traverse(o=>{
  if(!o.isSkinnedMesh)return
  const {position,skinWeight,skinIndex}=o.geometry.attributes
  surfaces.push({o,position,origin:position.array.slice(),skinWeight,skinIndex})
 })
 const S=T.MathUtils.smoothstep,A=new T.Matrix4(),H=new T.Matrix4(),C=new T.Matrix4(),L=new T.Matrix4(),R=new T.Matrix4(),inv=new T.Matrix4()
 const v=new T.Vector3(),u=v.clone(),c=v.clone(),p=v.clone(),d=v.clone(),z=v.clone()
 return function(r,f){
  if(!r?.main)return previous()
  if(r.cat==='idle'&&!r.w)return
  let influence=r.w?1:r.cat==='up'?S(f,0,r.end):r.cat==='down'?1-S(f,0,r.end):1
  if(influence===0)return
  root.updateMatrixWorld(true)
  for(let {o,position,origin,skinIndex,skinWeight} of surfaces){
   const sk=o.skeleton;sk.update()
   const sm=sk.boneMatrices,get=(m,n)=>m.fromArray(sm,16*sk.bones.findIndex(b=>b.name==='mixamorig'+n))
   get(H,'Hips');get(C,'Spine2');get(L,'LeftUpLeg');get(R,'RightUpLeg')
   const up=z.set(0,1,0).transformDirection(root.matrixWorld)
   const dir=d.set(1,0,0).transformDirection(H);dir.addScaledVector(up,-up.dot(dir)).normalize()
   const right=c.crossVectors(up,dir).normalize()
   const scale=u.setFromMatrixColumn(H,0).length()
   inv.makeBasis(dir,right,up).scale(u.setScalar(scale))
   inv.setPosition(p.set(0,0,4).applyMatrix4(H).addScaledVector(up,-4*scale))
   for(let i=0;i<position.count;i++){
    const x=origin[i*3],y=origin[i*3+1],h=origin[i*3+2]
    if(h>32.5)continue
    const width=1-S(Math.abs(y),10.6,14.6)
    const amount=influence*(1-S(h,26.5,32.45))*(1-(1-width)*S(h,15,19))
    if(amount<=.0001)continue
    const e=A.elements;e.fill(0)
    for(let a=i*4;a<i*4+4;a++){
     let w=skinWeight.array[a];if(!w)continue
     let off=skinIndex.array[a]*16
     for(let j=0;j<16;j++)e[j]+=w*sm[off+j]
    }
    const bend=1-S(h,-19,9)
    const leg=r.w?.15:1
    const fx=x*(1+.075*bend+.084*leg*bend),fy=y*(1+.015*bend+.125*bend*leg)
    v.set(fx,fy,h).applyMatrix4(inv)
    u.set(x*1.125,y*1.085,h).applyMatrix4(C)
    const chest=S(h,1,26)
    v.lerp(u,chest)
    if(h<4){
     p.set(fx,fy,h).applyMatrix4(y>0?L:R)
     v.lerp(p,(1-S(h,-19,4))*.52*S(Math.abs(y),0,8))
    }
    if(!r.w)v.addScaledVector(dir,scale*3.65*bend)
    if(!r.w&&h<12)v.addScaledVector(dir,Math.sign(x)*scale*1.55*(1-S(h,2,12))*S(Math.abs(x),0,8))
    const base=p.fromBufferAttribute(position,i)
    const dx=base.x-x,dy=base.y-y,dz=base.z-h
    v.addScaledVector(u.set(dx,dy,dz).transformDirection(A),Math.min(.56,Math.hypot(dx,dy,dz))*.22*scale)
    if(Math.abs(A.determinant())<1e-12)continue
    v.applyMatrix4(A.invert())
    base.lerp(v,amount)
    position.setXYZ(i,base.x,base.y,base.z)
   }
   position.needsUpdate=true
  }
  previous()
 }
}
