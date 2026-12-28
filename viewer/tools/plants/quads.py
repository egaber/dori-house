"""Leaf components -> textured quads. Checks how well an affine UV map describes each scanned leaf."""
from gl import *
def leaf_quads(P,U,F,c=None):
    c=components(P,F) if c is None else c
    ids,lab=np.unique(c,return_inverse=True);n=len(ids)
    v=F.reshape(-1);l=np.repeat(lab,3)                       # every corner counts, so big triangles weigh more evenly
    p,u=P[v],U[v]
    cnt=np.bincount(l,minlength=n).astype(float)
    def mean(x): return np.stack([np.bincount(l,x[:,k],n) for k in range(x.shape[1])],1)/cnt[:,None]
    pm,um=mean(p),mean(u);dp,du=p-pm[l],u-um[l]
    a=np.bincount(l,du[:,0]**2,n);b=np.bincount(l,du[:,0]*du[:,1],n);d=np.bincount(l,du[:,1]**2,n);det=a*d-b*b
    ok=det>1e-14
    xu=np.stack([np.bincount(l,dp[:,k]*du[:,0],n) for k in range(3)],1);xv=np.stack([np.bincount(l,dp[:,k]*du[:,1],n) for k in range(3)],1)
    D=np.where(ok,det,1)[:,None]
    Tu=(d[:,None]*xu-b[:,None]*xv)/D;Tv=(a[:,None]*xv-b[:,None]*xu)/D
    lo=np.full((n,2),9.);hi=np.full((n,2),-9.);np.minimum.at(lo,l,u);np.maximum.at(hi,l,u)
    r=dp-du[:,:1]*Tu[l]-du[:,1:]*Tv[l];err=np.sqrt(np.bincount(l,(r**2).sum(1),n)/cnt)
    # curl along the leaf and fold across it, both as a share of the leaf's own size
    N=np.cross(Tu,Tv);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12;rn=(r*N[l]).sum(1);sz=np.maximum(hi-lo,1e-6);mid=(hi+lo)/2
    x=(u[:,0]-mid[l,0])/sz[l,0]*2;y=-(u[:,1]-mid[l,1])/sz[l,1]*2
    def slope(f):
        fm=np.bincount(l,f,n)/cnt;g=f-fm[l];return np.bincount(l,g*rn,n)/np.maximum(np.bincount(l,g*g,n),1e-9)
    curl=slope(y*y)/(np.linalg.norm(Tv,axis=1)*sz[:,1]+1e-9);fold=slope(np.abs(x))/(np.linalg.norm(Tu,axis=1)*sz[:,0]+1e-9)
    return dict(center=pm,uv=um,Tu=Tu,Tv=Tv,lo=lo,hi=hi,err=err,ok=ok,tris=cnt/3,lab=lab,curl=curl,fold=fold)
