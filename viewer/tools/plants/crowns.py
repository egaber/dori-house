"""Crowns: scanned leaf positions and branches of whole trees, in metres, standing on their own origin."""
from gl import *
from orient import occlusion,oriented
from paths import SIMPLIFY
from scipy.spatial.transform import Rotation as S
from scipy.sparse.csgraph import dijkstra
import json,subprocess,os,pickle,sys
SPEC={
 'olive':dict(src='island_tree_01',trunk='island_tree_01',tris=3400,twigs=230,leaf=.150,keep=8200,area=.17),
 'shade':dict(src='island_tree_02',trunk='island_tree_02',tris=3000,twigs=230,leaf=.080,keep=16000),
 'feather':dict(src='tree_small_02',trunk='tree_small_02_trunk',tris=2400,twigs=150,leaf=.060,keep=17000,maxleaf=.09),
}
def centreline(P,F,seg=.13):
    """Every separate branch as rings: centre and radius, thick end first"""
    G,n=weld(P,F);W=np.zeros((n,3));W[G.reshape(-1)]=P[F.reshape(-1)]
    e=np.unique(np.sort(np.concatenate([G[:,[0,1]],G[:,[1,2]],G[:,[2,0]]]),1),axis=0);e=e[e[:,0]!=e[:,1]]
    d=np.linalg.norm(W[e[:,0]]-W[e[:,1]],axis=1);g=coo_matrix((np.r_[d,d],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(n,n)).tocsr()
    k,c=connected_components(g,directed=False)
    def far(v): o=np.lexsort((v,c));return o[np.r_[np.flatnonzero(np.diff(c[o])),len(o)-1]]
    cm=np.stack([np.bincount(c,W[:,i],k) for i in range(3)],1)/np.bincount(c,minlength=k)[:,None]
    a=far(np.linalg.norm(W-cm[c],axis=1));da=dijkstra(g,indices=a,min_only=True);b=far(da);L=da[b]
    rings=np.clip(np.round(L/seg),1,9).astype(int)+1;off=np.r_[0,np.cumsum(rings)];t=da/np.maximum(L[c],1e-9)
    r=np.clip(np.round(t*(rings[c]-1)),0,rings[c]-1).astype(int)+off[c];m=off[-1];cnt=np.bincount(r,minlength=m)
    C=np.stack([np.bincount(r,W[:,i],m) for i in range(3)],1)/np.maximum(cnt,1)[:,None];own=np.repeat(np.arange(k),rings);i0=np.maximum(np.arange(m)-1,off[own]);i1=np.minimum(np.arange(m)+1,off[own+1]-1)
    ax=C[i1]-C[i0];ax/=np.linalg.norm(ax,axis=1,keepdims=True)+1e-9
    v=W-C[r];v-=(v*ax[r]).sum(1,keepdims=True)*ax[r];R=np.bincount(r,np.linalg.norm(v,axis=1),m)/np.maximum(cnt,1)
    out=[]
    for j in range(k):
        s=slice(off[j],off[j+1])
        if (cnt[s]==0).any(): continue
        q,rr=C[s].copy(),R[s].copy();q[0]=W[a[j]];q[-1]=W[b[j]]
        if rr[0]<rr[-1]: q,rr=q[::-1],rr[::-1]
        out.append((q,rr,L[j]*rr.mean()))
    out.sort(key=lambda v:-v[2]);return out
def simplify(name,P,N,U,F,tris):
    with open(f'work/{name}.raw','wb') as f:
        for a,t in ((P,'<f4'),(N,'<f4'),(U,'<f4'),(F,'<u4')): f.write(a.astype(t).tobytes())
    json.dump([dict(material=name,v=len(P),t=len(F))],open(f'work/{name}.raw.json','w'))
    print(subprocess.run(['node',SIMPLIFY,name,str(tris)],capture_output=True,text=True).stdout.strip())
    g=json.load(open(f'work/{name}.lod.json'))[0];b=np.fromfile(f'work/{name}.lod','<u4');v=g['v'];o=0;R=[]
    for n,t in ((v*3,'<f4'),(v*3,'<f4'),(v*2,'<f4'),(g['t']*3,'<u4')): R.append(b[o:o+n].view(t));o+=n
    return R[0].reshape(-1,3),R[1].reshape(-1,3),R[2].reshape(-1,2),R[3].reshape(-1,3)
def placed(s):
    """Leaves and wood of the chosen plants, moved to their places around the origin"""
    src=s['src'];out=[];wood=[]
    for node,k,turn,move in s.get('parts',[(None,1,0,(0,0,0))]):
        prims=[p for p in Model('ph/'+src).prims() if node is None or p[0]==node];L,_=oriented(src,node and [node],al=s.get('al','leaves_alpha'),tex=s.get('tex','leaves_diff'))
        w=[p for p in prims if not p[1].endswith('leaves')];lo=min(p[2][:,1].min() for p in w);base=np.concatenate([p[2] for p in w]);h=np.ptp(base[:,1])
        b=base[(base[:,1]>lo+.05*h)&(base[:,1]<lo+.10*h)] if 'trunk' in s else base[base[:,1]<lo+.05*h];O=np.array([b[:,0].mean(),lo,b[:,2].mean()]);R=S.from_euler('y',turn,degrees=True)
        at=lambda P:R.apply(P-O)*k+move
        out.append(dict(p=at(L['p']),x=R.apply(L['x']),y=R.apply(L['y']),z=R.apply(L['z']),l=L['l']*k));wood+=[(q[1],at(q[2]),R.apply(q[3]),q[4],q[5],k) for q in w]
    return {k:np.concatenate([o[k] for o in out]) for k in out[0]},wood
def build(name,s):
    rng=np.random.default_rng(11)
    L,wood=placed(s)
    if s.get('maxleaf'):
        ok=L['l']<s['maxleaf'];L={k:v[ok] for k,v in L.items()}
    n=len(L['p']);k=s['leaf']/np.median(L['l'])
    p,x,y,z,l=L['p'],L['x'],L['y'],L['z'],np.minimum(L['l']*k,s['leaf']*1.7)
    if n>=s['keep']: i=rng.permutation(n)[:s['keep']]
    else: i=np.r_[np.arange(n),rng.integers(0,n,s['keep']-n)]
    p,x,y,z,l=p[i].copy(),x[i],y[i],z[i],l[i].copy()
    extra=np.arange(len(i))>=n if n<s['keep'] else np.zeros(len(i),bool);m=extra.sum()
    turn=S.from_rotvec(rng.normal(0,.55,(m,3)));x[extra]=turn.apply(x[extra]);y[extra]=turn.apply(y[extra]);z[extra]=turn.apply(z[extra]);p[extra]+=rng.normal(0,.030,(m,3));l[extra]*=rng.uniform(.75,1.05,m)
    f=z[:,1]<0;x[f]*=-1;z[f]*=-1
    ao=occlusion(p+y*l[:,None]*.5,l*l*s.get('area',.42)*.7,cell=.16,k=.55)
    out=dict(p=p,x=x,y=y,z=z,l=l,ao=ao,leafPicture=s['src'])
    tubes=[]
    for mat,P,N,U,F,k in wood:
        if mat==s.get('trunk'):
            keep=(P[F][:,:,1].max(1)>.05);F=F[keep];out['trunk']=simplify(name+'_trunk',P,N,U,F,s['tris'])
        else: tubes+=centreline(P,F)
    tubes.sort(key=lambda v:-v[2]);out['tubes']=[(a,b) for a,b,_ in tubes[:s['twigs']]]
    print(name,'leaves',len(p),'from',n,'median cm',round(np.median(l)*100,1),'ao',np.percentile(ao,[5,50,95]).round(2),'height',round(max(p[:,1].max(),0),2),'radius',np.percentile(np.hypot(p[:,0],p[:,2]),[50,98]).round(2),'crown y',np.percentile(p[:,1],[2,50,98]).round(2),'tubes',len(out['tubes']),'thinnest mm',round(min(b.mean() for _,b in out['tubes'])*1000,1),'rings',sum(len(b) for _,b in out['tubes']),flush=True)
    return out
if __name__=='__main__':
    todo=sys.argv[1:] or list(SPEC)
    for n in todo: pickle.dump(build(n,SPEC[n]),open(f'work/{n}.crown','wb'))
