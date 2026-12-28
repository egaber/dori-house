"""Leaves of one scanned plant as (pivot at the petiole, axes base->tip, across, normal, length, width, picture)."""
from gl import *
from quads import leaf_quads
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as S
from scipy import ndimage as nd
from PIL import Image
import glob
def occlusion(P,area,cell=.14,k=.62):
    """Mean visibility of the sky through the crown, by marching a leaf-area grid."""
    lo=P.min(0)-cell;n=np.ceil((P.max(0)+cell-lo)/cell).astype(int)+1
    g=np.zeros(n);i=((P-lo)/cell).astype(int);np.add.at(g,tuple(i.T),area);g/=cell**3   # m2 per m3
    r=np.random.default_rng(3);out=np.zeros(len(P));wt=0
    for a in range(18):
        t=(a+.5)/18;y=t**.6;h=np.sqrt(1-y*y);f=a*2.39996;d=np.array([h*np.cos(f),y,h*np.sin(f)]);w=.35+y
        tau=np.zeros(len(P))
        for s in range(1,22):
            q=((P+d*cell*(s-.35)-lo)/cell).astype(int);ok=((q>=0)&(q<n)).all(1);v=np.zeros(len(P));v[ok]=g[tuple(q[ok].T)];tau+=v*cell
        out+=w*np.exp(-k*tau);wt+=w
    return out/wt
def picture(src,tex,al):
    a=np.asarray(Image.open(glob.glob(f'ph/{src}/textures/{src}_{al}_1k.*')[0]).convert('L')).astype(np.float32)/255
    return a
def oriented(src,nodes=None,tex='leaves_diff',al='leaves_alpha',leafmat='leaves'):
    prims=[p for p in Model('ph/'+src).prims() if nodes is None or p[0] in nodes]
    A=picture(src,tex,al);H,W=A.shape;out=[];pic={}
    wood=[p[2] for p in prims if not p[1].endswith(leafmat)];tree=cKDTree(np.concatenate(wood)[::2])
    for name,mat,P,Q,U,F in prims:
        if not mat.endswith(leafmat): continue
        q=leaf_quads(P,U,F);ok=q['ok'];lo,hi=q['lo'][ok],q['hi'][ok];Tu,Tv=q['Tu'][ok],q['Tv'][ok];c,uv=q['center'][ok],q['uv'][ok]
        cell=np.round(np.concatenate([lo,hi],1)/.012).astype(int);u,inv=np.unique(cell,axis=0,return_inverse=True);inv=inv.reshape(-1)
        for j in range(len(u)):
            m=inv==j;r=np.r_[lo[m].mean(0),hi[m].mean(0)]
            x0,x1=int(r[0]*W),int(np.ceil(r[2]*W));y0,y1=int(r[1]*H),int(np.ceil(r[3]*H));a=A[y0:y1,x0:x1]>.45
            l,n=nd.label(a)
            if n>1: a=l==1+np.argmax([(l==k).sum() for k in range(1,n+1)])
            ys,xs=np.nonzero(a)
            if len(xs)<12: continue
            # principal axis in pixels, y down
            p=np.stack([xs+.5,ys+.5],1).astype(float);pm=p.mean(0);w,v=np.linalg.eigh(np.cov((p-pm).T));d=v[:,1];t=(p-pm)@d;s=(p-pm)@np.array([-d[1],d[0]])
            e0,e1=pm+d*t.min(),pm+d*t.max();half=np.percentile(np.abs(s),99)
            at=lambda e:c[m]+Tu[m]*((e[0]+x0)/W-uv[m][:,:1])+Tv[m]*((e[1]+y0)/H-uv[m][:,1:])
            k=np.flatnonzero(m);take=slice(None,None,max(1,m.sum()//400));p0,p1=at(e0),at(e1)
            if tree.query(p0[take])[0].mean()>tree.query(p1[take])[0].mean(): p0,p1,e0,e1=p1,p0,e1,e0
            g=np.array([-(e1-e0)[1],(e1-e0)[0]])/np.linalg.norm(e1-e0)      # to the right when the tip is up (y down)
            across=Tu[m]*g[0]/W+Tv[m]*g[1]/H
            wd=np.linalg.norm(across,axis=1)*2*half;ln=np.linalg.norm(p1-p0,axis=1)
            key=tuple(np.round(r*200).astype(int));pic[key]=dict(rect=(x0,y0,x1,y1),base=(e0+[x0,y0]).tolist(),tip=(e1+[x0,y0]).tolist(),half=float(half),tri=(U[F[q['lab']==np.flatnonzero(ok)[np.flatnonzero(m)[0]]]]*[W,H]).tolist(),n=pic.get(key,{}).get('n',0)+int(m.sum()))
            y=(p1-p0)/np.maximum(ln,1e-6)[:,None];x=across/np.maximum(np.linalg.norm(across,axis=1),1e-9)[:,None];x-=(x*y).sum(1,keepdims=True)*y;x/=np.linalg.norm(x,axis=1,keepdims=True)+1e-9
            out.append((p0,x,y,ln,wd,np.full(len(k),list(pic).index(key))))
    p,x,y,ln,wd,cell=[np.concatenate(v) for v in zip(*out)]
    good=(ln>.004)&(ln<.8)&np.isfinite(p).all(1);p,x,y,ln,wd,cell=p[good],x[good],y[good],ln[good],wd[good],cell[good]
    # leaves face the sky: let the normal point up on average, so pictures show their upper side
    z=np.cross(x,y);f=z[:,1]<0;x[f]*=-1;z[f]*=-1
    return dict(p=p,x=x,y=y,z=z,l=ln,w=wd,cell=cell),pic
