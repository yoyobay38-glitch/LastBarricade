"""Recompute V5 metrics from the pinned V4 file using Blender + numpy. All distances in cm except explicitly named data."""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from base5 import *
from collections import Counter
import csv
E=extent()
info=dict(source_sha256=sha,blender=bpy.app.version_string,prop=E,raw_height_units=h,floor_units=floor,cm_per_unit=cm,rig_joints_cm={n:c*cm for n,c in H.items()},n_bones=len(P),n_keys=len(body.data.shape_keys.key_blocks)-1)
_,f=geo(body)
t=tree(p,f)
_,index,ids=np.unique(p,axis=0,return_index=True,return_inverse=True)
ids=ids.ravel()
# Weld indices for inspection only. No mesh edits.
def hit(origin,axis,limit=.15):
 a,n,i,d=t.ray_cast(V(origin),V(axis),limit)
 return (np.array(a),d) if a is not None else (None,None)
def ring(a,axis,subset):
 # Linear intersections of mesh edges with anatomical slice.
 q=p[subset]
 z=q[:,:,axis]-a
 tri=q[(z.min(1)<=0)&(z.max(1)>0)]
 e=tri.reshape(-1,3);r=np.roll(tri,1,1).reshape(-1,3)
 ok=(e[:,axis]>a)!=(r[:,axis]>a)
 e=e[ok];r=r[ok];return e+(r-e)*((a-e[:,axis])/(r[:,axis]-e[:,axis]))[:,None]
def point(mask,ax,mx=True):
 v=p[mask];return v[(np.argmax if mx else np.argmin)(v[:,ax])]
def breadth(v):return float(np.ptp(v[:,0]))*cm
def limb(n,k):return norm(H[n]-H[k])*cm
def capsule_stats(coord,pos,axis,f0):
 # bounding ellipse proxy, dense 0.05 cm longitudinal scan
 rows=[]
 for a in coord:
  q=ring(pos*a,axis,f0);lo=q.min(0);hi=q.max(0);sp=np.delete(hi-lo,axis)
  rows.append((np.prod(sp),a,(lo+hi)*.5,lo,hi))
 return min(rows,key=lambda x:x[0])
def joint(n,along,r):
 v=H[n];u=along/norm(along)
 a=np.cross(u,np.array([0.,0.,1.]) if abs(u[2])<.87 else np.array([0.,1.,0.]))
 a/=norm(a);b=np.cross(u,a)
 hits=[hit(v,c,r)[1]for c in [a,-a,b,-b]]
 units=[None if x==None else x*cm for x in hits]
 return dict(radii=units,offset=None if None in hits else .5*norm(np.array(units[::2])-np.array(units[1::2])),depth=t.find_nearest(v)[3]*cm)
A={};land={};J={};tips={}
x,y,z=p.T
for side,s in zip(sides,[1,-1]):
 loc=s*x;g=side+'Hand'
 block=f[((loc>.115)&(loc<.328)&(z>.740))[f].all(1)]
 elbow=capsule_stats(np.arange(.155,.201,.00030),s,0,block)
 wrist=capsule_stats(np.arange(.263,.309,.00030),s,0,block)
 # The shoulder crest is a surface proxy. No palpable bony landmarks on this mesh.
 sh=point((loc>.064)&(loc<.100)&(z>.79)&(z<.85),2)
 el=elbow[2];wr=wrist[2]
 # Most distal surface of each ray, along that finger's own centre line.
 tips[side]={};land[side]={'shoulder':sh*cm,'elbow':el*cm,'wrist':wr*cm}
 d=A[side]={}
 for nm,end in [('Arm','ForeArm'),('ForeArm','Hand'),('UpLeg','Leg'),('Leg','Foot')]:
  u,v=side+nm,side+end;d[nm]=limb(u,v)
  J[u]=joint(u,H[v]-H[u],.19 if nm in ('Arm','UpLeg')else .079)
 J[g]=joint(g,H[g+'Middle1']-H[g],.08)
 J[side+'Foot']=joint(side+'Foot',H[side+'Foot']-H[side+'Leg'],.1)
 d['digits']={}
 for name in fingers:
  k=g+name
  seq=[H[k+str(i)] for i in range(1,5)]
  along=seq[-1]-seq[0];u=along/norm(along)
  pts=p[cats==k+'3'];tip=pts[(pts@u).argmax()]
  tips[side][name]=tip
  # Palm-side surface point at projected digit root. A crease approximation.
  base=hit(seq[0],(0,0,-1),.035)[0]
  assert base is not None
  d['digits'][name]=dict(chain=sum(norm(a-b)for a,b in zip(seq,seq[1:]))*cm,surface=norm(tip-base)*cm,longitudinal=abs((tip-base)@u)*cm,tip_delta=norm(tip-seq[-1])*cm,root_skin=base*cm,tip=tip*cm)
  for i,q in enumerate(seq[:-1]):
   J[k+str(i+1)]=joint(k+str(i+1),seq[i+1]-q,.056)
 mid=tips[side]['Middle'];d['hand_rig']=limb(g,g+'Middle4')
 d['hand_hybrid']=norm(H[g]-mid)*cm
 d['rig_total']=d['Arm']+d['ForeArm']+d['hand_rig']
 d['surface_upper']=abs(sh[0]-el[0])*cm;d['surface_fore']=abs(el[0]-wr[0])*cm
 d['surface_hand']=abs(mid[0]-wr[0])*cm
 d['surface_total']=abs(mid[0]-sh[0])*cm
 d['elbow_x_delta']=(abs(H[side+'ForeArm'][0])-abs(el[0]))*cm
 d['wrist_x_delta']=(abs(H[g][0])-abs(wr[0]))*cm
 # Separate thumb using the dominant group and sample the outer edges of the palm at II and V.
 i=H[g+'Index1'];l=H[g+'Pinky1']
 idx=((np.abs(x-i[0])<.0028)&(z>.79)&(np.isin(cats,[g,g+'Index1'])))
 pink=((np.abs(x-l[0])<.0028)&(z>.79)&(np.isin(cats,[g,g+'Pinky1'])))
 outer1=point(idx,1,False);outer2=point(pink,1)
 d['palm_width']=abs(outer2[1]-outer1[1])*cm
 d['palm_center_width']=limb(g+'Index1',g+'Pinky1')
 d['palm_length']=abs(H[g+'Middle1'][0]-wr[0])*cm
 land[side].update(palmII=outer1*cm,palmV=outer2*cm)
 foot=p[(z<.046)&(loc>.028)]
 d['foot_length']=np.ptp(foot[:,1])*cm
 d['foot_rig']=limb(side+'Foot',side+'ToeBase')+limb(side+'ToeBase',side+'Toe_End')
 # Knee/ankle contour centres along the leg axis, independent of weights
 legfaces=f[((loc>.009)&(z<.46))[f].all(1)]
 for name,lo,hi,bn in [('knee',.288,.352,'Leg'),('ankle',.048,.112,'Foot')]:
  a=capsule_stats(np.arange(lo,hi,.0006),1,2,legfaces)
  land[side][name]=a[2]*cm
  d[name+'_z_delta']=(H[side+bn][2]-a[1])*cm
 d['thigh_surface']=abs(H[side+'UpLeg'][2]*cm-land[side]['knee'][2])
 d['shin_surface']=land[side]['knee'][2]-land[side]['ankle'][2]
 d['leg_ratio']=(H[side+'UpLeg'][2]-floor)*100/h
 d['arm_ratio']=d['surface_upper']/d['surface_fore']
# Closest longitudinal analogue of maximal reach at fixed roots, including skin past the wrist.
def side_sum(k):return sum(A[s][k]for s in sides)
head=point((abs(x)<.018)&(y<-.029)&(z>.84),2,False)
base=point((abs(x)<.012)&(y<.0)&(z>.814)&(z<.852),1)
# Use the narrowest horizontal neck section as reproducible proxy for a neck level.
necklevel=min((np.ptp(ring(q,2,f)[:,0]),q) for q in np.arange(.85,.866,.0005))[1]
# Midline crotch, frontal upper chest, external hip breadth. Garments are part of the body.
crotch=point((abs(x)<.0025)&(z>.40),2,False)
chest=point((abs(x)<.075)&(z>.719)&(z<.784),1,False)
pel=p[(z>.47)&(z<.598)]
acrom=abs(land['Left']['shoulder'][0]-land['Right']['shoulder'][0])
shoulder=limb('LeftArm','RightArm')
other=dict(span=norm(tips['Left']['Middle']-tips['Right']['Middle'])*cm,span_x=np.ptp(x)*cm,span_rig=limb('LeftHandMiddle4','RightHandMiddle4'),centres=shoulder,crest=acrom,upper_bound=shoulder+side_sum('Arm')+side_sum('ForeArm')+side_sum('hand_hybrid'),crown_chin=(z.max()-head[2])*cm,neck_visible=(head[2]-base[2])*cm,neck_bone=limb('Neck','Head'),trunk_bones=limb('Neck','Hips'),trunk_front=(base[2]-crotch[2])*cm,chest_width=breadth(ring(chest[2],2,f)),hip_width=breadth(pel),crotch_height=(crotch[2]-floor)*cm,crotch_pct=(crotch[2]-floor)*100/h,head_base=head*cm,notch=base*cm,neck_min=necklevel*cm,crotch=crotch*cm,chest=chest*cm)
info.update(arms=A,points_cm=land,centering_cm=J,body=other)
write('metrics',info)
print('SHAPE',other)
for s in sides:print(s,{k:round(v,3)for k,v in A[s].items()if k!='digits'})
for n in ('LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand'):print(n,J[n])
