import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
# Synthesize directional hair maps from individually parameterized shafts.
folder=T/'candidate';folder.mkdir(exist_ok=True,parents=True)
N=4096;size=256
maps={k:np.empty((N,N,c),np.uint8) for k,c in [('BaseColor',4),('Normal',3),('Flow',3),('ORM',3),('RootTip',3),('Specular',1)]}
rng=np.random.default_rng(180394);un=rng.uniform
def to8(x):return np.rint(np.clip(x,0,255)).astype('u1')
t=np.linspace(0,1,N,dtype='f')[:,None];u=np.arange(size,dtype='f')[None,:]
# Preserve v06 alpha and the original inner weave. Use a separate deterministic strand modulation.
inner=np.empty((4096,2048,4),'u1')
for i in range(16):
 fine=i>=8
 # Forward rasterize micro-bundles. Preserve subpixel density instead of chopping at the last row.
 opa=np.zeros((N,256),'f');tone=opa.copy();nx=opa.copy();flow=opa.copy()
 y=np.arange(N)[:,None]
 m=9 if fine else 14
 for j in range(m):
  a=(j+un(.13,.87))/m*2-1
  bend=un(-11,11)*np.sin(t*un(3,8)+un(0,6))
  center=127+a*103+(.6+.4*t)*bend
  width=un(4,11) if fine else un(8,15)
  end=un(.77,.94)+.045*(1-abs(a));base=un(.8,1.21)
  for n in range(9 if fine else 16):
   off=un(-1,1)
   phase=un(-3,3)
   line=center+off*width+un(1,6)*np.sin(phase+t*un(4,14))+un(-9,9)*t
   birth=un(.0,.105);death=np.clip(end+un(-.15,.095),.665,.998)
   alpha=smooth((t-birth)/.047)*smooth((death-t)/.091)*un(.69,1.)
   radius=un(.67,1.52) if fine else un(1.05,2.24)
   x=np.clip(np.floor(line).astype(int)+np.arange(-2,4)[None,:],0,255)
   dx=(x-line)/radius
   weight=alpha*smooth((1.22-abs(dx))/.85)
   delta=(1-opa[y,x])*weight
   opa[y,x]+=delta
   tone[y,x]+=delta*(base*un(.78,1.34)+.09*np.cos(phase+t*7))
   nx[y,x]+=delta*(.37*dx+.15*off)
   flow[y,x]+=delta*np.gradient(line[:,0])[:,None]*11.
 tone=(tone+.031)/(opa+.031)
 nx=np.clip(nx/(opa+.04),-.57,.57);flow=np.clip(flow/(opa+.04),-.24,.24)
 edge=smooth((u-3)/12)*smooth((252-u)/12)
 alpha=opa*edge
 a=tone*(.83+.18*smooth(t/.35)+.06*t)
 rough=np.clip(.594-.117*(tone-1)+.038*(1-t),.44,.75)
 ao=np.clip(.81+.165*t+.046*(tone-1),.68,1.)
 sl=slice(256*i,256*(i+1))
 def write(k,*args):maps[k][:,sl,:]=to8(np.stack(np.broadcast_arrays(*args),axis=2))
 if i<8:
  inner[:,sl]=to8(np.stack([24*a,27*a,30.5*a,255*alpha],axis=2))
 phase=u+3.4*np.sin(7*t+i)+2.5*np.sin(t*5+u*.026)
 bundle=.52*np.sin(phase*.228+i)+.29*np.sin(.64*phase+i*.87)+.19*np.sin(1.7*phase+i*.91)
 nx=np.clip(nx*1.17+.105*bundle,-.57,.57)
 flow=np.clip(flow+.085*bundle,-.28,.28)
 a=a*(1.042+.174*bundle)
 rough=np.clip(rough+.016-.046*bundle,.45,.74)
 # Quantize the correlated channels, retaining 8-bit coverage exactly.
 nx=np.rint(nx*48)/48;flow=np.rint(flow*48)/48
 rough=np.rint(rough*124)/124
 value=np.rint(a*26)
 write('BaseColor',value*(24/26),value*(27/26),value*(30.5/26),255*alpha)
 write('Normal',127.5*(1+nx),127.5,127.5*(1+np.sqrt(1-nx*nx)))
 write('Flow',127.5*(1+flow),127.5*(1+np.sqrt(1-flow*flow)),217+17*(tone-1))
 write('ORM',255*ao,255*rough,0)
 write('Specular',alpha*255*.35)
 write('RootTip',255*(1-t),255*t,255*alpha)
 print(i,round(float(alpha.mean()),3))
maps.update(Alpha=maps['BaseColor'][:,:,3],Roughness=maps['ORM'][:,:,1],AO=maps['ORM'][:,:,0],Root=maps['RootTip'][:,:,0],Tip=maps['RootTip'][:,:,1])
for k,m in maps.items():
 f=folder/('Silk_'+k+'.png');f.write_bytes(png(m));print(k,f.stat().st_size)
# Internal weave at 2K, sampled entirely from the new dense half of this atlas.
# Stagger lanes in both directions. Keep a light undercoat below the separated tips.
H=2048
y,x=np.ogrid[:H,:H]
ground=np.zeros((H,H,4),dtype='u1')
core=inner
for start in range(0,H,128):
 v=y[start:start+128]/H
 a=np.zeros((128,H));tone=a.copy()
 for j,offset in enumerate([0,47,-91,152,-213]):
  row=np.clip((v*(1-.018*j)+.045+.004*j)*3660,0,4095).astype(int)
  col=(x+offset+np.rint(9*np.sin(v*13+2*j+x*.004)).astype(int))%2048
  data=core[row,col];w=(1-a)*data[:,:,3]/255
  tone+=w*data[:,:,0];a+=w
 density=np.maximum(a,.62*smooth(v/.079)*smooth((1-v)/.18))
 ground[start:start+128,:,:3]=to8(((tone+(1-a)*20)*.93)[:,:,None]*[1,1.14,1.32])
 ground[start:start+128,:,3]=to8(255*density)
cap=np.empty_like(ground)
for start in range(0,H,128):
 z=H/2-y[start:start+128];u=x-H/2
 theta=np.arctan2(u,z);r=np.hypot(u,z)/(.487*H)
 phase=theta*4.8+.28*r+.025*np.sin(11*theta+r*7)
 f=ground[np.clip((r*1650+195).astype(int),0,2047),(phase*540).astype(int)%2048]
 taper=smooth((1-r+.009*np.sin(theta*17)+.006*np.sin(theta*23+2))/.14)
 density=taper+(1-taper)*(.13+.64*f[:,:,3]/255.)*smooth((1-r)/.066)
 center=67.+z*.11-11.*np.sin(z*.008)
 part=np.exp(-((u-center)/24.)**2)*smooth((z+370)/170)*smooth((840-z)/250)
 val=.67+.39*f[:,:,0]/20.+.072*np.sin(phase*24)*smooth(r/.16)
 cap[start:start+128,:,:3]=to8(val[:,:,None]*[22,25,29]+part[:,:,None]*[44,24,13])
 cap[start:start+128,:,3]=to8(255*density)
for name,a in [('Cap',cap),('Ground',ground)]:
 (folder/('Silk_'+name+'.png')).write_bytes(png(a))
