"""Paired elbow tests with matched geometric flexion; independent surface checks."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from base5 import *
from bends5 import measure,f
M={}
for angle in (45,90):
 pose(68)
 for sd,sig in zip(sides,[1,-1]):
  k=sd+'ForeArm';r=B[k].matrix_local.to_quaternion()
  l=0.;hi=115.
  for it in range(22):
   e=(l+hi)/2
   a=V(H[k]-H[sd+'Arm']);b=Q((0,0,1),rad(-sig*e))@V(H[sd+'Hand']-H[k])
   if degrees(a.angle(b))<angle:l=e
   else:hi=e
  P[k].rotation_quaternion=r.inverted()@Q((0,0,1),rad(-sig*e))@r
 refresh()
 M[str(angle)]=measure('angle'+str(angle))
 assert max(abs(j-angle)for j in M[str(angle)]['elbows'])<.001
pose()
base=tree(p,f)
x,y,z=p.T
extra={}
# Only the dorsal / palmar rays are interpreted near the merged bases of the fingers.
for sd,sgn in zip(sides,[1,-1]):
 G={}
 for digit in fingers:
  k=sd+'Hand'+digit
  for i in [1,2,3]:
   q=H[k+str(i)]
   rays=[]
   for sign in (-1,1):
    v,n,j,dst=base.ray_cast(V(q),V((0,0,sign)),.03)
    rays.append(dst*cm if v is not None and n[2]*sign>0 else None)
   G[digit+str(i)]=rays
 a=sd+'HandThumb'
 k=H[a+'2'];v=base.ray_cast(V(k),V((0,0,-1)),.03)[0]
 pts=p[cats==a+'3'];u=H[a+'4']-H[a+'1'];u=u/norm(u);tip=pts[(pts@u).argmax()]
 # Surface section of lateral ankle has a local transverse maximum above the foot.
 def plane(q):
  pp=p[(x*sgn>.015)&(abs(z-q)<.0025)]
  return np.ptp(pp[:,0])
 ankle=max(np.arange(.052,.073,.0004),key=plane)
 # anterior prominence on the upper part of the knee relative to chord in side view
 def contour(q):
  return p[(x*sgn>.025)&(abs(z-q)<.0024),1].min()
 a1,b1=.284,.368
 c1,c2=contour(a1),contour(b1)
 kp=max(np.arange(.294,.351,.0005),key=lambda q:c1+(q-a1)*(c2-c1)/(b1-a1)-contour(q))
 extra[sd]=dict(hand_z_cm=G,thumb_distal_cm=norm(tip-np.array(v))*cm,ankle_bulge=ankle*cm,knee_front=kp*cm,knee_ankle=(kp-ankle)*cm,hip_knee=(H[sd+'UpLeg'][2]-kp)*cm)
print('extra',extra)
write('control',dict(matched=M,skin=extra))
