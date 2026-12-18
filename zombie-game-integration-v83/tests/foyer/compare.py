from harness import *
folder=sys.argv[1]
with sync_playwright() as p:
 b,page,q=launch(p,folder,960,540)
 if folder!="V81":page.screenshot(path="menunew.png")
 setup(q)
 q("""window.one=mkZ(false);one.root.position.set(-.4,0,-2);one.sp=1.8;Z.push(one);v8Sync(one,0);frame();window.a=one.v8;window.m=a.model.getObjectByName('Z_Head');a.model.updateMatrixWorld(true);""")
 page.screenshot(path=folder+'_default.png')
 if folder=='V81':
  q("grade.material.fragmentShader=grade.material.fragmentShader.replace('c*.55','c*.55*45.254834');grade.material.needsUpdate=true;void 0")
 else:q("grade.uniforms.frameGain.value=2**5.5;void 0")
 q('comp.render(0);void 0')
 page.screenshot(path=folder+'_ev.png')
 print('cut test',q("""const base=m.getVertexPosition(m.geometry.index.getX(m.userData.parts.find(p=>p.part==='head').start),new T.Vector3()).applyMatrix4(m.matrixWorld);
 a.model.position.x+=.72;base.x+=.72;
 window.piece=a.detach('head');scene.add(piece);piece.updateMatrixWorld(true);
 const o=piece.children[0],error=o.getVertexPosition(0,new T.Vector3()).applyMatrix4(o.matrixWorld).distanceTo(base);
 comp.render(0);[error,piece.position.toArray()]"""))
 page.screenshot(path=folder+'_shift.png')
 print('cut test finished')
 b.close()
