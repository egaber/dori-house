"""Grown plants: branches compete for space inside an envelope, then shoots carry leaves in a spiral."""
import numpy as np,pickle,sys
from scipy.spatial import cKDTree
from orient import occlusion
UP=np.array([0,1.,0])
def unit(v): return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-9)
def noise(p,f,seed):
    """Smooth lumps, about -1..1"""
    r=np.random.default_rng(seed);k=r.normal(0,1,(9,3))*f;a=r.uniform(0,6.28,9);return np.sin(p@k.T+a).mean(1)*1.9
def colonise(attract,roots,D=.07,reach=.55,kill=.13,lift=.12,wander=.16,seed=1,limit=420):
    r=np.random.default_rng(seed);N=[np.array(q[0],float) for q in roots];V=[unit(np.array(q[1],float)) for q in roots];par=[-1]*len(roots)
    # stems first climb toward the crown
    for j,(p,d,climb) in enumerate(roots):
        i=j;q=N[j].copy();v=V[j].copy()
        while q[1]<climb:
            v=unit(v+r.normal(0,wander*.55,3)+UP*.05);q=q+v*D;N.append(q.copy());V.append(v.copy());par.append(i);i=len(N)-1
    A=attract.copy()
    for it in range(limit):
        P=np.array(N);T=cKDTree(P);d,i=T.query(A,distance_upper_bound=reach);ok=np.isfinite(d)
        if not ok.any():
            # nothing near enough: stretch the closest branch
            d,i=T.query(A);k=d.argmin();ok=np.zeros(len(A),bool);ok[k]=True
        g=np.zeros_like(P);np.add.at(g,i[ok],unit(A[ok]-P[i[ok]]));use=np.unique(i[ok]);v=unit(unit(g[use])+np.array(V)[use]*.35+UP*lift+r.normal(0,wander,(len(use),3)))
        q=P[use]+v*D;dd,_=T.query(q);good=dd>D*.45
        if not good.any(): break
        for a,b,c in zip(use[good],q[good],v[good]): N.append(b);V.append(c);par.append(int(a))
        A=A[cKDTree(np.array(N)).query(A)[0]>kill]
        if len(A)<max(4,len(attract)*.012): break
    return np.array(N),np.array(V),np.array(par)
def thickness(par,tip,power,scale):
    n=len(par);w=np.zeros(n);kids=np.bincount(par[par>=0],minlength=n)
    for i in range(n-1,-1,-1):
        if kids[i]==0: w[i]=1
        if par[i]>=0: w[par[i]]+=w[i]
    return tip*w**(1/power)*np.where(w>3,scale,1),w,kids
def chains(P,par,R,w):
    n=len(par);main=np.full(n,-1);o=np.argsort(w,kind='stable')
    for i in o:
        if par[i]>=0: main[par[i]]=i
    out=[]
    for i in range(n):
        if par[i]>=0 and main[par[i]]==i: continue
        c=[i] if par[i]<0 else [par[i],i]
        while main[c[-1]]>=0: c.append(main[c[-1]])
        p,r=P[c],R[c].copy()
        if par[i]>=0: r[0]=r[1]
        keep=[0]
        for j in range(1,len(p)-1):
            a,b=p[j]-p[keep[-1]],p[j+1]-p[j]
            if 1-(a@b)/(np.linalg.norm(a)*np.linalg.norm(b)+1e-9)>.035 or j-keep[-1]>=4: keep.append(j)
        keep.append(len(p)-1);out.append((p[keep],r[keep],np.linalg.norm(np.diff(p,axis=0),axis=1).sum()*r.mean()))
    out.sort(key=lambda v:-v[2]);return out
def shoots(P,V,par,w,centre,leaf,per,twig,spread,seed,upward=.25,droop=0):
    """Leaves in a spiral along every young twig"""
    r=np.random.default_rng(seed);young=np.flatnonzero((w<=twig)&(par>=0));out=[];turn=2.39996
    phase=np.zeros(len(P))
    for i in young: phase[i]=phase[par[i]]+turn*per if w[par[i]]<=twig else r.uniform(0,6.28)
    a=P[par[young]];b=P[young];ax=unit(b-a);s=unit(np.cross(ax,np.where(np.abs(ax[:,1:2])<.9,UP,np.array([1.,0,0]))));t=np.cross(ax,s)
    for k in range(per):
        f=phase[young]+turn*k+r.normal(0,.35,len(young));u=(k+r.uniform(0,1,len(young)))/per;rad=s*np.cos(f)[:,None]+t*np.sin(f)[:,None]
        end=(w[young]==1)*.35;d=unit(ax*(spread+end)[:,None]+rad+UP*upward+r.normal(0,.16,(len(young),3))-UP*droop);z=unit(ax*.9+UP*.55+unit(b-centre)*.25-rad*.15+r.normal(0,.22,(len(young),3)));x=unit(np.cross(d,z));z=np.cross(x,d)
        out.append((a+(b-a)*u[:,None]+rad*.003,x,d,z,leaf*np.clip(r.normal(1,.17,len(young)),.55,1.4)*np.where(w[young]==1,.92,1.)))
    return [np.concatenate(v) for v in zip(*out)]
def finish(name,P,V,par,leaf,per,twig,keep,tubes,centre,tip=.0016,power=2.45,scale=1.25,spread=.55,aspect=.45,seed=3,upward=.25,droop=0,k=.55,cell=.15):
    R,w,kids=thickness(par,tip,power,scale);p,x,y,z,l=shoots(P,V,par,w,centre,leaf,per,twig,spread,seed,upward,droop);r=np.random.default_rng(seed)
    if len(p)>keep: i=r.permutation(len(p))[:keep];p,x,y,z,l=p[i],x[i],y[i],z[i],l[i]*min(1.35,(len(p)/keep)**.4)
    f=z[:,1]<0;x[f]*=-1;z[f]*=-1
    ao=occlusion(p+y*l[:,None]*.5,l*l*aspect*.7,cell=cell,k=k);T=chains(P,par,R,w)
    ends=np.flatnonzero(kids==0)
    out=dict(p=p,x=x,y=y,z=z,l=l,ao=ao,tubes=[(a,b) for a,b,_ in T[:tubes]],tips=P[ends],tipdir=V[ends])
    print(name,'nodes',len(P),'leaves',len(p),'ao',np.percentile(ao,[5,50,95]).round(2),'height',p[:,1].max().round(2),'radius',np.percentile(np.hypot(p[:,0],p[:,2]),[50,98]).round(2),'stem mm',(R[:1]*1000).round(),'tubes',len(out['tubes']),'of',len(T),'rings',sum(len(b) for _,b in out['tubes']),'tips',len(ends),flush=True)
    return out
def inside(n,f,box,seed):
    r=np.random.default_rng(seed);out=[]
    while sum(map(len,out))<n:
        q=r.uniform(box[0],box[1],(n*3,3));out.append(q[r.uniform(0,1,len(q))<f(q)])
    return np.concatenate(out)[:n]
def ellipsoid(c,r,lump,seed,hollow=.55,floor=None):
    """Attraction points fill a lumpy ellipsoid, mostly toward its surface"""
    c,r=np.array(c),np.array(r)
    def f(q):
        d=np.linalg.norm((q-c)/r,axis=1)/(1+lump*noise(q,2.1,seed));v=np.where(d<1,np.clip((d-hollow+.35)/(1-hollow+.35),.06,1),0)
        return v if floor is None else v*(q[:,1]>floor)
    return f,(c-r*1.35,c+r*1.35)
def ring(n,rad,out,climb,seed,lean=.35):
    r=np.random.default_rng(seed);return [((rad*np.cos(a),0,rad*np.sin(a)),(lean*np.cos(a)*r.uniform(.6,1.3),1,lean*np.sin(a)*r.uniform(.6,1.3)),climb*r.uniform(.85,1.15)) for a in (np.arange(n)+r.uniform(0,.5,n))*2*np.pi/n]
def citrus():
    f,b=ellipsoid((0,1.86,0),(1.22,1.10,1.22),.16,5,.6);A=inside(11000,f,b,1);P,V,par=colonise(A,[((0,0,0),(.05,1,.03),.72)],D=.06,reach=.5,kill=.082,seed=2)
    return finish('citrus',P,V,par,.088,3,6,15000,300,np.array([0,1.8,0]),tip=.0019,scale=1.35,aspect=.42)
def myrtle():
    def f(q):
        h=(q[:,1]-1.05)/2.75;R=(.42+.80*np.sin(np.clip(h,0,1)*np.pi*.72+.25))*(1+.20*noise(q,2.0,9));d=np.hypot(q[:,0],q[:,2])/np.maximum(R,.05)
        return np.where((h>0)&(h<1)&(d<1),np.clip(d*1.1,.12,1),0)
    A=inside(11000,f,(np.array([-1.5,1,-1.5]),np.array([1.5,3.85,1.5])),3);P,V,par=colonise(A,ring(5,.07,.3,1.0,4,.30),D=.06,reach=.5,kill=.085,seed=5,lift=.22)
    return finish('myrtle',P,V,par,.058,4,6,18000,300,np.array([0,2.2,0]),tip=.0017,scale=1.5,aspect=.42)
def column():
    def f(q):
        h=q[:,1]/3.3;R=.60*np.clip(np.minimum((h+.10)*4.2,1),0,1)*np.clip((1.02-h)*2.1,0,1)**.62*(1+.16*noise(q,2.8,21));d=np.hypot(q[:,0],q[:,2])/np.maximum(R,.03)
        return np.where((h>.02)&(d<1),np.clip((d-.35)*1.6,.05,1),0)
    A=inside(13000,f,(np.array([-.8,0,-.8]),np.array([.8,3.4,.8])),6);P,V,par=colonise(A,ring(4,.06,.2,.30,7,.12),D=.05,reach=.36,kill=.068,seed=8,lift=.35)
    return finish('column',P,V,par,.084,7,6,22000,110,np.array([0,1.6,0]),tip=.0016,scale=1.3,spread=.85,aspect=.32,upward=.45)
def shrub():
    f,b=ellipsoid((0,.40,0),(.58,.47,.58),.15,31,.6,floor=.03);A=inside(6000,f,b,11);P,V,par=colonise(A,ring(6,.04,.3,.10,12,.8),D=.036,reach=.26,kill=.046,seed=13,lift=.18)
    return finish('shrub',P,V,par,.042,4,5,9000,110,np.array([0,.30,0]),tip=.0012,scale=1.2,spread=.7,aspect=.42,upward=.35,cell=.08)
def flowers(c,n,per,size,seed,out=None,spread=.05,low=0.,high=9.,near=.45):
    """Clusters at the outermost young tips, each flower facing away from the plant"""
    r=np.random.default_rng(seed);T,D=c['tips'],c['tipdir'];ao=cKDTree(c['p']).query(T,k=6)[1];w=c['ao'][ao].mean(1);ok=(w>=np.quantile(w,near))&(T[:,1]>low)&(T[:,1]<high);i=np.flatnonzero(ok);i=r.permutation(i)[:n];p,x,y,z,l,s=[],[],[],[],[],[]
    for j in i:
        d=unit(D[j]+(out if out is not None else UP*.5)*.9);q=T[j]+D[j]*.02
        for k in range(per):
            v=unit(d+r.normal(0,.55,3));e=q+v*spread*r.uniform(.4,1);f=unit(np.cross(v,r.normal(0,1,3)));L=size*r.uniform(.8,1.15)
            p.append(e-f*L/2);y.append(f);z.append(v);x.append(np.cross(f,v));l.append(L);s.append(min(1,w[j]*1.25+.1))
    return dict(p=np.array(p),x=np.array(x),y=np.array(y),z=np.array(z),l=np.array(l),ao=np.array(s))
def heads(c,n,size,seed,near=.5):
    """One upright flower head on each chosen tip"""
    r=np.random.default_rng(seed);T,D=c['tips'],c['tipdir'];w=c['ao'][cKDTree(c['p']).query(T,k=6)[1]].mean(1);i=np.flatnonzero((w>=np.quantile(w,near))&(D[:,1]>.05));i=r.permutation(i)[:n];o=[]
    for j in i:
        y=unit(D[j]+UP*.8);z=unit(np.cross(y,r.normal(0,1,3)));L=size*r.uniform(.75,1.2)
        for q in (z,np.cross(y,z)): o.append((T[j]-y*.02,np.cross(y,q),y,q,L,min(1,w[j]*1.2+.15)))
    return {k:np.array([v[m] for v in o]) for m,k in enumerate(('p','x','y','z','l','ao'))}
OUT=np.array([0,.15,1.])
def wall(name,W,H,depth,seed,leaf,per,keep,tubes,stems,n=9000,spill=0.,sparse=.35,kill=.055):
    """A climber against the plane z=0. It thins out in lobes, so its edge is never straight."""
    def f(q):
        x,y,z=q.T;h=y/H;t=depth*(.35+.65*np.clip(h,0,1)**1.5)*(1+.45*noise(q*[1,1,0],2.4,seed));edge=(1-np.abs(x)/(W/2*(.62+.38*np.clip(h*1.4,0,1))*(1+.22*noise(q*[1,1,0],2.2,seed+1))))*3.2;top=(1.04+.10*noise(q*[1,0,0],3.,seed+2)-h)*6
        v=np.clip(np.minimum(edge,top),0,1)*(noise(q*[1,1,0],3.1,seed+3)>-sparse*1.9)
        back=(z>.012)|((y>H*.93)&(spill>0)&(z>-spill))
        return v*(z<t)*back*np.where(z>t*.55,1,.35)
    A=inside(n,f,(np.array([-W*.62,0.02,-spill]),np.array([W*.62,H*1.15,depth*1.5])),seed);r=np.random.default_rng(seed)
    roots=[((x,0,.04),(r.normal(0,.3),1,.02),.15) for x in np.linspace(-W*.22,W*.22,stems)];P,V,par=colonise(A,roots,D=.05,reach=.40,kill=kill,seed=seed,lift=.05)
    P[:,2]=np.where(P[:,1]<H*.93,np.maximum(P[:,2],.014),P[:,2])
    return finish(name,P,V,par,leaf,per,6,keep,tubes,np.array([0,H*.5,-.9]),tip=.0013,scale=1.4,spread=.45,aspect=.62,seed=seed,upward=-.05,droop=.12,cell=.09)
def climber(): return wall('climber',2.9,1.72,.14,41,.052,4,9000,130,5,n=16000,kill=.036,sparse=.42)
def bougain():
    c=wall('bougain',2.9,2.02,.46,54,.046,3,7500,130,3,n=16000,spill=.22,kill=.050,sparse=.62);c['bloom']=flowers(c,560,12,.036,52,out=OUT,spread=.065,low=.30,near=.12);print('  bracts',len(c['bloom']['p']));return c
def plumbago():
    c=shrub();c['bloom']=flowers(c,120,11,.026,61,spread=.045,low=.18,near=.35);print('  flowers',len(c['bloom']['p']));return c
def bloomer():
    c=myrtle();c['bloom']=heads(c,230,.19,71,near=.55);print('  heads',len(c['bloom']['p'])//2);return c
def bole(limbs,seed,tile=.62):
    """Trunk and main limbs with ridged bark, buttressed where they leave the ground"""
    r=np.random.default_rng(seed);P=[];U=[];F=[];n=0
    for c,rad in limbs:
        k=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))];m=max(4,int(np.ceil(k[-1]/.13)));t=np.linspace(0,k[-1],m+1);C=np.stack([np.interp(t,k,c[:,i]) for i in range(3)],1);R=np.interp(t,k,rad)
        for _ in range(3): C[1:-1]=(C[:-2]+2*C[1:-1]+C[2:])/4
        A=unit(np.gradient(C,axis=0));q=16 if rad[0]>.09 else 9 if rad[0]>.05 else 6;turns=2 if rad[0]>.09 else 1;s=unit(np.cross(A[0],[.31,.2,.93]));f=np.arange(q+1)/q*2*np.pi;ph=r.uniform(0,6.28,3)
        for i in range(m+1):
            s=unit(s-A[i]*(s@A[i]));o=np.cross(A[i],s);y=C[i,1];ridge=1+.055*np.sin(5*f+ph[0]+1.3*t[i])+.035*np.sin(9*f+ph[1]-2.1*t[i])
            foot=np.exp(-max(0,y-.10)/.17)*(rad[0]>.09);w=R[i]*(ridge+foot*(.42+.30*np.maximum(0,np.sin(3*f+ph[2]))))
            P.append(C[i]+(s*np.cos(f)[:,None]+o*np.sin(f)[:,None])*w[:,None]);U.append(np.stack([f/(2*np.pi)*turns,np.full(q+1,t[i]/tile)],1))
            if i:
                a=n+(i-1)*(q+1)+np.arange(q);b=a+q+1;F+=[np.stack([a,b,a+1],1),np.stack([a+1,b,b+1],1)]
        n+=(m+1)*(q+1)
    P,U,F=map(np.concatenate,(P,U,F));g=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);N=np.zeros_like(P);np.add.at(N,F.reshape(-1),np.repeat(g,3,0))
    # both edges of the bark's seam share a normal
    _,j=np.unique(np.round(P*5000).astype(np.int64),axis=0,return_inverse=True);j=j.reshape(-1);M=np.zeros((j.max()+1,3));np.add.at(M,j,N);return P,unit(M[j]),U,F
def withies(T,D,W,n,seed,hem,ds=.05):
    """Threads that leave a twig, arch over and hang down to a wavy hem"""
    r=np.random.default_rng(seed);i=r.choice(len(T),n,p=W/W.sum());p=T[i]+r.normal(0,.05,(n,3));out=unit(p*[1,0,1]+r.normal(0,.35,(n,3))*[1,0,1]);v=unit(D[i]*.45+out*.60+UP*r.uniform(.0,.55,(n,1))+r.normal(0,.12,(n,3)))
    low=np.minimum(hem(p+out*.35),p[:,1]-.35);low=low+(p[:,1]-low)*r.uniform(0,1,n)**2.4*.62;L=np.full(n,np.inf);X=[p.copy()];drift=unit(r.normal(0,1,(n,3))*[1,0,1])*r.uniform(0,.045,(n,1));k=r.uniform(4.2,7.5,(n,1))
    for j in range(110):
        v=unit(v-UP*ds*k+drift*ds*6);p=p+v*ds;X.append(p.copy());L=np.where((p[:,1]<low)&~np.isfinite(L),(j+1)*ds,L)
        if np.isfinite(L).all(): break
    return np.stack(X,1),np.minimum(L,(len(X)-1)*ds),r
def willow():
    f,b=ellipsoid((0,2.95,0),(2.25,2.30,2.25),.20,33,.80,floor=2.35);A=inside(2600,f,b,81);P,V,par=colonise(A,[((0,0,0),(.10,1,.05),1.45)],D=.10,reach=1.5,kill=.34,seed=84,lift=.20,wander=.17)
    R,w,kids=thickness(par,.0085,2.05,1.25);R*=.172/R[np.argmin(np.abs(P[:,1]-1.0)+np.hypot(P[:,0],P[:,2]))];R=np.clip(R,.006,.21);C=chains(P,par,R,w);thick=[(a,b) for a,b,_ in C if b.mean()>.021];thin=[(a,b) for a,b,_ in C if b.mean()<=.021]
    young=np.flatnonzero((w<=14)&(P[:,1]>2.5));T=P[young];near=np.array([len(q) for q in cKDTree(T).query_ball_point(T,.42)]);rim=np.clip(np.hypot(T[:,0],T[:,2])/2.1,.25,1)+.5*np.clip((T[:,1]-3.6)/1.4,0,1)
    hem=lambda q:1.22+.46*noise(q*[1,0,1],1.5,87)+.85*np.clip(1-np.hypot(q[:,0],q[:,2])/1.7,0,1)
    X,L,r=withies(T,V[young],rim/near,980,88,hem);s=.118;o=[]
    for j in range(len(X)):
        d=np.arange(r.uniform(.0,s),L[j],s);d=d+r.uniform(-.02,.02,len(d));d=np.clip(d,0,L[j]);k=np.minimum((d/.05).astype(int),len(X[j])-2);t=(d/.05-k)[:,None];p=X[j,k]*(1-t)+X[j,k+1]*t;y=unit(X[j,np.minimum(k+3,len(X[j])-1)]-X[j,k]+1e-6)
        y=unit(y+r.normal(0,.13,y.shape));x=unit(np.cross(y,r.normal(0,1,y.shape)));l=.262*np.clip(r.normal(1,.13,len(d)),.7,1.25)*np.where(L[j]-d<.22,.78,1);o.append((p,x,y,np.cross(x,y),l))
    p,x,y,z,l=[np.concatenate(v) for v in zip(*o)];f=(z*unit(p*[1,0,1])).sum(1)<0;x[f]*=-1;z[f]*=-1
    ao=occlusion(p+y*l[:,None]*.5,l*l*.115,cell=.17,k=.55);out=dict(p=p,x=x,y=y,z=z,l=l,ao=ao,trunk=bole(thick,89),tubes=thin)
    print('willow','nodes',len(P),'withies',len(X),'length',np.percentile(L,[5,50,95]).round(2),'sprigs',len(p),'ao',np.percentile(ao,[5,50,95]).round(2),'height',p[:,1].max().round(2),'radius',np.percentile(np.hypot(p[:,0],p[:,2]),[50,98]).round(2),'hem',np.percentile(p[:,1]-l,[1,10]).round(2),'limbs',len(thick),'trunk',len(out['trunk'][0]),'verts',len(out['trunk'][3]),'tris','twigs',len(thin),flush=True)
    return out
MAKE=dict(citrus=citrus,myrtle=bloomer,column=column,shrub=plumbago,climber=climber,bougain=bougain,willow=willow)
if __name__=='__main__':
    for n in sys.argv[1:] or MAKE: pickle.dump(MAKE[n](),open(f'work/{n}.crown','wb'))
