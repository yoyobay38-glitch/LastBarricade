import sys,os,subprocess,urllib.request,shutil,time
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]).resolve()
ss=[]
try:
 for _ in range(2):
  proc=subprocess.Popen([sys.executable,'launch.py'],cwd=root,env={**os.environ,'LB_NO_BROWSER':'1'},stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True);ss.append(proc)
  url=proc.stdout.readline().split()[-1]
  print(url)
  if len(ss)==1:old=url
  else:assert old!=url
  assert urllib.request.urlopen(url).read()==(root/'index.html').read_bytes()
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  page=b.new_page(viewport={'width':960,'height':590})
  page.set_default_timeout(105000)
  errors=[];urls=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda e:errors.append(e.text[:250]) if e.type in ['error','warning'] else None)
  def route(r):
   u=r.request.url;urls.append(u)
   if u.startswith(url.rsplit('/',1)[0]+'/'):r.continue_()
   else:errors.append(u);r.abort()
  page.route('**/*',route)
  page.goto(url,wait_until='domcontentloaded')
  page.wait_for_function("!!document.getElementById('v83Open')&&!document.getElementById('btn').disabled")
  print('menu',errors)
  page.screenshot(path='menuFinal.png',timeout=100000)
  print(page.evaluate("""()=>{const s=document.querySelector('#v83settings input');let old=s.value;s.value=5.5;s.dispatchEvent(new Event('input'));let set=s.value;s.parentElement.parentElement.querySelector('button').click();let reset=s.value;s.value=5.5;s.dispatchEvent(new Event('input'));document.getElementById('v83Open').click();return [old,set,reset]}"""))
  page.wait_for_selector('aside')
  page.evaluate("""()=>{let root=document.querySelector('aside').shadowRoot;root.querySelector('#pause').click();root.querySelector('#skeleton').click();root.querySelector('#boxes').click();root.querySelector('#frame').click()}""")
  page.wait_for_function('document.querySelector("aside").shadowRoot.querySelector("output").textContent.includes("IP_Run")')
  page.screenshot(path='debugFinal.png',timeout=100000)
  print('requests',len(urls),'models',[u for u in urls if '.glb' in u],'errors',errors)
  assert not errors
  b.close()
finally:
 for s in ss:s.terminate();s.wait()
