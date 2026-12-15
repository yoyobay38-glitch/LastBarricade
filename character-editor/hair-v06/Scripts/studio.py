import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
import bpy
args=arg()
tag=args[0];mode=args[1] if len(args)>1 else 'checkpoint'
(G/tag).mkdir(exist_ok=True)
target=path(tag)
if mode=='game':
 code=capture('game')
 code=code[:code.index('def pathof')]+"""def pathof(tag):return target
renders=G
args=[tag]
"""+code[code.index('from mathutils import Matrix'):]
 exec(code)
else:
 exec(capture('studio_finish').split('def pathof')[0])
 renders=G
 path=target
 s,shot=model(target)
 def view(name,*v,**kw):shot(tag+'/'+name,*v,**kw)
 if mode=='study':
  s.cycles.samples=10
  view('studio',0,0,848,990,.285,(0,.012,.888),save=True)
  view('studio_parting',-9,52,1000,750,.089,(0,.001,1.002))
  view('studio_crown',0,86,1000,750,.163,(0,.014,.996))
  view('studio_bangs',0,3,1000,750,.136,(0,-.035,.959))
  view('nape',180,0,720,820,.285,(0,.012,.888))
  view('L45',45,0,720,820,.285,(0,.012,.888))
 elif mode=='checkpoint':
  s.cycles.samples=6
  view('studio',0,0,500,586,.268,(0,.012,.895),save=True)
 elif mode=='final':
  s.cycles.samples=16
  view('studio',0,0,848,990,.285,(0,.012,.888),save=tag=='v06')
  s,shot=model(target)
  s.cycles.samples=16
  view('reimport',0,0,848,990,.285,(0,.012,.888))
  s.cycles.samples=22
  view('portrait',0,0,1200,1440,.274,(0,0,.891),'portrait')
  s.cycles.samples=12
  for a,n in [(45,'L45'),(-45,'R45'),(90,'L90'),(-90,'R90'),(180,'nape'),(140,'threeQuarter')]:view(n,a,0,720,820,.285,(0,.012,.888))
  for light in ['bright','rim','soft','side']:view('studio_'+light,0,0,640,760,.285,(0,.012,.888),light)
  for n,a,e,span,ctr in [('parting',-9,52,.089,(0,.001,1.002)),('strands',-32,3,.055,(-.036,-.041,.948)),('bangs',0,3,.136,(0,-.035,.959)),('crown',0,86,.163,(0,.014,.996))]:
   view('studio_'+n,a,e,1000,750,span,ctr)
  s.render.engine='BLENDER_EEVEE';s.eevee.taa_render_samples=24
  view('eevee',0,0,640,748,.285,(0,.012,.888))
