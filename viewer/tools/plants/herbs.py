"""Low plants as small meshes over the shared atlas. Pictures are named; packplants.py turns them into coordinates."""
import numpy as np,json,subprocess,pickle,sys
from gl import Model
from orient import occlusion
from paths import SIMPLIFY
UP=np.array([0,1.,0])
def unit(v): return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-9)
class Herb:
    def __init__(s): s.V=[];s.N=[];s.U=[];s.K=[];s.I=[];s.H=[];s.n=0
    def add(s,P,N,U,pic,I,hue=0.):
        P=np.asarray(P,float);s.V.append(P);s.N.append(np.asarray(N,float));s.U.append(np.asarray(U,float));s.K+=[pic]*len(P);s.H+=[hue]*len(P);s.I.append(np.asarray(I)+s.n);s.n+=len(P)
    def leaf(s,p,d,z,l,w,pic,fold=.3,curl=.12,hue=0.):
        """Two halves along a midrib, like the leaves of the trees"""
        d=unit(np.asarray(d,float));z=unit(z-d*(z@d));x=np.cross(d,z);P=[];N=[];U=[]
        for a,t in ((-1,0),(0,0),(1,0),(-1,1),(0,1),(1,1)):
            P.append(p+d*t*l+x*a*w/2+z*(abs(a)*w/2*fold-t*t*l*curl));N.append(unit(z-x*a*fold*1.3+d*(t-.35)*.3));U.append(((a+1)/2,1-t))
        s.add(P,N,U,pic,[[0,1,4],[0,4,3],[1,2,5],[1,5,4]],hue)
    def flat(s,c,z,size,turn,pic,hue=0.):
        z=unit(z);x=unit(np.cross(UP if abs(z[1])<.9 else np.array([1.,0,0]),z));y=np.cross(z,x);x,y=x*np.cos(turn)+y*np.sin(turn),y*np.cos(turn)-x*np.sin(turn)
        s.add([c+(x*a+y*b)*size/2 for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))],[z]*4,[(0,1),(1,1),(1,0),(0,0)],pic,[[0,1,2],[0,2,3]],hue)
    def ribbon(s,path,width,pic,fold=.25,hue=0.):
        path=np.asarray(path,float);n=len(path);T=unit(np.gradient(path,axis=0));t=np.linspace(0,1,n);side=unit(np.cross(T,UP)+1e-6);side=np.where(np.abs(T[:,1:2])>.98,side[-1],side);Z=unit(np.cross(side,T));P=[];N=[];U=[];w=np.broadcast_to(width,(n,))
        C=(-1,0,1) if fold else (-1,1)
        for i in range(n):
            for a in C: P.append(path[i]+side[i]*a*w[i]/2+Z[i]*abs(a)*w[i]/2*fold);N.append(unit(Z[i]-side[i]*a*fold*1.3));U.append(((a+1)/2,1-t[i]))
        k=len(C);I=[]
        for i in range(n-1):
            for j in range(k-1): a=i*k+j;I+=[[a,a+1,a+k+1],[a,a+k+1,a+k]]
        s.add(P,N,U,pic,I,hue)
    def stalk(s,path,r,pic='stalk',sides=3):
        path=np.asarray(path,float);n=len(path);T=unit(np.gradient(path,axis=0));A=unit(np.cross(T,np.array([.31,.2,.93])));B=np.cross(T,A);P=[];N=[];U=[];I=[];r=np.broadcast_to(r,(n,))
        for i in range(n):
            for j in range(sides+1): a=j/sides*6.2832;q=A[i]*np.cos(a)+B[i]*np.sin(a);P.append(path[i]+q*r[i]);N.append(q);U.append((.2+.6*j/sides,1-i/(n-1)))
        for i in range(n-1):
            for j in range(sides): a=i*(sides+1)+j;I+=[[a,a+sides+1,a+1],[a+1,a+sides+1,a+sides+2]]
        s.add(P,N,U,pic,I)
    def done(s,cell=.06,k=.42,floor=.30):
        P,N,U,I=map(np.concatenate,(s.V,s.N,s.U,s.I));c=P[I].mean(1);area=np.linalg.norm(np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]),axis=1)/2
        ao=occlusion(c,area,cell=cell,k=k);v=np.zeros(len(P));n=np.zeros(len(P));np.add.at(v,I.reshape(-1),np.repeat(ao,3));np.add.at(n,I.reshape(-1),1);v/=np.maximum(n,1)
        v=np.clip(v/np.percentile(v,92),0,1)*np.clip(.55+P[:,1]/max(.12,P[:,1].max()*.5)*.45,0,1)
        return dict(P=P,N=N,U=U,K=s.K,I=I,ao=floor+(1-floor)*v,hue=np.array(s.H))
def arch(base,az,length,rise,droop,n=6,start=0.):
    """A blade that leaves the ground at an angle and bends over under its own weight"""
    e=rise;p=np.array(base,float);out=[p.copy()];h=np.array([np.cos(az),0,np.sin(az)])
    for i in range(n): p=p+(h*np.cos(e)+UP*np.sin(e))*length/n;out.append(p.copy());e-=droop/n*(1+i*.35)
    return np.array(out)
def agapanthus(seed=1):
    r=np.random.default_rng(seed);h=Herb()
    for i in range(30):
        a=i*2.4+r.normal(0,.2);l=r.uniform(.42,.66);w=r.uniform(.022,.032);h.ribbon(arch((np.cos(a)*.03,0,np.sin(a)*.03),a,l,r.uniform(.95,1.42),r.uniform(1.5,2.5),6),w*np.array([.75,.95,1,1,.9,.7,.35]),'strap',.28,r.uniform(-1,1))
    for i in range(5):
        a=i*1.3+r.uniform(0,1);H=r.uniform(.70,.92);path=arch((np.cos(a)*.03,0,np.sin(a)*.03),a,H,r.uniform(1.42,1.55),r.uniform(-.05,.12),3);h.stalk(path,[.0048,.0044,.004,.0036],sides=4);c=path[-1]
        for j in range(46):
            y=1-(j+.5)/46*1.75;f=j*2.39996;q=np.sqrt(max(0,1-y*y));d=np.array([q*np.cos(f),y,q*np.sin(f)]);h.flat(c+d*r.uniform(.050,.078),unit(d+r.normal(0,.22,3)),r.uniform(.036,.050),r.uniform(0,6.28),'agapanthus',r.uniform(-1,1))
    return h.done()
def lavender(seed=2):
    r=np.random.default_rng(seed);h=Herb()
    for i in range(125):
        a=i*2.39996;q=np.sqrt((i+.5)/125);e=1.45-q*1.05+r.normal(0,.12);d=np.array([np.cos(a)*np.cos(e),np.sin(e),np.sin(a)*np.cos(e)]);l=r.uniform(.15,.25);h.leaf(np.array([np.cos(a),0,np.sin(a)])*q*.10+UP*r.uniform(0,.07),d,unit(UP+r.normal(0,.35,3)),l,l*.30,'sprig',.15,.10,r.uniform(-1,1))
    for i in range(64):
        a=i*2.39996+1;q=np.sqrt((i+.5)/64);p=arch(np.array([np.cos(a),0,np.sin(a)])*q*.10+UP*.05,a,r.uniform(.30,.44),1.50-q*.62+r.normal(0,.06),r.uniform(-.1,.25),3);h.stalk(p,.0011)
        d=unit(p[-1]-p[-2]);l=r.uniform(.055,.082);z=unit(np.cross(d,r.normal(0,1,3)))
        for m in (0,1): h.leaf(p[-1]-d*.012,d,z if m==0 else np.cross(d,z),l,l*.27,'lavender',0,0,r.uniform(-1,1))
    return h.done(floor=.35)
def fountain(seed=3,plumes=17):
    r=np.random.default_rng(seed);h=Herb()
    for i in range(190):
        a=i*2.39996;q=np.sqrt((i+.5)/190);h.ribbon(arch(np.array([np.cos(a),0,np.sin(a)])*q*.07,a+r.normal(0,.3),r.uniform(.48,.88),1.50-q*.50+r.normal(0,.07),r.uniform(1.2,2.6),5),np.array([.0042,.0048,.0046,.004,.003,.0014]),'blade',0,r.uniform(-1,1))
    for i in range(plumes):
        a=i*2.39996+.7;p=arch(np.array([np.cos(a),0,np.sin(a)])*.03,a,r.uniform(.72,.98),r.uniform(1.15,1.45),r.uniform(.35,.8),4);h.stalk(p,.0012);d=unit(p[-1]-p[-2]);l=r.uniform(.12,.17);z=unit(np.cross(d,r.normal(0,1,3)))
        for m in (0,1): h.leaf(p[-1]-d*.02,d,z if m==0 else np.cross(d,z),l,l*.27,'plume',0,.25,r.uniform(-1,1))
    return h.done()
def turf(seed=4):
    """Dark, low border grass (mondo grass)"""
    r=np.random.default_rng(seed);h=Herb()
    for i in range(80):
        a=i*2.39996;q=np.sqrt((i+.5)/80);h.ribbon(arch(np.array([np.cos(a),0,np.sin(a)])*q*.05,a+r.normal(0,.3),r.uniform(.16,.30),1.45-q*.5,r.uniform(1.4,2.7),4),np.array([.0048,.0055,.005,.004,.0016]),'strap',0,r.uniform(-1,1))
    return h.done()
def simplify(P,N,U,F,tris):
    with open('work/tmp.raw','wb') as f:
        for a,t in ((P,'<f4'),(N,'<f4'),(U,'<f4'),(F,'<u4')): f.write(np.ascontiguousarray(a).astype(t).tobytes())
    json.dump([dict(material='tmp',v=len(P),t=len(F))],open('work/tmp.raw.json','w'));print('  ',subprocess.run(['node',SIMPLIFY,'tmp',str(tris)],capture_output=True,text=True).stdout.strip())
    g=json.load(open('work/tmp.lod.json'))[0];b=np.fromfile('work/tmp.lod','<u4');v=g['v'];o=0;R=[]
    for n,t in ((v*3,'<f4'),(v*3,'<f4'),(v*2,'<f4'),(g['t']*3,'<u4')): R.append(b[o:o+n].view(t));o+=n
    return R[0].reshape(-1,3),R[1].reshape(-1,3),R[2].reshape(-1,2),R[3].reshape(-1,3)
def scanned(src,pieces,picture):
    """Several plants of one scan standing together: (node, triangles, turn in degrees, x, z, scale)"""
    h=Herb();M={p[0]:p for p in Model('ph/'+src).prims()}
    for node,tris,turn,x,z,k in pieces:
        _,_,P,N,U,F=M[node];lo=P[:,1].min();b=P[P[:,1]<lo+.03];P=P-[b[:,0].mean(),lo,b[:,2].mean()];p,n,u,f=simplify(P,N,U,F,tris);a=np.radians(turn);R=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]]);h.add((p@R.T)*k+[x,0,z],n@R.T,u,picture,f,np.sin(turn))
    return h.done(cell=.05,floor=.35)
MAKE=dict(agapanthus=agapanthus,lavender=lavender,fountain=fountain,mondo=turf,
 gazania=lambda:scanned('flower_gazania',[('flower_gazania_h_LOD0',1000,0,0,0,1.15),('flower_gazania_f_LOD0',800,140,.10,.07,1.1)],'gazania'),
 vinca=lambda:scanned('periwinkle_plant',[('periwinkle_plant_02_LOD0',2300,0,0,0,.95),('periwinkle_plant_03_LOD0',1500,110,.09,.03,1),('periwinkle_plant_04_LOD0',1100,230,-.07,.07,1.05)],'periwinkle'),
 fern=lambda:scanned('fern_02',[('fern_02_b',1500,0,0,0,.95),('fern_02_a',500,70,.05,-.04,.9)],'fern'),
 arum=lambda:scanned('anthurium_botany_01',[('anthurium_botany_01_a',1700,0,0,0,.95),('anthurium_botany_01_c',700,150,.12,.08,.9)],'anthurium'))
if __name__=='__main__':
    for n in sys.argv[1:] or MAKE:
        d=MAKE[n]();pickle.dump(d,open(f'work/{n}.herb','wb'));print(n,'verts',len(d['P']),'tris',len(d['I']),'size',np.ptp(d['P'],axis=0).round(2),'ao',np.percentile(d['ao'],[5,50,95]).round(2),flush=True)
