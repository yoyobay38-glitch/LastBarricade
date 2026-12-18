const { chromium }=require('playwright');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-first-run','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:1280,height:800}});
  p.on('console',m=>console.log(m.type(),m.text().slice(0,200)));p.on('pageerror',err=>console.log('ERR',err));
  await p.goto('http://127.0.0.1:3000/');
  await p.waitForSelector('#loading[hidden]',{state:'attached'});
  console.log(await p.evaluate(()=>{const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2');return [gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),canvas.width,canvas.height];}));
  for(let i=0;i<4;i++){
   const result=await p.evaluate(async i=>{
    const f=()=>new Promise(requestAnimationFrame);
    document.querySelectorAll('#count button')[i].click();
    for(let n=0;n<6;n++)await f();
    const samples=[];
    let start=await f();
    for(let n=0;n<20;n++){let end=await f();samples.push(end-start);start=end;}
    return {i,avg:20000/samples.reduce((a,b)=>a+b),median:samples.sort((a,b)=>a-b)[10],stat:document.getElementById('stats').textContent};
   },i);
   console.log(result);
   await p.screenshot({path:'bench'+i+'.jpg',quality:92,timeout:60000});
  }
 }finally{await b.close();}
})();
