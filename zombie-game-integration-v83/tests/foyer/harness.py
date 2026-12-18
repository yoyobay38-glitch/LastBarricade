import os,sys,time,functools,json,threading
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from pathlib import Path
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def launch(p,folder,width=880,height=495,hook=True,freeze=True):
 global server
 server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=folder))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':width,'height':height})
 page.set_default_timeout(40000)
 page.on('pageerror',lambda e:print('ERROR',str(e)[:500],flush=True))
 page.on('console',lambda m:print(m.type,m.text[:225],flush=True) if m.type in ['error','warning'] and 'ReadPixels' not in m.text else None)
 url=f'http://127.0.0.1:{server.server_port}/'
 def route(r):
  u=r.request.url
  if not u.startswith(url):
   print('external',u[:100],flush=True)
   if folder=='V81' and 'jolt-physics@1.1.2' in u:r.fulfill(path='V81/vendor/jolt.js',content_type='text/javascript',headers={'Access-Control-Allow-Origin':'*'})
   else:r.abort()
  elif hook and u==url+'game.mjs':
   src=Path(folder,'game.mjs').read_text()+'\nwindow.q=(code)=>eval(code);'
   r.fulfill(body=src,content_type='text/javascript')
  else:r.continue_()
 page.route('**/*',route)
 if freeze:page.add_init_script("""const raf=window.requestAnimationFrame;window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f);let seed=123;Math.random=()=>((seed=seed*16807%2147483647)/2147483647);""")
 page.goto(url)
 page.wait_for_function("!!window.q&&q('v8Ready')" if hook else "!document.querySelector('#btn').disabled")
 print('ready',folder,flush=True)
 def q(code):return page.evaluate('code=>window.q(code)',code)
 return b,page,q
def setup(q):
 print(q("""captureMouse=()=>{};Object.defineProperty(document,'pointerLockElement',{get:()=>lockTarget,configurable:true});beginPlay();toSpawn=0;clk.getDelta=()=>.016;frame();[P.position.toArray(),cam.position.toArray(),!!window.LBCannon,ren.info.render.calls]"""),flush=True)
