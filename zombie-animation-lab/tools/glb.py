import json,numpy as np,struct
from pathlib import Path
from scipy.spatial.transform import Rotation as R
class Glb:
 def __init__(self,path):
  raw=Path(path).read_bytes()
  n=struct.unpack_from('<I',raw,12)[0]
  self.d=json.loads(raw[20:20+n]);self.buf=bytearray(raw[28+n:])
 def get(self,i):
  a=self.d['accessors'][i];v=self.d['bufferViews'][a['bufferView']]
  return np.frombuffer(self.buf,dtype={5126:'<f',5125:'<I',5123:'<H',5121:'B'}[a['componentType']],count=a['count']*{'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']],offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],-1).copy()
