from pathlib import Path
import sys,runpy
sys.dont_write_bytecode=True
v=Path(__file__).resolve().parents[2]/'v05_Review/Scripts'
sys.path.insert(0,str(v))
import ctx
put=ctx.put
def redirect(p,o):
 if p.parent==ctx.rep/'v05': p=ctx.rep/'v06'/('v05_'+p.name)
 put(p,o)
ctx.put=redirect
for name in ['verify','replay']:
 runpy.run_path(str(v/(name+'.py')),run_name='__main__')
