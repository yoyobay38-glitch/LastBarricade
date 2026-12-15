from pathlib import Path
import numpy as np, sys, json,struct, hashlib, zipfile, re, math
root=Path(__file__).resolve().parents[1]
src=root/'Source/Heroine_Eyes_Prototype_v04.glb'
ref=root/'References'
tex=root/'Textures'
out=root/'Output'
rep=root/'Reports'
renders=root/'Renders'
proto=root/'Prototypes'
def put(f,o):f.write_text(json.dumps(o,ensure_ascii=False,indent=1,default=lambda v:v.tolist()),encoding='utf8')
def sha(d):return hashlib.sha256(d).hexdigest()
def load(f):
 raw=f.read_bytes()
 assert struct.unpack_from('<4sII',raw)==(b'glTF',2,len(raw))
 n=struct.unpack_from('<I',raw,12)[0]
 return json.loads(raw[20:20+n]),bytearray(raw[28+n:])
def save(f,g,b):
 b.extend(bytes(-len(b)%4))
 g['buffers'][0]['byteLength']=len(b)
 j=json.dumps(g,separators=(',',':')).encode()
 j+=b' '*(-len(j)%4)
 f.write_bytes(struct.pack('<4s4I',b'glTF',2,len(j)+len(b)+28,len(j),0x4e4f534a)+j+struct.pack('<II',len(b),0x004e4942)+b)
def arr(g,b,i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']]
 d={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
 k={'VEC2':2,'VEC3':3,'VEC4':4,'SCALAR':1,'MAT4':16}[a['type']]
 assert 'byteStride' not in v
 return np.frombuffer(b,d,count=a['count']*k,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k)
def mesh(g,b,i):
 p=g['meshes'][i]['primitives'][0]
 return {k:arr(g,b,v) for k,v in p['attributes'].items()},arr(g,b,p['indices']).reshape(-1,3)
def components(v,f):
 vv,inv=np.unique(v,axis=0,return_inverse=True)
 inv=inv.ravel()
 e=inv[f];a=e.ravel();b=np.roll(e,1,1).ravel()
 lab=np.arange(len(vv))
 while True:
  old=lab.copy()
  np.minimum.at(lab,a,lab[b]);np.minimum.at(lab,b,lab[a])
  lab=lab[lab]
  if (lab==old).all():break
 ids=lab[inv]
 order=np.argsort(ids)
 return sorted(np.split(order,np.where(np.diff(ids[order]))[0]+1),key=len,reverse=True)
import zlib
def png(a):
 def chunk(k,d):return struct.pack('>I',len(d))+k+d+struct.pack('>I',zlib.crc32(k+d))
 h,w=a.shape[:2]
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,{1:0,3:2,4:6}[1 if a.ndim==2 else a.shape[2]],0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(b'\0'+row.tobytes() for row in a),3))+chunk(b'IEND',b'')
