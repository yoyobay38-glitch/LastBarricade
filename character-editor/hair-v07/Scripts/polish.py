import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
from base import *
revision=int(tag[1:])
# Original control grids remain bit-for-bit where not explicitly changed.
original=kit('v06');offset=[0]*5
for idx,c in enumerate(lay('v06')):
 l,n,k=c['layer'],c['n'],c['cols']
 a=offset[l];end=a+n*k;offset[l]=end
 d={key:original[str(l)+key][a:end].reshape(n,k,-1).copy() for key in 'PNUCJWT'}
 c['source']=idx
 layers[l].append((c,d))
for key in ('batch','softEnd'):data[key]=original[key]
def tuft(points,width,zone,layer=2,alpha=1.,cols=3,roll=0.,tone=1.,start=.06,reach=.947):
 # V follows arc length. Side curtains wrap the temple, with an independent twist.
 p=sample(points,max(10,len(points)*2+1))
 t=np.linspace(0,1,len(p))[:,None]
 axis=norm(np.gradient(p,axis=0))
 radial=hairnormal(p[:,None])[:,0]
 b=norm(np.cross(axis,radial));h=norm(np.cross(b,axis))
 tw=roll+.12*np.sin(rand(3,6)*t+rand(-2,2))
 B=norm(b+tw*h);H=norm(np.cross(B,axis))
 w=width*(.32+.68*smooth(t/.25))*(1-.91*smooth((t-.53)/.49))
 j=np.linspace(-1,1,cols)[None,:,None]
 P=fit(p[:,None]+w[:,None]*(.5*j*B[:,None]-.09*j*j*H[:,None]))
 slot=int(rng.integers(0,8))
 count=len(layers[layer])
 add(P,layer,zone,slot,alpha,.18,tone)
 if count==len(layers[layer]):return
 c,d=layers[layer][-1]
 u=d['U'];u[:,:,0]=(slot+np.linspace(.025,.975,cols)[::rng.choice([-1,1])])/16.
 u[:,:,1]=start+(reach-start)*t
 d['C'][:,:,3]=alpha*(.06+.94*smooth(t/.16))*(1-.99*smooth((t-.70)/.28))
 d['T']=tangent(d['P'],d['N'],u)
def bridge(side,n):
 for i in range(n):
  f=(i+.45)/n-.5
  z=f*17
  x=rand(-1.6,1.7)
  p=np.array([[37+x,974+rand(-4,5),16+z],[43+x,955,21+z],[46+x,937,20+z],[47+x,916,16+z*.86],[47+x,899,15+z],[50+x,883,20+z*1.14],[50+x,866,24+z],[45+x,854+rand(-6,6),17+z]])
  p[:,0]*=side
  tuft(p,rand(6.7,9.3),'earBridge',1 if i%3==0 else 2,roll=rand(-.42,.24),tone=rand(.91,1.12))
def fringe():
 for i in range(10):
  f=(i+.5)/10-.5
  p=[[-19+f*6,968,39+f*3],[-27+f*6,957,40+f*3],[-34+f*6,946,38+f*4],[-37+f*7,935,34+f*6],[-39+f*6,923,31+f*7],[-40+f*5,909+rand(-5,5),29+f*9]]
  tuft(p,rand(3.2,5.6),'fringeLink',2,rand(.82,.99),roll=rand(-.55,.54),tone=1.04)
 for i in range(7):
  f=(i+.1)/7-.5
  p=[[-34+f*5,957,31],[-39+f*5,943,32],[-42+f*6,925,30],[-39+f*5,911,35],[-38+f*6,899,37],[-40+f*7,885+rand(-6,5),32]]
  tuft(p,rand(3.4,5.3),'templeLink',2,rand(.76,.97),roll=rand(-.35,.4))
if revision>=2:
 bridge(-1,11)
 bridge(1,5)
if revision>=3:fringe()
def infill():
 # Behind each ear, follow the occipital wave without filling the open neck.
 for sign in [-1,1]:
  for j in range(6 if sign<0 else 4):
   f=(j-2.5)*1.6
   pts=np.array([[43,951,-29+f],[49,928,-32+f],[47,907,-38+f],[43,890,-40+f],[42,875,-37+f],[48,859+rand(-6,4),-41+f]])
   if revision>=5:pts[:,0]+=[6,8,7,5,4,0]
   pts[:,0]=(pts[:,0]+rand(-1.,1.))*sign
   tuft(pts,rand(5.2,8.6),'postAuricular',2,.95,roll=rand(-.18,.19))
 for j in range(6):
  f=(j-2.5)*.8
  pts=[[-18+f,965,42],[-24+f,955,44],[-30+f,944,41],[-33+f,938,39],[-36+f,930,37],[-37+f,922+rand(-4,3),34]]
  tuft(pts,rand(2.6,4.4),'fringeRoot',2,rand(.80,.98),roll=rand(-.37,.32))
if revision>=4:infill()
def part():
 for l in [1,2]:
  for i,(c,d) in enumerate(layers[l]):
   z=c['zone']
   if z not in ('crest','sprout','join'):continue
   p=d['P']*1000.;a=d['C']
   x,y,b=p.transpose(2,0,1)
   t=np.linspace(0,1,c['n'])[:,None]
   u=np.linspace(-1,1,c['cols'])[None,:]
   near=1.-smooth(t/.55)
   fade=smooth((t+.025+.05*u*np.sin(i*1.76))/(.14+.09*(.5+.5*np.cos(i*2.7))))
   center=x-(6.6+.172*b+1.12*np.sin(b*.097))
   w=np.exp(-np.square(center/4.7))
   front=smooth((b-19)/18)
   if z=='crest':
    a[:,:,3]*=(.21+.79*fade)
   if z=='sprout':
    a[:,:,3]*=(.49+.51*fade)
   value=.27*w+.16*front*near
   a[:,:,:3]=np.clip(a[:,:,:3]*(1+value[:,:,None])*[1.013,1.,.992],0,1)
   # Compress the bright edge of each tile by steering normals into the shared stream.
   ref=norm(np.stack((.015*x+.00000448*x**3,np.ones_like(x),.013*(b+12)+.00000068*(b+12)**3),axis=2))
   wgt=(.57*near+.18*w)*(1.-.4*front)
   d['N']=norm(d['N']*(1-wgt[:,:,None])+ref*wgt[:,:,None])
   d['T']=tangent(d['P'],d['N'],d['U'])
 # Flow follows the part and curls into the fringe. No horizontal connector over the ridge.
 for i in range(14):
  q=(i+.33)/14;f=q-.5
  side=-1 if i%3!=0 else 1
  x=12+f*3.1
  pts=[[x,996+f,23],[x+side*.9,994+f*1.6,28],[x+side*2.4,990+f*2,34],
       [x+side*(4+f*2),984+f*1.7,39],[x+side*(9+f*5),978+f,43],[x+side*14,969+f,44]]
  if revision>=7:
   # The forward face of the vee was several mm behind the surrounding locks.
   # This follow-through ends inside the existing fringe. It doesn't cross the part.
   side=-1 if i<6 else 1
   x=12.4+5.0*f
   pts=[[x,996+f,29.3],[x+.42*side,992+f,38.2],[x+side*.75,987+f,44.1],
        [x+side*(1.55+f),981+f,48.9],[x+side*(3.3+f),975+f,50.9],[x+side*(6+f*2),968+f*.8,49.5],[x+side*9,963+f,44.5]]
  if revision>=8:
   k=i/14
   side=-1 if i<9 else 1
   x=12+f*4.3
   start=rand(-1.,1.)
   mid=x+rand(-1.5,1.3)+side*rand(0,3.8)
   end=mid+side*rand(3.2,9.3)
   pts=[[x,995+start,30],[x+side*.4,989+start,40.5],[mid,984+start,45.6+rand(-.9,.45)],
        [mid+side*1.1,979+start,48.2+rand(-1.,.55)],[end,973+start*2,49.5+rand(-1.1,.8)],[end+side*6,968+start*2,48.8],[end+side*9,961,43]]
   tuft(pts,rand(1.44,2.7),'partFan',2,rand(.52,.83),roll=rand(-.37,.35),tone=1.18)
   continue
  tuft(pts,rand(1.65,3.55),'partFan',2,rand(.69,.94),roll=rand(-.48,.37),tone=1.28)
if revision>=5:part()
if revision>=8:
 for j in range(12):
  x=10+j*.53
  start=rand(977,984)
  q=rand(-3.6,.8)
  pts=[[x,start,43.6],[x-.2,start-3.1,46.6],[x+q*.5,972,47.9],[x+q,967,47.4],[x+q-.6,rand(963,965),45]]
  tuft(pts,rand(1.4,2.55),'softHairline',2,rand(.61,.88),tone=1.17,roll=rand(-.49,.34))
if revision>=6:
 data.update(normal_strength=np.array(.74),anisotropy=np.array(.56),spec=np.array(.293),rough=np.array(.932))
save()
