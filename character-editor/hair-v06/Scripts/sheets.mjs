import path from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
export async function run(browser,mode,root){
 const dest=path.join(root,'Output/v06_Review'),folder=path.join(dest,'Comparisons'),report=path.join(root,'Reports/v06')
 const page=await browser.newPage({viewport:{width:1380,height:940}})
 if(mode==='review'){
  const base=process.argv[3]?path.resolve(process.argv[3]):dest
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('requestfailed',r=>errors.push(r.url()))
  await page.goto(pathToFileURL(path.join(base,'REVIEW.html')).href)
  const check=async()=>page.evaluate(async()=>{for(const i of document.images)await i.decode()})
  await check()
  await page.screenshot({path:path.join(report,'gallery.png')})
  const counts={}
  for(const id of ['scene','plate']){
   counts[id]=await page.locator('#'+id+' option').count()
   for(let i=0;i<counts[id];i++){
    await page.selectOption('#'+id,{index:i})
    await check()
    if(id==="plate"&&[0,1,16,18].includes(i))await page.locator("#sheet").screenshot({path:path.join(report,"sheet"+i+".png")})
   }
  }
  await page.click('#switch')
  for(let i=0;i<counts.scene;i++){await page.selectOption('#scene',{index:i});await check()}
  for(const name of ['orbit','lamp','zoom','game','slow']){
   await page.selectOption('#film',name)
   await page.waitForFunction(k=>document.querySelector('#movie').dataset.ready===k,name)
   await page.evaluate(()=>{let e=document.querySelector('#frame');e.value='14';e.dispatchEvent(new Event('input'))})
   // file:// images are opaque origins. Inspect the actual composited pixels.
   const movie=await page.locator('#movie').screenshot()
   const signal=await page.evaluate(async src=>{
    const rendered=new Image()
    rendered.src=src
    await rendered.decode()
    const canvas=document.createElement('canvas')
    canvas.width=672;canvas.height=376
    const c=canvas.getContext('2d')
    c.drawImage(rendered,0,0,672,376)
    return [0,336].every(x=>{const a=c.getImageData(x,0,336,376).data.filter((_,i)=>!(i%4));return new Set(a).size>24})
   },'data:image/png;base64,'+movie.toString('base64'));assert(signal)
   if(name==='orbit')await page.locator('#movie').screenshot({path:path.join(report,'orbit.png')})
  }
  await page.locator('#slider').press('ArrowRight')
  assert.equal(await page.locator('#slider').inputValue(),'51')
  const links=await page.evaluate(()=>[...document.links].map(a=>a.getAttribute('href')))
  for(const href of links)if(!href.startsWith('#'))assert(fs.existsSync(path.resolve(base,href)),href)
  await page.setViewportSize({width:380,height:820})
  await page.reload();await check();await page.evaluate(()=>scrollTo(0,0))
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.screenshot({path:path.join(report,'gallery_mobile.png')})
  assert.deepEqual(errors,[])
  console.log(counts)
  fs.writeFileSync(path.join(report,base===dest?'gallery.json':'repo_gallery.json'),JSON.stringify({counts,links,errors},null,2))
  await page.close()
  return
 }
 fs.mkdirSync(path.join(folder,'Frames'),{recursive:true})
 const shots=[],slides=[],versions=['v04','v05','v06']
 const tri=(name,title,rect)=>versions.map(tag=>({file:'Renders/v06/'+tag+'/'+name+'.png',title:tag.toUpperCase()+'    /    '+title,rect}))
 const sheet=(key,title,desc,c,w,h,items)=>shots.push({name:'comparison_'+key+'.webp',title,desc,c,w,h,items})
 const same='Три версии  /  одна камера, экспозиция и схема света для каждого ряда.'
 const list=[
 ['front','Анфас','studio'],['back','Вид сзади','back'],['left','Левый профиль','left'],['right','Правый профиль','right'],['L45','Поворот +45°','L45'],['R45','Поворот −45°','R45'],['top','Сверху','top'],['crown','Макушка','studio_crown'],['parting','Пробор','studio_parting'],['hairline','Контур лба','hairline'],['bangs','Чёлка','studio_bangs'],['temples','Виски','temple','templeR'],['strands','Деталь прядей','studio_strands'],['tips','Кончики','tipsLight','tips'],['nape','Затылок','nape'],['material','Отражения','studio_side','studio_bright','studio_soft','studio_rim'],['third_person','Игровые камеры','third_person','over_shoulder','rear_close','rear_three_quarter'],['flashlight','Игровой свет','flashlight','hospital','dark_corridor','emergency','fluorescent'],['length','Длина у шеи','studio','nape'],['all_defects','Контрольные участки','studio_bangs','studio_parting','temple','tipsLight','nape'],['below','Снизу','low','under','low60'],['rear','За ушами','backProfile','backProfileR'],['lighting','Веб-просмотр','day','rim','bright','front'],['background','Кончики на разных фонах','tip_white','tip_grey','tip_black','tip_colored'],['base','Основа','base','baseBack','baseSide','baseTop'],['motion','Проверка поз','pose_yaw_L','pose_yaw_R','pose_shrug','pose_combined'],['render','Повторный импорт и EEVEE','reimport','eevee'],['orbit','Обзор 360°','grid_all'],['clearance','Вид изнутри и сечение','grid_section','grid_insideOnly']]
 for(const [key,title,...names] of list){
  const macro=['crown','parting','strands','bangs'].includes(key)
  const game=['third_person','flashlight'].includes(key)
  const grid=names[0].startsWith('grid')
  const crop=key==='length'
  const w=grid?1060:macro?944:game?750:Math.min(736,names.length>2?520:624)
  const h=grid?1562:macro?w*.75:game?422:crop?370:Math.round(w*1.155)
  let desc=game?'Симуляция в Blender. Положение камеры и источники света совпадают для каждой тройки.':grid?'8 азимутов с шагом 45°, 11 высот от +75° до −75°. Сечение применяется только при диагностике.':same
  sheet(key,title,desc,3,w,Math.round(h),names.flatMap(name=>tri(name,names.length>1?name:title,crop?(name==='studio'?[108,456,632,375]:[98,375,524,311]):undefined)))
 }
 sheet('bump','Переход от макушки к виску','Верхняя часть силуэта справа от зрителя. Контроль по студийному кадру и приближению к чёлке.',3,625,435,[...tri('studio','Студия',[373,44,298,205]),...tri('studio_bangs','Чёлка',[345,0,622,425])])
 const dataIn=(file)=>'data:image/png;base64,'+fs.readFileSync(path.join(root,file)).toString('base64')
 const measure=versions.map(tag=>JSON.parse(fs.readFileSync(path.join(dest,'Measurements',tag+'.json'),'utf8')))
 const trace=await page.evaluate(async({sets,stats})=>{
  const c=document.createElement('canvas'),p=c.getContext('2d')
  c.width=1912;c.height=1300
  p.fillStyle='#11161b';p.fillRect(0,0,c.width,c.height)
  const colors=['#ffbb63','#db88f9','#70e7cd']
  const text=(x,y,s,color='#ebeef2',n=24)=>{p.fillStyle=color;p.font='500 '+n+'px Segoe UI';p.fillText(s,x,y)}
  text(31,53,'LAST BARRICADE    /    ПРОФИЛЬ ВОЛОС',undefined,32)
  colors.forEach((v,i)=>text(1410+155*i,53,'V0'+(i+4),v,31))
  for(let col=0;col<3;col++){
   let x=28+col*626;text(x,104,['Спереди','Сбоку','Сзади'][col])
   const a=document.createElement('canvas');a.width=608;a.height=700;const ctx=a.getContext('2d',{willReadFrequently:true})
   for(let j=0;j<3;j++){
    const im=new Image();im.src=sets[col][j];await im.decode();ctx.drawImage(im,0,0)
    const b=ctx.getImageData(0,0,608,700).data
    p.fillStyle=colors[j];p.globalAlpha=.88
    for(let i=1;i<699;i++)for(let k=1;k<607;k++){
     const l=(i*608+k)*4
     if(b[l]<131&&[l-4,l+4,l+2432,l-2432].some(q=>b[q]>=131))p.fillRect(k+x,i+119,1.35,1.35)
    }
   }
   p.globalAlpha=1
  }
  text(32,873,'Высота верхнего контура Y, мм     /     X от +15 до +49 мм')
  for(let i=0;i<3;i++){
   const m=stats[i]
   p.lineWidth=3;p.strokeStyle=colors[i];p.beginPath()
   for(const [x,y] of m.curve0)if(x>=15&&x<=49)p.lineTo(45+24*(x-15),922+(1008-y)*8)
   p.stroke()
   text(955+i*311,931,'V0'+(i+4),colors[i],29)
   text(955+i*311,984,'Ширина   '+m.width.toFixed(1))
   text(955+i*311,1031,'Высота   '+m.height.toFixed(1))
   text(955+i*311,1078,'Верх Y   '+m.ymax.toFixed(1))
   text(955+i*311,1125,'Перед Y   '+m.zones.front[1][1][3].toFixed(1))
  }
  for(let x=15;x<=49;x+=4)text(33+24*(x-15),1213,String(x),'#adbcc7',20)
  text(32,1266,'Сверху — границы на белом фоне при пороге R < 131. Внизу — измерения рядов карт по альфе, единицы в мм.','#b7c1cc')
  return c.toDataURL('image/webp',.97)
 },{sets:['outline','outlineSide','outlineRear'].map(n=>tri(n,n).map(i=>dataIn(i.file))),stats:measure})
 fs.writeFileSync(path.join(folder,'comparison_silhouette.webp'),Buffer.from(trace.split(',')[1],'base64'))
 const roots=await page.evaluate(stats=>{
  const c=document.createElement('canvas');c.width=1800;c.height=800
  const p=c.getContext('2d');p.fillStyle='#10171d';p.fillRect(0,0,1800,800)
  p.font='27px Segoe UI';p.fillStyle='#eef4f7'
  p.fillText('Верхние пряди   /   начало направляющей → первый плотный ряд, проекция XZ при Y корня > 970 мм',28,54)
  stats.forEach((s,i)=>{
   p.fillStyle='#b8ccd9';p.fillText('V0'+(i+4),i*596+56,121)
   for(let [x,y,z,X,Y,Z,l,zone] of s.roots){
    const cx=300+i*594
    p.globalAlpha=.47;p.strokeStyle='#9aa9b6';p.beginPath();p.moveTo(cx+4*x,415+3.4*z);p.lineTo(cx+4*X,415+3.4*Z);p.stroke()
    p.globalAlpha=.74;p.fillStyle=['#ffd08e','#cc98e5','#77e8d2'][l];p.beginPath();p.arc(cx+4*X,415+3.4*Z,2.4,0,7);p.fill()
   }
   p.globalAlpha=1
  })
  p.fillStyle='#c2d0db';p.fillText('Золото — плотные карты, сиреневый — второй ряд, бирюза — детали. Лоб внизу. Масштаб одинаков для версий.',28,760)
  return c.toDataURL('image/webp',.96)
 },measure)
 fs.writeFileSync(path.join(folder,'comparison_roots.webp'),Buffer.from(roots.split(',')[1],'base64'))
 const data=entry=>({...entry,data:'data:image/png;base64,'+fs.readFileSync(path.join(root,entry.file)).toString('base64')})
 const save=(file,url)=>{assert(url.startsWith('data:image/webp;'));fs.writeFileSync(path.join(folder,file),Buffer.from(url.split(',')[1],'base64'))}
 for(const [i,s] of shots.entries()){
  const out=await page.evaluate(async({w,h,c,title,desc,items,number})=>{
   const el=document.createElement('canvas'),p=el.getContext('2d')
   const pad=36,gap=16
   el.width=pad*2+w*c+gap*(c-1);el.height=157+Math.ceil(items.length/c)*(h+68)+22
   p.imageSmoothingQuality='high'
   p.fillStyle='#11161b';p.fillRect(0,0,el.width,el.height)
   const type=(str,x,y,f,color,max=el.width-pad*2)=>{p.fillStyle=color;p.font=f+'px "Segoe UI", sans-serif';p.fillText(str,x,y,max)}
   type('LAST BARRICADE     /     HAIR      /      V06                                     REVIEW     '+number,pad,40,'600 18','#8ad2bf')
   type(title,pad,92,'600 37','#f6f7f6')
   type(desc,pad,131,'400 20','#bbc6cd')
   for(const [index,entry] of items.entries()){
    const im=new Image();im.src=entry.data;await im.decode()
    const x=pad+index%c*(w+gap), y=157+Math.floor(index/c)*(h+68)
    p.fillStyle='#1b222a';p.fillRect(x,y,w,h+45)
    const [sx,sy,sw,sh]=entry.rect||[0,0,im.width,im.height],z=Math.min(w/sw,h/sh)
    p.drawImage(im,sx,sy,sw,sh,x+(w-sw*z)/2,y+(h-sh*z)/2,sw*z,sh*z)
    type(entry.title,x+13,y+h+30,'600 19',entry.title.startsWith('04')?'#c5ced5':'#9ae2ca',w-26)
   }
   return el.toDataURL('image/webp',.96)
  },{...s,items:s.items.map(data),number:String(i+1).padStart(2,'0')})
  save(s.name,out)
 }
 const extras=[{name:'comparison_silhouette.webp',title:'Наложение контуров',desc:'Три вида и верхняя огибающая в одной системе координат.'},{name:'comparison_roots.webp',title:'Положение корней',desc:'Первая плотная строка каждого пучка в проекции сверху.'}];shots.splice(1,0,...extras)
 const scenes=[['studio','Анфас · Cycles'],['studio_parting','Пробор крупно'],['studio_bangs','Чёлка'],['portrait','Портрет · Cycles','portrait'],['hairline','Контур лба'],['noBang','Без внешних прядей'],['temple','Висок −57°'],['templeR','Висок +57°'],['nape','Затылок · Cycles'],['rear','Под затылком'],['back','Сзади'],['baseBack','Основа сзади'],['base','Основа спереди'],['part','Пробор'],['top','Сверху'],['low','Взгляд снизу'],['front','Анфас · Three.js'],['rim','Контровой свет'],['tipsLight','Кончики на светлом фоне'],['over_shoulder','Из-за плеча','over_shoulder']]
 for(const [k,t,old] of scenes){
  let dim=''
  for(const [a,entry] of tri(k,t).entries()){
   const [w,h,url]=await page.evaluate(async uri=>{
    const im=new Image();im.src=uri;await im.decode();const el=document.createElement('canvas')
    el.width=im.width;el.height=im.height;el.getContext('2d').drawImage(im,0,0)
    return [im.width,im.height,el.toDataURL('image/webp',.985)]
   },data(entry).data)
   if(dim)assert.equal(dim,w+'/'+h)
   dim=w+'/'+h
   save('Frames/'+k+'_0'+(a+4)+'.webp',url)
  }
  slides.push({k,t,dim})
 }
 const catalog={slides,shots:shots.map(({name,title,desc})=>({name,title,desc}))}
 fs.writeFileSync(path.join(report,'sheets.json'),JSON.stringify(shots,null,2))
 const template=fs.readFileSync(path.join(dest,'Scripts','review.template.html'),'utf8')
 fs.writeFileSync(path.join(dest,'REVIEW.html'),template.replace('__CATALOG__',JSON.stringify(catalog)))
 console.log(shots.length,slides.length)
 await page.close()
}
