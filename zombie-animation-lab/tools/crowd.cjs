const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:1140,height:710}});
  const errors=[];p.on('pageerror',err=>errors.push(String(err).slice(-200)));
  await p.goto('http://127.0.0.1:3000/');
  await p.waitForSelector('#loading[hidden]',{state:'attached',timeout:45000});
  const click=s=>p.evaluate(s=>document.querySelector(s).click(),s);
  await click('#count button:last-child');await click('#attack');await click('#kill');
  await p.waitForFunction(()=>document.querySelector('#state').textContent.includes('680'),null,{timeout:60000});
  console.log(await p.locator('#state').textContent());
  await p.screenshot({path:'bench-physical40.jpg',quality:90,timeout:60000});
  await click('#reset');await p.waitForFunction(()=>document.querySelector('#current').textContent==='IP_Run_Front');
  assert.equal(await p.locator('#count button.on').textContent(),'1');
  console.log('reset OK',errors);assert.equal(errors.length,0);
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
