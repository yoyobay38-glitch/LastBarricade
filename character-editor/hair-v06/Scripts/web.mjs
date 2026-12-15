import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from '../../../Scripts/v04/node_modules/playwright-core/index.mjs'
import assert from 'node:assert/strict'
const dir=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(dir,'../../..'),v4=path.join(root,'Scripts/v04'),three=path.join(v4,'node_modules/three')
const get=(p)=>fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'')
const R=path.join(root,'Reports/v06'),G=path.join(root,'Renders/v06')
const filename=t=>path.join(root,['v04','v05','v06'].includes(t)?'Output/'+t+'_Review/Heroine_Hair_Prototype_'+t+'_WavyShag.glb':'Prototypes/v06/'+t+'.glb')
const dump=(name,o)=>fs.writeFileSync(path.join(R,name+'.json'),JSON.stringify(o,null,2))
const [mode,...tags]=process.argv.slice(2)
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--disable-background-networking']})
async function publicView(tag){
 const page=await browser.newPage({viewport:{width:980,height:850},serviceWorkers:'block'})
 const events=[],result={tag,events}
 page.on('pageerror',e=>events.push(e.message.slice(0,160)))
 page.on('requestfailed',r=>events.push([r.url().slice(0,115),r.failure()?.errorText]))
 try{
  await page.goto('https://gltf-viewer.donmccurdy.com/',{waitUntil:'domcontentloaded',timeout:25000})
  await page.waitForTimeout(1400)
  result.title=await page.title();result.input=await page.locator('input[type=file]').count()
  const file=page.locator('input[type=file]').first()
  assert(result.input)
  await page.context().setOffline(true)
  await page.route('https://**/*',r=>r.abort())
  await file.setInputFiles(filename(tag))
  await page.waitForTimeout(4500)
  result.canvas=await page.locator('canvas').count()
  result.body=(await page.locator('body').innerText()).slice(0,250)
  await page.screenshot({path:path.join(G,tag,'don.png')})
  if(result.canvas){
   const m=page.mouse, wait=()=>page.waitForTimeout(950)
   const drag=async(button,x,y)=>{await m.move(420,420);await m.down({button});await m.move(420+x,420+y,{steps:10});await m.up({button});await wait()}
   await drag('left',98,-77)
   await page.screenshot({path:path.join(G,tag,'donAim.png')})
   await drag('right',0,211)
   await m.move(420,420);await m.wheel(0,-2600);await wait()
   const shot=async k=>page.screenshot({path:path.join(G,tag,'don'+k+'.png'),clip:{x:173,y:76,width:529,height:716}})
   await shot('Front')
   await drag('left',101,0);await shot('Temple')
   await drag('left',-202,0);await shot('TempleR')
   await drag('left',-155,0);await shot('Rear')
   await drag('left',-43,0);await shot('Back')
   await drag('left',299,105);await shot('Crown')
  }
 }catch(e){result.error=e.message.slice(0,260)}
 result.sha256=(await import('node:crypto')).createHash('sha256').update(fs.readFileSync(filename(tag))).digest('hex');dump(tag+'_don',result);console.log(JSON.stringify(result).slice(0,870));await page.close()
}
let server
try{
if(mode==='sheets'||mode==='review')await (await import('./sheets.mjs')).run(browser,mode,root)
for(const tag of (mode==='review'?[]:tags)){
 if(!/^(v0[456]|i\d{2})$/.test(tag))throw Error('Unknown review tag')
 const dest=path.join(G,tag);fs.mkdirSync(dest,{recursive:true})
 if(mode==='public'){await publicView(tag);continue}
 const page=await browser.newPage()
 page.on('pageerror',e=>console.error(e.message))
 const vn=get(path.join(v4,'viewer.js')).replace('antialias:true','antialias:'+(mode!=='noaa')).replace(" window.frame('webgl')",get(path.join(dir,'sweep.js'))+"\n window.frame('webgl')")
 server=http.createServer((req,res)=>{
  const name=req.url.slice(1)
  const p=!name?path.join(v4,'viewer.html'):name==='model.glb'?filename(tag):name.endsWith('.js')&&path.resolve(three,name).startsWith(three+path.sep)?path.resolve(three,name):null
  if(name==='viewer.js'){res.writeHead(200,{'Content-Type':'text/javascript'});res.end(vn.replace("location.host==='local.test'","location.hostname==='127.0.0.1'"));return}
  if(!p||!fs.existsSync(p)){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html':p.endsWith('.glb')?'model/gltf-binary':'text/javascript','Content-Length':fs.statSync(p).size})
  fs.createReadStream(p).pipe(res)
 })
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
 await page.goto('http://127.0.0.1:'+server.address().port+'/')
 await page.waitForFunction(()=>!!window.inspect5||!!window.problem,null,{timeout:50000})
 let status=await page.evaluate(()=>window.problem||window.info)
 if(typeof status=='string')throw Error(status)
 const report={status,sha256:(await import('node:crypto')).createHash('sha256').update(fs.readFileSync(filename(tag))).digest('hex')}
 if(mode==='zones'&&status.hair.length>6)throw Error('Use zones only for unsplit diagnostic passes p01-p06. For split meshes use full.')
 if(mode==='zones'){
  const name=tag==='v04'?path.join(root,'Reports/v04/Review_layout.json'):path.join(R,tag+'_layout.json')
  await page.evaluate(a=>window.plan=a,JSON.parse(get(name)).cards)
 }
 const save=(n,d)=>fs.writeFileSync(path.join(dest,n+'.png'),Buffer.from(d.split(',')[1],'base64'))
 if(mode==='film'||mode==='noaa'){
  report.tests={}
  if(mode==='film')for(const k of ['slow','orbit','lamp','zoom','game']){
   const uri=await page.evaluate(k=>film(k),k);assert(uri.startsWith('data:image/webp')&&uri.length>100000,'empty sequence')
   fs.writeFileSync(path.join(dir,'../Videos',tag+'_'+k+'.webp'),Buffer.from(uri.split(',')[1],'base64'))
  }
  for(const k of mode==='film'?['all','coverage','noMip','linear','pm','mask','blend','reverse','noFibres','diffuse','clip','noTransparent','meshonly']:['all']){
   report.tests[k]=await page.evaluate(n=>temporal(n),k)
  }
  assert(report.tests.all.every(q=>q[2]>0),'invalid temporal data');dump(tag+'_'+mode,report);await page.close();server.close();continue
 }
 if(mode==='outline'){
  for(const [name,yaw] of [['outline',0],['outlineRear',180],['outlineSide',90]]){
   const {data,...info}=await page.evaluate(a=>inspect5(a,0,.47,.894,0,0,'outline'),yaw);save(name,data);report[name]=info
  }
  dump(tag+'_outline',report);await page.close();server.close();continue
 }
 if(mode==='section'){
  for(const k of ['section','sectionBase','insideOnly']){
   const {data,...info}=await page.evaluate(mode=>grid5(mode),k);save('grid_'+k,data);report[k]=info
  }
  for(const [name,yaw,elev] of [['underLeft',90,-45],['underRight',270,-45],['underNape',180,-60],['vertical',0,-75]]){
   const {data,...info}=await page.evaluate(([q,e])=>inspect5(q,e,.372,.928,-.01,0,'section'),[yaw,elev]);save(name,data);report[name]=info
  }
  dump(tag+'_section',report);await page.close();server.close();continue
 }
 const shots={front:[],hairline:[0,4,.178,.967,.032],part:[-5,52,.196,.993,-.006],temple:[-57,0,.201,.928,.006,-.029],templeR:[57,0,.201,.928,.006,.029],rear:[149,-5,.269,.896,-.038],back:[180,0,.48,.892],low:[0,-49,.381,.927],top:[0,81,.324,.957],base:[0,0,.359,.936,0,0,'base']}
 if(mode==='full'||mode==='pre'){
 for(const [n,k] of Object.entries({cap:'cap',cards:'cards',detail:'detail',main:'main',bald:'bald',noCap:'noCap',noDetail:'noDetail',cull:'cull',normalOff:'normalOff',reverse:'reverse',wDepth:'wDepth',solid:'solid',mask:'mask',blend:'blend',lowmask:'lowmask',noAniso:'noAniso',noSpec:'noSpec',clip:'clip'})){
  shots[n]=[0,22,.267,.967,.016,0,k]
 }
 Object.assign(shots,{tips:[160,0,.26,.845,-.033],tipsLight:[160,0,.26,.845,-.033,0,'light'],right:[90,0],left:[270,0],side:[45,0],sideL:[315,0],low15:[0,-15],low30:[0,-30],low45:[0,-45],low60:[0,-60],low75:[0,-75],near:[0,0,.278,.952],game:[180,0,1.25,.794],lowCull:[0,-49,.381,.927,0,0,'cull'],lowReverse:[0,-49,.381,.927,0,0,'reverse'],bright:[0,0,.47,.894,0,0,'bright'],rim:[0,0,.47,.894,0,0,'rim'],day:[0,0,.47,.894,0,0,'day'],baseSide:[-90,0,.314,.925,0,0,'base'],baseBack:[180,0,.399,.925,0,0,'base']})
 shots.baseline=[0,22,.267,.967,.016]
 Object.assign(shots,{both:[0,22,.267,.967,.016,0,'two'],noBang:[0,4,.178,.967,.032,0,'base'],baseThree:[140,0,.37,.904,0,0,'base'],backProfile:[-122,2,.351,.90,-.009],backProfileR:[122,2,.351,.9,-.009],baseTop:[0,78,.325,.956,0,0,'base'],under:[0,-35,.265,.949],lowBoth:[0,-49,.381,.927,0,0,'two'],crownCheck:[0,4,.178,.967,.032,0,'two']})
 }
 if(mode==='full'||mode==='pre'||mode==='look'){
  for(const k of ['white','black','colored','grey','reverse','noFibres','coverage','mask','blend','wDepth','noMip','linear','pm','lowmask','dim','noDetail','noBase','normalOff'])shots['tip_'+k]=[160,0,.26,.845,-.033,0,k]
  shots.overhead=[-9,52,.136,1.002,-.001];shots.soft=[0,0,.47,.894,0,0,'soft']
  shots.tipsLight=[160,0,.26,.845,-.033,0,'light']
 }
 if(mode==='zones'){
 for(let k of ['partbank','comb','sweep','crown','fall','veil','loose','hairlineArc','hairline','noDetail','cull','reverse','noAniso','noSpec','clip','wDepth','noCap','normalOff','mask','blend','base'])shots['z_'+k]=[0,4,.178,.967,.032,0,k]
 }
 for(const [key,params] of Object.entries(shots)){
  const {data,...inf}=await page.evaluate(a=>window.inspect5(...a),params);save(key,data);report[key]=inf
 }
 if(mode==='full'||mode==='pre'){
 const {data,...od}=await page.evaluate(()=>frame('overdraw'));save('overdraw',data);report.overdraw=od
 }
 if(mode==='full'){
 for(const type of ['all','base','bright','rim','game','near']){
 const {data,...d}=await page.evaluate(q=>window.grid5(q),type);save('grid_'+type,data);report[type+'_grid']=d
 }
 report.motion=await page.evaluate(()=>window.motion5())
 }
 dump(tag+'_'+mode,report)
 console.log(tag,report.front.calls,report.front.triangles,report.overdraw?.meanLayersAtHair,report.motion?.median)
 await page.close();server.close()
 }
}finally{server?.close();await browser.close()}
