"""A wall under ivy as a seamless picture: some four thousand photographed leaves, laid over each other like shingles -> assets/ivy-wall*.webp"""
import paths
import glob,math,os
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
from paths import OUT
SIZE=1.6;N=2048;PX=N/SIZE   # metres, working pixels, pixels per metre
def tone(c,h,keep):
    """Bring a leaf to a target green and keep some of its own colour variation"""
    c=c.copy();m=c[...,3]>.6;a=c[...,:3]**2.2;mean=a[m].mean(0);t=(np.array([h>>16&255,h>>8&255,h&255])/255)**2.2;k=np.array([.3,.59,.11]);c[...,:3]=np.clip(t*((a@k)/(mean@k))[...,None]*(1-keep)+a*(t/mean)*keep,0,1)**(1/2.2);return c
def sprites():
    """Colour, opacity and relief of each ivy leaf, tip up"""
    d=[p for p in glob.glob('leaves/LeafSet029/*') if '_2K-JPG_' in p];pick=lambda k:Image.open(next(p for p in d if k in p));c=np.asarray(pick('Color').convert('RGB')).astype(np.float32)/255;size=(c.shape[1],c.shape[0])
    a=np.asarray(pick('Opacity').convert('L').resize(size,Image.LANCZOS)).astype(np.float32)/255;n=np.asarray(pick('NormalGL').convert('RGB').resize(size,Image.LANCZOS)).astype(np.float32)/255*2-1
    im=np.dstack([c,a,n]);l,_=nd.label(a>.35);out=[]
    for i,(y,x) in enumerate(nd.find_objects(l),1):
        if (l[y,x]==i).sum()<.002*l.size: continue
        y=slice(max(0,y.start-6),y.stop+6);x=slice(max(0,x.start-6),x.stop+6);p=im[y,x].copy();p[...,3]*=nd.binary_dilation(l[y,x]==i,iterations=3);p=np.rot90(p).copy()
        # a quarter turn of the picture turns the relief with it
        u,v=p[...,4].copy(),p[...,5].copy();p[...,4],p[...,5]=-v,u;out.append((y.start//(len(im)//4),x.start,small(p,150)))
    out=[p for *_,p in sorted(out,key=lambda o:o[:2])];return [out[i] for i in (0,1,4,5)]
def small(p,h):
    """No leaf on the wall is larger than this, and small pictures turn faster"""
    w=max(4,round(p.shape[1]*h/p.shape[0]));return np.dstack([np.asarray(Image.fromarray(p[...,i]).resize((w,h),Image.LANCZOS)) for i in range(p.shape[2])])
def turned(p,size,deg):
    """Leaf of a size in pixels, turned about its petiole. Colour is carried premultiplied, so edges stay clean."""
    k=size/p.shape[0];h,w=max(4,round(p.shape[0]*k)),max(4,round(p.shape[1]*k));q=p.copy();q[...,:3]*=p[...,3:4];q[...,4:]*=p[...,3:4];d=int(2*math.hypot(w/2,h))+4;out=np.zeros((d,d,7),np.float32)
    for i in range(7):
        s=Image.new('F',(d,d));s.paste(Image.fromarray(q[...,i]).resize((w,h),Image.LANCZOS),(d//2-w//2,d//2-h));out[...,i]=np.asarray(s.rotate(deg,Image.BICUBIC))
    a=np.clip(out[...,3:4],0,1);m=np.maximum(a,1e-3);c=np.clip(out[...,:3]/m,0,1);n=out[...,4:]/m;t=math.radians(deg);x,y=n[...,0].copy(),n[...,1].copy();n[...,0]=x*math.cos(t)-y*math.sin(t);n[...,1]=x*math.sin(t)+y*math.cos(t);return c,a,n
def wall(seed=7,count=4300):
    r=np.random.default_rng(seed);leaf=sprites();greens=[(0x2c4f22,0x35602a,0x3f6b2e,0x2f5826),(0x4d7a34,0x5b8a3d,0x46722f,0x6b9544)];tones=[[np.dstack([tone(p[...,:4],h,.75),p[...,4:]]) for p,h in zip(leaf,g)] for g in greens]
    C=np.empty((N,N,3),np.float32);C[:]=(np.array([26,30,17])/255)**2.2;B=np.zeros((N,N,3),np.float32);B[...,2]=1
    # woody stems climb behind the leaves
    S=Image.new('L',(N*3,N*3));d=ImageDraw.Draw(S)
    for _ in range(34):
        x,y=r.uniform(N,2*N,2);v=r.normal(0,.5);path=[(x,y)]
        for _ in range(60): v=np.clip(v+r.normal(0,.22),-1.2,1.2);x+=math.sin(v)*22;y-=math.cos(v)*22;path.append((x,y))
        for ox in (-N,0,N):
            for oy in (-N,0,N): d.line([(a+ox,b+oy) for a,b in path],fill=255,width=int(r.uniform(5,11)))
    s=np.asarray(S).astype(np.float32)[N:2*N,N:2*N,None]/255;C=C*(1-s)+(np.array([84,70,50])/255)**2.2*s
    # an even spread: every leaf goes where the ones before it left the most room
    P=r.uniform(0,N,(count,2));order=np.linspace(0,1,count)
    for i,(x,y) in enumerate(P):
        z=order[i];young=r.uniform()<.05+.17*z**2;p=tones[int(young)][r.integers(4)];size=PX*(r.uniform(.036,.056) if young else r.uniform(.050,.088));c,a,n=turned(p,size,180+r.normal(0,42));h=len(c)
        depth=.30+.70*z**.75;light=depth*r.uniform(.84,1.14);ys=(int(y)-h//2+np.arange(h))%N;xs=(int(x)-h//2+np.arange(h))%N;at=np.ix_(ys,xs)
        # the leaf shades the ones below it
        shade=nd.gaussian_filter(np.roll(a[...,0],(int(size*.10),int(size*.04)),(0,1)),size*.07)[...,None];C[at]*=1-.46*shade
        tilt=np.array([r.normal(0,.26),.20+r.normal(0,.22),1.]);m=n*[1.15,1.15,1]+tilt-[0,0,1];m/=np.linalg.norm(m,axis=2,keepdims=True)+1e-6
        C[at]=C[at]*(1-a)+c**2.2*light*a;B[at]=B[at]*(1-a)+m*a
    return C,B/np.linalg.norm(B,axis=2,keepdims=True)
def half(a): return (a[::2,::2]+a[1::2,::2]+a[::2,1::2]+a[1::2,1::2])/4
def put(a,name,q): Image.fromarray((np.clip(a,0,1)*255).round().astype(np.uint8)).save(f'{OUT}/{name}',quality=q,method=6);print(name,a.shape[1],os.path.getsize(f'{OUT}/{name}')//1024,'KB')
if __name__=='__main__':
    C,B=wall();C=half(C);B=half(B);B/=np.linalg.norm(B,axis=2,keepdims=True)
    print('mean',(C.mean((0,1))**(1/2.2)*255).round());put(C**(1/2.2),'ivy-wall.webp',70);put(B*.5+.5,'ivy-wall-normal.webp',72)