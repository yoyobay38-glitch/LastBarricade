from glb import Glb
a,b=[Glb(path+'Zombie_Animated.glb') for path in ('release/v1/','release/')]
assert len(a.d['animations'])==71 and len(b.d['animations'])==84
assert b.buf[:len(a.buf)]==a.buf
for k,v in a.d.items():
 if k=='buffers':continue
 if k in ['bufferViews','accessors','animations']:assert v==b.d[k][:len(v)],k
 else:assert v==b.d[k],k
print('GLB original data verified',len(a.buf),'bytes')
