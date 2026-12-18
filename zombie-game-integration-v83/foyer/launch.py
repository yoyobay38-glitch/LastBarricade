"""Local launcher for the unpacked V8.3 release. Python 3.8+."""
import functools
import http.server
import os
import pathlib
import sys
import webbrowser

ROOT=pathlib.Path(__file__).resolve().parent
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,
                    '.js':'text/javascript','.mjs':'text/javascript','.glb':'model/gltf-binary'}
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()

def main():
    for name in ['index.html','game.mjs','Zombie_Game_37.glb','Zombie_Animated.glb',
                 'vendor/jolt.js','vendor/three/build/three.module.js','GameZombie.js',
                 'Zombie_Physics.js','Zombie_Integration.js','Zombie_Animation_Catalog.json']:
        if not (ROOT/name).is_file():
            raise SystemExit('Missing file: '+name+'. Extract the complete archive first.')
    if 'V8.3' not in (ROOT/'index.html').read_text(encoding='utf8'):
        raise SystemExit('Wrong index.html. Expected Last Barricade V8.3.')
    handler=functools.partial(Handler,directory=str(ROOT))
    # Prefer the original origin for existing local statistics. Never reuse a listener.
    class LocalServer(http.server.ThreadingHTTPServer):
        allow_reuse_address = False
    try:
        server=LocalServer(('127.0.0.1',8765),handler)
    except OSError:
        server=LocalServer(('127.0.0.1',0),handler)
        print('Port 8765 is occupied. This tab uses a separate local history.',file=sys.stderr)
    with server:
        url='http://127.0.0.1:%d/index.html'%server.server_port
        print('LAST BARRICADE V8.3  '+url,flush=True)
        print('Keep this window open. Press Ctrl+C to stop.',flush=True)
        if os.environ.get('LB_NO_BROWSER')!='1':
            webbrowser.open_new_tab(url)
        try: server.serve_forever()
        except KeyboardInterrupt: pass

if __name__=='__main__': main()
