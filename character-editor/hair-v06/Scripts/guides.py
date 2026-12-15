"""Shared v04 Catmull-Rom interpolation and the historical UV regions."""
import numpy as np
boxes=[(1,5,181,455),(189,5,269,450),(272,6,364,450),(368,6,467,450),(473,6,558,455),(565,5,659,451),(662,4,772,455),(774,5,899,451),(1,460,180,898),(191,466,228,660),(230,465,268,685),(273,466,324,684),(330,462,354,895),(354,462,381,897),(381,462,415,896),(416,462,448,896),(451,462,485,896),(488,462,516,896),(520,462,568,897),(570,462,612,897),(614,462,672,897),(676,462,736,898),(737,462,815,897),(818,462,899,897)]
def norm(v):return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-8)
def smooth(x):
 x=np.clip(x,0,1);return x*x*(3-2*x)
def sample(p,n):
 p=np.array(p,float)
 l=np.cumsum(np.r_[0,np.linalg.norm(np.diff(p,axis=0),axis=1)])
 t=np.interp(np.linspace(0,l[-1],n),l,np.arange(len(p)))
 j=np.minimum(t.astype(int),len(p)-2)
 f=(t-j)[:,None]
 a,c=p[j],p[j+1]
 r=(c-p[(j-1).clip(0)])/2
 s=(p[(j+2).clip(max=len(p)-1)]-a)/2
 return a+(c-a)*smooth(f)+f*(1-f)*((1-f)*r-f*s)

def outward(p):
 d=p-[0,944,-12];d[:,0]*=1.25;d[:,1]=np.maximum(0,d[:,1])*1.18
 return norm(d)
