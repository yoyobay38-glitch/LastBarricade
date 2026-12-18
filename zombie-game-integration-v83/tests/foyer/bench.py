from harness import *
with sync_playwright() as p:
 b,page,q=launch(p,'game',640,360)
 q("""clk.getDelta=()=>1/60;openLab.click();window.gl83=ren.getContext();window.measure=()=>{const t=performance.now();frame();gl83.readPixels(0,0,1,1,gl83.RGBA,gl83.UNSIGNED_BYTE,new Uint8Array(4));return Math.round(performance.now()-t);};void 0""")
 for n in [1,10,40]:
  print(n,q(f"spawn83({n},'Run');debugPanel.refresh();[measure(),measure(),measure(),measure(),gl83.getError()]"),flush=True)
 b.close()
