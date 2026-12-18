from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from threading import Thread
import subprocess,json,tempfile,shutil,functools
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(dir=root) as tmp, sync_playwright() as p:
    subprocess.run(['npx','--no-install','esbuild','tests/browser.mjs','--bundle','--alias:three=three','--alias:jolt-physics=jolt-physics','--format=esm','--external:node:*','--outfile='+tmp+'/test.js'],cwd=root,check=True)
    Path(tmp,'index.html').write_text('<!doctype html><link rel="icon" href="data:,"><body></body>')
    server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=tmp))
    Thread(target=server.serve_forever,daemon=True).start()
    browser=p.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    origin='http://127.0.0.1:'+str(server.server_port)
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else (errors.append(r.request.url),r.abort()))
    page.goto(origin)
    r=page.evaluate("async()=> (await import('./test.js')).run()")
    print(json.dumps(r,indent=2),errors)
    browser.close()
    server.shutdown()
    assert not errors and not r['gl']
    assert r['before']>.99 and r['after']<1e-5 and not r['separate']['conflicts']
    assert r['jolt']['sleep'] and -.5<r['jolt']['minZ']<-.25 and r['jolt']['minY']>0
    assert not any(r['clear'])
