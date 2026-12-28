"""Flowers and grasses composed from the photographed pieces. Everything stands upright on its stem."""
import numpy as np,math
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
from leaves import G,load,parts,crop,bleed,tone,put,lin,slim,clean,s13,flip
rng=np.random.default_rng(8)
def pil(c): return Image.fromarray((np.clip(bleed(c),0,1)*255).astype(np.uint8),'RGBA')
def arr(i): return np.asarray(i).astype(np.float32)/255
def fit(c,h):
    i=pil(c);return i.resize((max(2,round(i.width*h/i.height)),h),Image.LANCZOS)
def stamp(S,i,x,y,a,pivot=(.5,1)):
    """Paste picture i with its pivot at x,y, turned a degrees clockwise from upright"""
    w,h=i.size;d=int(2*math.hypot(w,h))+4;C=Image.new('RGBA',(d,d));C.paste(i,(d//2-int(w*pivot[0]),d//2-int(h*pivot[1])));C=C.rotate(-a,Image.BICUBIC);S.alpha_composite(C,(int(x-d/2),int(y-d/2))) if 0<=int(x-d/2) and 0<=int(y-d/2) and int(x-d/2)+d<=S.width and int(y-d/2)+d<=S.height else None
def scanned(n,al):
    c=load(f'hi/{n}_diffuse.jpg',f'hi/{n}_{al}.png');return c
def cut(c,x0,y0,x1,y1,k=2048/500):
    """Region of the 500-pixel contact sheet"""
    a=c[int(y0*k):int(y1*k),int(x0*k):int(x1*k)].copy();l,n=nd.label(a[...,3]>.5);a[...,3]*=nd.binary_dilation(l==1+np.argmax(np.bincount(l.reshape(-1))[1:]),iterations=2);a[...,3]=np.clip((nd.gaussian_filter(a[...,3],1.2)-.45)*2.4,0,1);return crop(a)
def up(c,deg): return crop(arr(pil(c).rotate(deg,Image.BICUBIC,expand=True)))
pw=scanned('periwinkle_plant','opacity');gz=scanned('flower_gazania','alpha')
pink=cut(pw,138,118,264,248);rose=cut(pw,390,292,482,390)
petal=up(cut(gz,100,92,170,154),-40)       # one long petal
def recolour(c,to,gain=1.,white=0.):
    """Move a flower to another hue, keeping its shading and its pale eye"""
    c=c.copy();a=c[...,:3]**2.2;l=a@np.array([.35,.5,.15]);m=c[...,3]>.6;l=l/np.percentile(l[m],80);t=lin(to);sat=(a.max(2)-a.min(2))/(a.max(2)+1e-5);eye=np.clip(1.6-sat*2.6,0,1)[...,None]
    b=t*l[...,None]*gain;b=b*(1-eye*.8)+a*eye*.8;c[...,:3]=np.clip(b*(1-white)+white*l[...,None]*.9,0,1)**(1/2.2);return c
put('plumbago',[recolour(pink,0x9db6ee,1.05),recolour(rose,0x86a2e4),recolour(flip(pink),0xb6c9f4,1.05)],104)
# Crape myrtle: a head of crinkled petals
def crinkle(seed,h1,h2):
    r=np.random.default_rng(seed);S=Image.new('RGBA',(900,1100));p=[fit(recolour(pink,h1),110),fit(recolour(rose,h2),118),fit(recolour(flip(pink),h1),92)]
    d=ImageDraw.Draw(S);d.line([450,1000,450,200],fill=(110,120,70,255),width=9);b=pil(tone(G['birch'][2][0],0x5d7a34,.6)).resize((80,175));stamp(S,b,450,985,38);stamp(S,b,450,975,-42)
    for i in range(80):
        # a cone of blossom: wide at the base, narrow at the top
        v=r.uniform(0,1)**1.25;w=235*(1-v)**.75+40;u=r.normal(0,.46);stamp(S,p[i%3],450+np.clip(u,-1,1)*w,800-v*560+r.uniform(-25,25),r.uniform(0,360),(.5,.5))
    return crop(arr(S))
put('crape',[crinkle(1,0xd9447f,0xc22f6d),crinkle(2,0xe0588f,0xcc3b78)],150)
# Agapanthus: six blue petals in a star
def star(seed,h):
    r=np.random.default_rng(seed);S=Image.new('RGBA',(620,620));q=fit(tone(petal,h,.25),230);p=q.resize((int(q.width*1.4),230))
    for k in range(6): stamp(S,p,310,310,k*60+r.uniform(-5,5))
    d=ImageDraw.Draw(S);
    for k in range(6): a=k*1.047+.5;d.line([310,310,310+58*math.cos(a),310+58*math.sin(a)],fill=(236,232,250,255),width=5);d.ellipse([304+58*math.cos(a),304+58*math.sin(a),318+58*math.cos(a),318+58*math.sin(a)],fill=(214,190,120,255))
    return crop(arr(S))
put('agapanthus',[star(1,0x5a62c4),star(2,0x6f78d6),star(3,0x4a50ad)],112)
# Lavender: whorls of small florets on a square stalk, and grey-green sprigs
def spike(seed):
    r=np.random.default_rng(seed);S=Image.new('RGBA',(260,900));d=ImageDraw.Draw(S);d.line([130,895,130,60],fill=(112,128,92,255),width=9)
    p=[fit(tone(petal,h,.2),62) for h in (0x6a4fae,0x7d62c2,0x55409a,0x8f78cf)]
    for w in range(11):
        y=760-w*58+(70 if w==0 else 0)*r.uniform(.6,1.2);k=1-.045*w;n=15
        for j in range(n):
            u=(j+.5)/n*2-1;stamp(S,p[r.integers(4)].resize((int(24*k)+6,int(58*k)+4)),130+u*34*k,y+abs(u)*10+r.uniform(-8,8),u*62+r.uniform(-14,14))
    stamp(S,p[1],130,95,0);return crop(arr(S))
put('lavender',[spike(3),spike(4)],220)
narrow=[slim(tone(clean(s13[i]),h,.35),.62) for i,h in ((2,0x7d8d6c),(3,0x8a9a78),(1,0x6f805f))]
def sprig(seed):
    r=np.random.default_rng(seed);S=Image.new('RGBA',(520,1100));d=ImageDraw.Draw(S);d.line([260,1090,260,170],fill=(118,128,96,255),width=11);p=[fit(n,300) for n in narrow]
    for i in range(14):
        y=1050-i*66;k=1-.03*i
        for s in (-1,1): stamp(S,p[r.integers(3)].resize((int(38*k),int(290*k))),260+s*3,y+r.uniform(-12,12),s*r.uniform(26,48)*(1-.03*i))
    stamp(S,p[0],260,250,r.uniform(-6,6));return crop(arr(S))
put('sprig',[sprig(5),sprig(6)],230)
# Olive twig: opposite pairs of narrow leaves, silver where they show their underside
def olivetwig(seed):
    r=np.random.default_rng(seed);S=Image.new('RGBA',(700,1200));d=ImageDraw.Draw(S);d.line([350,1190,352,640,348,150],fill=(126,122,92,255),width=9);p=[fit(c,330) for c,_ in G['olive']];q=[fit(tone(c,0x9aa38a,.3),330) for c,_ in G['olive'][:2]]
    for i in range(10):
        y=1080-i*96;k=1-.028*i
        for s in (-1,1):
            if r.uniform()<.08: continue
            a=(q if r.uniform()<.24 else p);a=a[r.integers(len(a))];stamp(S,a.resize((int(a.width*k*1.12),int(330*k*r.uniform(.82,1.08)))),350+s*4,y+r.uniform(-22,22),s*r.uniform(30,64)*(1-.035*i))
    for s in (-1,0,1): stamp(S,p[r.integers(3)].resize((52,230)),349,205,s*24+r.uniform(-8,8))
    return crop(arr(S))
put('olivetwig',[olivetwig(11),olivetwig(12),olivetwig(13)],300)
# Withy of a weeping willow: narrow leaves, one side and then the other, all swept toward the tip
def withy(seed,green):
    r=np.random.default_rng(seed);S=Image.new('RGBA',(1500,2700));p=[fit(slim(tone(clean(s13[i],9,.90),h,.42),.46),470) for i,h in zip((1,2,3),green)];q=[fit(slim(tone(clean(s13[i],9,.90),0x94a37a,.3),.46),470) for i in (1,2)]
    bend=r.uniform(-30,30);at=lambda y:750+bend*math.sin((2080-y)/1480*math.pi)+6*math.sin(y/90+seed)
    d=ImageDraw.Draw(S);d.line([(at(y),y) for y in range(2090,640,-20)],fill=(142,138,72,255),width=10)
    for i in range(27):
        y=2070-i*54+r.uniform(-14,14);s=1 if i%2 else -1;z=(1-.011*i)*r.uniform(.78,1.10);a=(q if r.uniform()<.15 else p);a=a[r.integers(len(a))]
        stamp(S,a.resize((max(8,int(a.width*z*r.uniform(.85,1.15))),int(470*z))),at(y)+s*3,y,s*r.uniform(7,33))
    for s in (-1,1): stamp(S,p[1].resize((int(p[1].width*.66),320)),at(660),668,s*r.uniform(3,12))
    return crop(arr(S))
put('willow',[withy(21,(0x5f7d33,0x6c8a3b,0x54702d)),withy(22,(0x6a873a,0x789543,0x5d7933)),withy(23,(0x526e2c,0x5f7b33,0x486227)),withy(24,(0x7b9340,0x8aa04c,0x6b8438))],340)

# Long blades: strap leaves of agapanthus and thin ornamental grass
def strap(h,mid,w=64,l=900,seed=1):
    r=np.random.default_rng(seed);x=np.linspace(-1,1,w);y=np.linspace(1,0,l)[:,None];c=lin(h)*(1+.10*nd.gaussian_filter1d(r.normal(0,1,w),1.2)[None,:,None]*1.6+.05*nd.gaussian_filter(r.normal(0,1,(l,w)),(40,.7))[...,None]*4)
    c=c*(1+.55*mid*np.exp(-(x/.12)**2))[None,:,None]*(1-.25*np.abs(x)**3)[None,:,None]*(.72+.45*y)[...,None]
    half=np.clip(np.minimum(1,(1.02-y)*7)**.6,0,1)*.93;a=np.clip((half-np.abs(x)[None])*w/2.2,0,1);return np.dstack([np.clip(c,0,1)**(1/2.2),a]).astype(np.float32)
put('strap',[strap(0x4f7a35,.5,seed=1),strap(0x5e8a3f,.4,seed=2)],420)
put('blade',[strap(0x7d9a4c,.25,40,seed=3),strap(0x94a861,.2,40,seed=4),strap(0xb7ab74,.2,40,seed=5)],300)
def plume(seed):
    r=np.random.default_rng(seed);S=Image.new('RGBA',(520,1500));d=ImageDraw.Draw(S);d.line([260,1495,260,120],fill=(170,150,110,255),width=8)
    for i in range(3200):
        u=r.uniform(0,1);y=1330-u*1190;l=(95+95*math.sin(math.pi*min(1,u*1.15+.05)))*r.uniform(.55,1.15);a=r.uniform(12,62)*r.choice([-1,1])*(1-.55*u);c=r.integers(-16,16);k=r.uniform(.5,1)
        col=(int(214+c),int(190+c-8*k),int(160+c+4*k),int(120+110*k));x=260+r.normal(0,7);d.line([x,y,x+l*math.sin(math.radians(a)),y-l*math.cos(math.radians(a))],fill=col,width=3)
    i=S.filter(ImageFilter.GaussianBlur(1));return crop(arr(i))
put('plume',[plume(7),plume(8)],300)
# Plain stalk colour
s=np.zeros((64,16,4),np.float32);s[...,:3]=lin(0x7e9455)**(1/2.2);s[...,3]=1;s[...,:3]*=(1+.06*rng.normal(0,1,(64,16)))[...,None];G['stalk']=[(s,40)]
