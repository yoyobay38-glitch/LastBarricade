from playwright.sync_api import sync_playwright
from pathlib import Path
from subprocess import Popen,run,PIPE
import tempfile,shutil,sys,json,struct,hashlib
root=Path(__file__).resolve().parents[1]
servers=[]
try:
    for i in range(2):
        s=Popen(['node','server.mjs' if 'root' in sys.argv else 'dist/server.mjs'],cwd=root,stdout=PIPE,text=True)
        servers.append(s)
        url=s.stdout.readline().split()[-1]
        if i: assert url!=first
        else: first=url
    with tempfile.TemporaryDirectory(dir=root) as tmp,sync_playwright() as p:
        model=Path(tmp,'fixture.glb')
        run(['node','tests/export.mjs',str(model)],cwd=root,check=True)
        b=p.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        page=b.new_page(viewport={'width':1000,'height':640})
        page.set_default_timeout(6500)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        if 'offline' in sys.argv:
            html=root/'Zombie_V83_Diagnostic.html'
            page.context.set_offline(True)
            page.route('**/*',lambda r:r.fulfill(path=str(html),content_type='text/html') if r.request.url==url else (errors.append(r.request.url),r.abort()))
        else:
            page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else (errors.append(r.request.url),r.abort()))
        page.goto(url)
        info=page.locator('#info')
        try:
            page.wait_for_function("document.querySelector('#info').textContent.includes('Выберите')")
            page.locator('#original').set_input_files(str(model))
            page.locator('#pause').click()
            with page.expect_download() as download:
                page.locator('#export').click()
            saved=Path(tmp,'game.glb')
            download.value.save_as(str(saved))
            buf=saved.read_bytes()
            d=json.loads(buf[20:20+struct.unpack_from('<I',buf,12)[0]])
            assert len(d['animations'])==37
            page.get_by_text(hashlib.sha256(buf).hexdigest(),exact=False).first.wait_for()
            page.locator('#game').set_input_files(str(saved))
            page.wait_for_function("document.querySelector('#game').parentElement.innerText.includes('game.glb')")
            assert 'совпали' in page.locator('#comparison').inner_text()
            page.locator('#model').select_option('game')
            page.locator('#run').select_option('Sprint')
            page.locator('#skeleton').check();page.locator('#boxes').check()
            page.locator('#frame').click()
            page.get_by_text('IP_Sprint_Front',exact=False).first.wait_for()
            page.locator('#zone').select_option('arm_l')
            page.locator('#strong').click()
            page.get_by_text('IP_Hit_LeftShoulder',exact=False).first.wait_for()
            page.locator('#death').click()
            page.get_by_text('Jolt · ragdoll',exact=False).first.wait_for()
            page.locator('#frame').click()
            page.get_by_role('button',name='5',exact=True).click()
            page.locator('#target').select_option('4')
            page.locator('#zone').select_option('head');page.locator('#cut').click()
            page.locator('#frame').click()
            page.get_by_text('Зомби 5',exact=False).first.wait_for()
            print(page.locator('output').inner_text())
            assert info.inner_text()=='game.glb' and not errors
        finally:
            print(first,url,info.inner_text(),errors)
            b.close()
finally:
    for s in servers:s.terminate();s.wait()
