import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
from base import *
revision=int(tag[1:])
def roof(x,z):
 # One continuous contour across the old side falloff. Fourth power gives the temple turn.
 if revision>=3:
  q=x+.7
  return 1007.05-.0074*q*q-.00000112*q**4-.0065*(z+12)**2-.00000017*(z+12)**4
 a=x+1.6
 return 1006.15-.00845*a*a-.00000122*a**4-.0109*(z+8.4)**2-.00000066*(z+8)**4
def match(P,D):
 n=norm(.47*D['N']+.53*nrm(P))
 if not check(P,n):return P,n
 return D['P'],D['N']
def draw_existing():
 for i,(c,d) in enumerate(each('v05')):
  z,l=c['zone'],c['layer'];n,k=c['n'],c['cols']
  if revision>=2 and z=='partbank':continue
  if l==4:
   store(c,*[d[key] for key in 'PNUCJW']);continue
  p=d['P'].copy();alpha=d['C'][:,:,3]
  j=np.linspace(-1,1,k)[None,:,None]; t=np.linspace(0,1,n)[:,None]
  phase=i*2.2352
  x,y,b=p.transpose(2,0,1)
  # Remove the ridge, preserving depth and movement of the enclosing layer.
  if y.max()>973:
   f=smooth((x-17)/12)*smooth((59-x)/10)*smooth((y-973)/15)
   f*=1-smooth((np.abs(b+6)-17)/29)
   y-=f*np.maximum(0,y-roof(x,b)+.55)
  if z in ('fall','nape','sweep','crown') and l<2:
   alpha/=1-.59*smooth((t-.67)/.24)
   if z!='crown':alpha/=1-.69*smooth((t-.61)/.25)
   alpha*=1.-.94*smooth((t-.76-.02*np.sin(phase))/.24)
  if z=='fall' and l==2:
   alpha/=1.-.76*smooth((t-.77)/.22)
  if z in ('fall','nape','ends','lock','accent','sweep','crown','occiput','arch','tendril','fringe','curl'):
   middle=p.mean(1,keepdims=True)
   q=t[:,:,None];d0=p-middle
   # Sculpt a curved cross section and torsion, anchored at both ends.
   B=norm((p[:,-1]-p[:,0])[:,None])
   N=norm(d['N'].mean(1,keepdims=True))
   w=np.linalg.norm(d0[:,-1:]-d0[:,:1],axis=2,keepdims=True)
   sway=smooth(q/.25)*(1.-.91*smooth((q-.78)/.18))
   stem=z in ('fall','nape','ends')
   broad=(.08+.07*np.cos(phase)) if l<2 else -.04
   tip=smooth((q-.75-.035*np.cos(phase))/.27)
   p=middle+d0*(1.+broad*sway-(.63 if stem else .38)*tip)
   p+=sway*(N*w*(.065*(1-j*j)+.062*j*np.sin(q*7+phase))+(B*1.35*np.sin(phase+q*10)+N*1.6*np.cos(phase+q*13))*(1 if stem else .27))
   if stem and l==2:
    alpha*=1-.96*smooth((t-.82+.04*np.cos(phase))/.19)
   if l==3 and stem:p[:,:,1]+=smooth((846-p[:,:,1])/31)*7.
  if revision>=2:
   if z in ('occiput','crown','fall','nape','sweep','arch','root'):
    # Let the new banks emerge through a graded overlap, not the old rectangular upper cut.
    x,y,b=p.transpose(2,0,1)
    amount=smooth((y-975)/17)*(1-smooth((np.abs(b+6)-24)/20))
    p[:,:,1]-=amount*np.maximum(0.,y-roof(x,b)+3.6)
    if l!=3:alpha*=1-.76*amount
   if z in ('fall','nape') and l<2:
    alpha[:]=np.maximum(alpha,.99*smooth((t-.3)/.23)*(1-smooth((t-.86)/.139)))
   if z in ('fall','nape','ends','lock') and l==2:
    alpha[:]=np.maximum(alpha,.89*smooth((t-.3)/.21)*(1-smooth((t-.86)/.133)))
   if z=='ends':alpha*=.76
   if l==3 and z in ('fall','nape','ends') and i%3==0:continue
   if z=='baby' and l==3 and i%2:continue
  if revision>=3:
   if z in ('fall','nape','crown','sweep','occiput','arch','root','lock'):
    x,y,b=p.transpose(2,0,1)
    # Avoid an artificial loss of volume in the transition from crown to temples.
    a=smooth((y-962)/20)*smooth((59-abs(x))/16)*smooth((48-abs(b+6))/18)
    high=roof(x,b)-1.9+.68*np.sin(phase)
    g=smooth((y-high+11.)/10.)
    y+=a*g*(high-y)*.90
    if l!=3:
     alpha[:]=np.maximum(alpha,.75*a*g*smooth(t/.23))
   if z in ('fall','nape','ends','lock','accent'):
    if l<2:
     alpha[:]*=1-.90*smooth((t-.725-.022*np.sin(phase))/.214)
    if l==2:
     alpha[:]*=1-.94*smooth((t-.72-.025*np.sin(phase))/.248)
   if l==3 and z in ('fall','lock','nape','accent'):
    p[:,:,1]+=smooth((864-p[:,:,1])/47)*4
  if revision>=4:
   if z in ('nape','fall','lock','ends','crown','sweep','arch','occiput'):
    mid=p.mean(1,keepdims=True)
    sm=mid.copy()
    sm[1:-1]=mid[1:-1]*.70+.15*(mid[:-2]+mid[2:])
    p+=(sm-mid)*smooth((t[:,:,None]-.10)/.25)
    if z in ('nape','fall','lock','ends'):
     u0=.72+.026*np.cos(phase)
     r=smooth((t-u0)/(.195 if l<2 else .208))
     if l<2:alpha[:]=np.maximum(alpha,.95*smooth((t-.3)/.22))*(1-r)
     else:alpha*=1-r
     mid=p.mean(1,keepdims=True)
     p=mid+(p-mid)*(1-.3*r[:,:,None])
   if l==2 and z in ('curl','tendril','fringe','wisp'):
    alpha*=1.-smooth((t-.76)/.215)
  if revision>=5 and z in ('fall','nape','sweep','crown','occiput'):
   # Blend rectangular terminations into the common roof, preserving overlap.
   x,y,b=p.transpose(2,0,1)
   g=smooth((y-957)/22)*smooth((66-abs(x))/18)*smooth((71-abs(b+7))/27)
   y-=g*np.maximum(0,y-roof(x,b)+1.4)*.84
   if l!=3:alpha*=1-.88*g*(1.-smooth(t/.21))
  if revision>=6:
   # Differentiate alternating inner and outer locks near the nape, preserve roots.
   if z in ('nape','fall','ends','crown','occiput','sweep','arch','lock','tendril','fringe'):
    x,y,b=p.transpose(2,0,1)
    back=smooth((-b-24)/35)
    u=smooth((t-.18)/.21)*(1-.96*smooth((t-.78)/.18))
    p+=d['N']*((.25+1.23*back)*np.sin(t*8.6+phase)*u)[:,:,None]
    if z in ('fall','nape','ends','lock'):
     a=smooth((t-.73-.033*np.sin(phase))/.217)
     if l<2:alpha[:]=np.maximum(alpha,(.992-.05*np.sin(phase))*smooth((t-.32)/.21)*(1-a))
     if l==2:alpha[:]=np.maximum(alpha,.69*smooth((t-.29)/.19)*(1-a))
    if z in ('sweep','fringe','arch') and l==2:alpha*=1-.72*smooth((t-.73)/.23)
   # Alternate colour and physical inclination across the wave, not a painted reflection.
   d['C'][:,:,:3]*=(.94+.14*np.sin(phase)+.055*np.cos(phase+t*6))[:,:,None]
  if revision==8 and z in ('fall','ends','nape') and l in (0,1,2):
   a=smooth((t-.75)/.22)
   mid=p.mean(1,keepdims=True)
   p=mid+(p-mid)*(1-.16*a[:,:,None])
   # Break the alignment at the lower third of outer locks.
   side=np.sign(mid[:,:,0])
   C0=smooth((t-.30)/.18)*(1-smooth((t-.81)/.13))
   p[:,:,0]+=C0*np.sin(11.9*t+phase)*1.5*side
   p[:,:,2]+=C0*np.sin(9*t+phase)*.92
  if revision>=9 and z in ('nape','fall','ends'):
   u=smooth((t-.35)/.32)*(1-smooth((t-.79)/.14))
   p[:,:,0]+=u*np.sin(t*12+phase)*1.12
   p[:,:,2]+=u*np.cos(t*10+phase)*.71
  p,N=match(p,d)
  c['width']=float(np.linalg.norm(p[:,0]-p[:,-1],axis=1).max())
  c['length']=float(np.linalg.norm(np.diff(p.mean(1),axis=0),axis=1).sum())
  store(c,p,N,d['U'],d['C'],d['J'],d['W'])
def crown():
 for side in (-1,1):
  for i in range(77):
   # Staggered along the part. Front and back turn away from the crown at different rates.
   z=-38.+(i+rand(-.14,.91))*75/77
   layer=3 if i%11==4 else 1 if i%5==1 else 2
   rootX=split(z)+.65*np.sin(.29*z+1.3)+side*rand(-.8,1.35)
   t=np.linspace(0,1,16);dist=t*rand(33,50)
   ff=smooth((z+11)/45);rr=smooth((-z-3)/33)
   x=rootX+side*dist*(1.-.24*ff-.36*rr)
   b=z+(1.45+7*ff-16*rr+rand(-3.2,3.8))*t+1.13*np.sin(4*t+i*.47)*t
   x+=np.sin(5.3*t+.57*i)*1.6*t
   wave=np.sin(i*.47+5*t)*.46+rand(-.45,.31)
   radius=rand(2.4,6.1)
   y=roof(x,b)+wave-(1.26 if layer==1 else -.07 if layer==3 else 0)
   y-=rand(2.6,4.0)*np.exp(-(dist/radius)**2)
   y-=3.9*smooth((t-.6)/.4)
   y+=.8*np.sin(3*t)*ff
   if revision>=4:
    # Combed at a diagonal, splitting from an irregular, oblique root line.
    s0=smooth((z+38)/17)*smooth((36-z)/14)
    b+=s0*((5.2*side+5.9*np.sin(.097*z)+4.8)*np.sin(2.4*t)+rand(-2.8,2.8)*np.sin(t*5))
    x+=s0*(.78*np.sin(.23*z+2.7)+rand(-.9,1.3)*side)
    y=roof(x,b)+.8*wave-(1.14 if layer==1 else -.19 if layer==3 else 0)
    y-=rand(1.05,1.67)*np.exp(-(dx/rand(4.1,7.3))**2)
    y-=smooth((t-.66)/.34)*(2.1+6.*(1-rear))
    y+=s0*.78*np.sin(4*t+side)
   if revision>=5:
    # Each shaft starts inside the rooted transition, then lifts at its own rate.
    offset=rand(-1.3,1.3)
    b=z+(1.2+11*front-24*rear+rand(-4.2,4.2))*t + np.sin(t*4.8)*rand(-2.2,2.2)
    b+=side*3.1*np.sin(4*t+z*.04)
    if revision>=6:b+=2.4*np.sin(t*4.9+z*.16)*np.sin(t*3.1)
    x=split(b)+side*(dx*(1.-.24*front-.68*rear)+offset-1.6)+np.sin(t*5+z*.2)*1.12
    y=roof(x,b)+.6*wave-(.75 if layer==1 else -.28 if layer==3 else 0)
    y-=(2.18+.16*np.sin(z)) * np.exp(-(dx/rand(4.2,10.4))**2)
    y-=smooth((t-.68)/.32)*(2.1+5.*(1-rear))
    y+=.65*np.sin(5.4*t+z*.25+side)
    if layer==1:layer=2
   pts=np.stack([x,y,b],1)
   w=rand(.064,.087) if layer==3 else rand(4.3,6.05) if layer==1 else rand(1.9,4.5)
   guide(pts,layer,'crest',w,1,16,2 if layer==3 else 3,.086,.99,.08,1.09,.025,rand(.09,.34))
def flowing():
 # Curves fan from a wandering part toward temples and turn toward the back behind the whorl.
 for side in (-1,1):
  for i in range(84):
   z=-44+(i+rand(-.45,1.1))*82/84
   layer=3 if i%13==2 else 1 if i%4==0 else 2
   rear=smooth((-z-6)/34);front=smooth((z+2)/36)
   rootX=split(z)+.57*np.sin(.29*z+1.3)+side*rand(-2.0,.62)
   t=np.linspace(0,1,25)
   dx=t*(rand(48.,58.)-rootX*side)
   x=rootX+side*dx*(1.-.23*front-.68*rear)
   b=z+(1.4+8*front-22*rear+rand(-3.1,3.8))*t+1.25*np.sin(4*t+i*.47)*t
   x+=np.sin(5.3*t+.57*i)*1.8*t
   wave=np.sin(i*.47+5*t)*.34+rand(-.5,.44)
   y=roof(x,b)+wave-(1.14 if layer==1 else -.19 if layer==3 else 0)
   y-=rand(1.05,1.87)*np.exp(-(dx/rand(4.1,7.3))**2)
   y-=smooth((t-.69)/.31)*(2.1+6.*(1-rear))
   y+=.55*np.sin(3*t)*front
   pts=np.stack([x,y,b],1)
   w=rand(.05,.074) if layer==3 else rand(4.1,5.25) if layer==1 else rand(1.9,3.45)
   guide(pts,layer,'crest',w,1,19,2 if layer==3 else 3,.069,.99,.29,1.04,.025,rand(.29,.57))
def roots():
 # Fine interleaved roots tracing the surface of an asymmetric shallow furrow.
 for side in [-1,1]:
  m=44 if revision>=6 else 58
  for i in range(m):
   z=-36.+i*(66./m)+rand(-.38,.38)
   t=np.linspace(0,1,13)
   b=z+(3.3*np.sin(.096*z)+side*2.7+rand(-1.3,1.3))*t
   x=split(b)+side*(t*rand(14,24)-rand(.58,2.2))+.4*np.sin(.35*b)
   diff=x-split(b)
   y=roof(x,b)-.68-.98*np.exp(-(diff/3.5)**2)+rand(-.23,.26)-smooth((t-.53)/.47)*2.65
   y+=.3*np.sin(4*t+z*.39)
   guide(np.stack([x,y,b],1),2,'sprout',rand(2.27,3.8),1,10,3,.047,.99,.065,1.15,.025,.66)
def fringe_bridge():
 # Independent, curved fans connect the root stream to the forward fringe.
 for side in (-1,1):
  for i in range(24):
   f=(i+rand(.08,.95))/24
   z=21+f*18.5
   x=split(z)+rand(-2.2,1.3)
   fall=rand(-1.,1.)
   t=np.linspace(0,1,18)
   dx=t*rand(23,39)
   b=z+(7.4+3.1*fall)*np.sin(2.42*t)+(3 if side==1 else 4.7)*t
   x=x+side*dx*(.92-.26*f)
   y=roof(x,b)+1.4*np.sin(t*5+fall*.36)-1.9*np.exp(-(dx/4.5)**2)
   y+=.38*fall-5.8*t*t+.48*np.sin(t*8+3*i)
   guide(np.stack([x,y,b],1),2,'join',rand(2,4.2),1,15,3,.1,.97,.12,1.2,.03,.24)
def flicks():
 # Stagger fine wisps at the part and continue its front into the fringe.
 for i in range(32):
  t=np.linspace(0,1,18)
  z=rand(16,34)
  x=split(z)+rand(-2.2,2.4)
  dx=rand(-31,-12) if i%3 else rand(10,26)
  q=rand(-1,1)
  end=rand(39,46)
  b=z+(end-z)*np.sin(t*1.73)+3.6*np.sin(t*2.9)
  x=x+dx*(.55*t+.45*t*t)+q*np.sin(t*6.28)
  y=roof(x,b)+.25+3.1*np.sin(t*3.1)-1.9*np.cos(t*6+i*.21)
  y-=8*t**3
  if revision>=8:
   z=rand(17,34)
   side=1 if i%4==0 else -1
   x0=split(z)+rand(-3.2,3.)
   x=x0+side*t*rand(14,32)+np.sin(t*5+q)*2.
   b=z+(42-z)*np.sin(2.03*t)+rand(.1,5.3)*np.sin(t*3.1)
   y=roof(x,b)+.63*np.sin(7*t+q)-2.9*np.exp(-(t/.19)**2)+1.62*np.sin(t*4.6)-7.*t**3
   y=np.minimum(y,roof(x,b)+1.5)
  if revision>=9:
   x0=rand(7.5,15.2)
   x=x0+side*t*rand(14,32)+np.sin(t*5+q)*2.
   b=z+(41-z)*np.sin(t*1.82)+rand(1.7,4.2)*np.sin(t*3.1)
   y=roof(x,b)+.61*np.sin(7*t+q)-1.9*np.exp(-(t/.19)**2)+1.4*np.sin(t*4.6)-7.*t**3
   y=np.minimum(y,roof(x,b)+1.35)
  guide(np.stack([x,y,b],1),2,'flick',rand(1.7,3.8),1,13,3,.093,.88,.04,1.05,.014,.14)
def part_front():
 # Start along the actual hairline and arch upward with different slopes into each bank.
 for i in range(31):
  side=1 if i%3==0 else -1
  t=np.linspace(0,1,16)
  x0=rand(6.6,17.)
  z=rand(42.4,46.)
  x=x0+side*(t**1.36)*rand(17,36)+1.4*np.sin(t*5.1+i*.7)
  b=z+rand(1.3,4.)*np.sin(t*4.8)-rand(6.1,14.)*t
  y=rand(967,974)+rand(16,21)*np.sin(3.21*t)-t*t*rand(1.7,9.1)
  y=np.minimum(y,roof(x,b)+.63)
  guide(np.stack([x,y,b],1),2,'arc',rand(2.,3.55),2,12,3,.066,.94,.06,1.08,.04,.22)
def reduce_rows():
 # Only non-adjacent, nearly collinear interior rows. Exclude the tested foundation.
 for layer in (0,1,2,3):
  for c,d in layers[layer]:
   p=d['P']*1000;n=len(p)
   if n<9:continue
   residual=np.linalg.norm((p[2:]+p[:-2])*.5-p[1:-1],axis=2).max(1)
   da=np.abs((d['C'][2:,:,3]+d['C'][:-2,:,3])*.5-d['C'][1:-1,:,3]).max(1)
   remove=set()
   for k in np.argsort(residual):
    j=int(k)+1
    if j<2 or j>n-3 or j-1 in remove or j+1 in remove:continue
    if residual[k]<.215 and da[k]<.087:remove.add(j)
   keep=[k for k in range(n) if k not in remove]
   if not remove or check(p[keep],d['N'][keep]):continue
   c['n']=len(keep)
   for key in d:d[key]=d[key][keep]
   d['T']=tangent(d['P'],d['N'],d['U'])
def atlas_uv():
 for l in [0,1,2]:
  for i,(c,d) in enumerate(layers[l]):
   z=c['zone']
   # Parameterize by arc length. Place the new tapered tips at the strand endpoints.
   m=d['P'].mean(1)
   t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(m,axis=0),axis=1))]
   t/=t[-1]
   fine=l==2 and (c['width']<3.6 or i%3!=0)
   if z=='flick':fine=i%3!=0 or revision>=9
   if revision>=8 and z=='arc':fine=i%4==0
   if z=='sprout':
    fine=False
    hue=np.exp(-((m[:,0]*1000-split(m[:,2]*1000))/1.85)**2)
    d['C'][:,:,:3]+=(hue[:,None,None]*np.array([.94,.39,.2]))
   slot=int(rng.integers(0,8))+(8 if fine else 0)
   u=d['U'];sign=u[0,1,0]>u[0,0,0]
   ramp=np.linspace(.012,.988,c['cols']);a=rand(.003,.051)
   if z=='crest':a=rand(.002,.021)
   if revision>=3 and z=="crest":a=rand(.035,.107)
   u[:,:,0]=(slot+(ramp if sign else 1-ramp))/16.
   reach=rand(.908,.993) if l==2 else rand(.89,.936)
   if revision>=3 and z in ('fall','nape','ends','lock'):reach=rand(.97,.999)
   if z=='crest':reach=.985
   if revision>=4 and z=='crest':
    a=rand(.004,.045)
    d['C'][:,:,3]*=(.21+.79*smooth(t[:,None]/.18))
   if revision>=5 and z=='crest':
    d['C'][:,:,3]=(.036+.954*smooth((t[:,None]-.012)/.142))*(1-smooth((t[:,None]-.76)/.215))
    a=rand(.022,.082)
   if revision>=6 and z in ('crest','join'):
    if z=='join':fine=True
    d['C'][:,:,3]*=(.82+.17*np.sin(i*1.24))
   if revision>=4 and z in ('fall','nape','ends','lock'):reach=rand(.927,.981)
   u[:,:,1]=a+(reach-a)*t[:,None]
   c['slot']=slot
   if revision>=7:
    if revision>=8 and z=='arc':
     d['C'][:,:,3]*=(1.-smooth((t[:,None]-.68)/.31))
    if z in ('nape','fall','ends','lock'):
     dt=smooth((t[:,None]-.765-.015*np.sin(i*1.71))/.17)
     if revision>=8 and np.mean(m[-1,2])<-.059:dt=smooth((t[:,None]-.751-.033*np.cos(i*2))/.15)
     d['C'][:,:,3]*=(1.-.86*dt)
     if l==2:d['C'][:,:,3]*=1-.32*smooth((t[:,None]-.53)/.29)
    if z in ('sprout','join'):d['C'][:,:,:3]*=1.09
   d['T']=tangent(d['P'],d['N'],u)
   if z=='sprout':
    d['C'][:,:,3]=(.63+.36*smooth(t[:,None]/.13))*(1.-smooth((t[:,None]-.5)/.37))
    d['C'][:,:,:3]=np.minimum(1.,d['C'][:,:,:3])
   d['C'][:,:,:3]=np.clip(d['C'][:,:,:3]*rand(.91,1.17),0,1)
draw_existing()
if revision>=2:
 if revision==2:crown()
 else:flowing()
 if revision>=5:roots()
 if revision>=6:fringe_bridge()
 if revision>=7:flicks()
 if revision==8:part_front()
 atlas_uv()
 data.update(spec=np.array(.36),rough=np.array(.965))
if revision>=4:
 data['softEnd']=np.array(True)
 data.update(spec=np.array(.34),rough=np.array(.91))
if revision>=6:
 data.update(spec=np.array(.31),rough=np.array(.915))
if revision>=7:
 reduce_rows()
 data['batch']=np.array(True)
save()
