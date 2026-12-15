import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
import bpy
args=arg()
for name in ['pose','morph']:
 code=capture(name)
 code=code[code.index('import bpy'):]
 code=code[:code.index(' path=out/')]+' path=target\n'+code[code.index(' g,b=load(path)'):]
 code=code.replace("rep/'v04'/","R/")
 for tag in args:
  from ctx import path as getpath
  target=getpath(tag)
  exec(code.replace("for tag in sys.argv[sys.argv.index('--')+1:]:","for tag in [tag]:"))
