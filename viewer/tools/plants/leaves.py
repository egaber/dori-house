"""Leaf pictures. Every one stands on its petiole with the tip up."""
import numpy as np,json,glob,math
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
from orient import oriented
def img(p,mode='RGB'): return np.asarray(Image.open(p).convert(mode)).astype(np.float32)/255
def load(c,o):
    a=img(c);m=np.asarray(Image.open(o).convert('L').resize((a.shape[1],a.shape[0]),Image.LANCZOS)).astype(np.float32)/255
    return np.dstack([a,m])
def leafset(n): p=glob.glob(f'leaves/LeafSet{n:03d}/*');return load(next(x for x in p if 'Color' in x),next(x for x in p if 'Opacity' in x))
def largest(m,thin=0,trim=0):
    a=m>.5;disk=lambda r:(np.add.outer(np.arange(-r,r+1)**2,np.arange(-r,r+1)**2)<=r*r+.5)
    core=nd.binary_opening(a,disk(thin)) if thin else a
    l,n=nd.label(core);core=l==1+np.argmax(np.bincount(l.reshape(-1))[1:])
    if thin: core=nd.binary_dilation(core,disk(2))&a;core=nd.binary_fill_holes(core)
    if trim: core=nd.binary_erosion(core,disk(trim))
    return np.clip(nd.gaussian_filter(core.astype(np.float32),.8)*1.6-.3,0,1)
def parts(im,min_area=.002,turn=0):
    l,n=nd.label(im[...,3]>.35);S=nd.find_objects(l);out=[]
    for i,s in enumerate(S,1):
        if (l[s]==i).sum()<min_area*l.size: continue
        y,x=s;p=6;y=slice(max(0,y.start-p),y.stop+p);x=slice(max(0,x.start-p),x.stop+p);c=im[y,x].copy();c[...,3]*=nd.binary_dilation(l[y,x]==i,iterations=3)
        out.append((y.start//(im.shape[0]//4),x.start,np.rot90(c,turn).copy()))
    out.sort(key=lambda v:(v[0],v[1]));return [v[2] for v in out]
def crop(c,p=3):
    ys,xs=np.nonzero(c[...,3]>.2);return c[max(0,ys.min()-p):ys.max()+1+p,max(0,xs.min()-p):xs.max()+1+p]
def turned(im,base,tip,rect,thin=0,trim=1,tri=None):
    """Rotate a picture so that base->tip points straight up"""
    x0,y0,x1,y1=rect;p=6;c=im[max(0,y0-p):y1+p,max(0,x0-p):x1+p].copy();
    if tri is not None:
        M=Image.new('L',(c.shape[1]*4,c.shape[0]*4));d=ImageDraw.Draw(M);o=(max(0,x0-p),max(0,y0-p))
        for q in tri: d.polygon([((u-o[0])*4,(v-o[1])*4) for u,v in q],fill=255)
        c[...,3]*=np.asarray(M.resize((c.shape[1],c.shape[0]),Image.BOX)).astype(np.float32)/255
    c[...,3]=largest(c[...,3],thin,trim)
    a=math.degrees(math.atan2(-(tip[1]-base[1]),tip[0]-base[0]));A=bleed(c);R=Image.fromarray((np.clip(A,0,1)*255).astype(np.uint8),'RGBA').rotate(90-a,Image.BICUBIC,expand=True)
    return crop(np.asarray(R).astype(np.float32)/255)
def bleed(c,far=60):
    """Extend colour beyond the outline, so that mipmaps do not pick up the background"""
    solid=c[...,3]>.92 if (c[...,3]>.92).sum()>20 else c[...,3]>.5
    i=nd.distance_transform_edt(~solid,return_distances=False,return_indices=True);o=c.copy();o[...,:3]=c[i[0],i[1]][...,:3];return o
def lin(h): return (np.array([h>>16&255,h>>8&255,h&255])/255)**2.2
def tone(c,target,keep=.75):
    c=c.copy();m=c[...,3]>.6;a=c[...,:3]**2.2;mean=a[m].mean(0);t=lin(target);k=np.array([.3,.59,.11])
    lum=(a@k)/(mean@k);c[...,:3]=np.clip(t*lum[...,None]*(1-keep)+a*(t/mean)*keep,0,1)**(1/2.2);return c
def clean(c,s=9,lim=.80):
    """Remove dark specks"""
    m=(c[...,3]>.5).astype(np.float32);w=nd.gaussian_filter(m,s)+1e-6;lum=c[...,:3]@np.array([.3,.59,.11],np.float32)
    for _ in range(3):
        ok=m*(lum>lim*nd.gaussian_filter(lum*m,s)/w);v=nd.gaussian_filter(ok,s)+1e-6;b=np.dstack([nd.gaussian_filter(c[...,k]*ok,s)/v for k in range(3)])
        bad=nd.gaussian_filter((lum<lim*(b@np.array([.3,.59,.11],np.float32))).astype(np.float32),1.2)[...,None];bad=np.clip(bad*2,0,1);c=c.copy();c[...,:3]=c[...,:3]*(1-bad)+b*bad;lum=c[...,:3]@np.array([.3,.59,.11],np.float32)
    return c
def slim(c,k):
    h,w=c.shape[:2];return np.asarray(Image.fromarray((np.clip(bleed(c),0,1)*255).astype(np.uint8),'RGBA').resize((max(2,int(w*k)),h),Image.LANCZOS)).astype(np.float32)/255
G={}
def put(name,items,px): G[name]=[(crop(c),px) for c in items]
flip=lambda c:c[:,::-1].copy()
s13=parts(leafset(13));s03=parts(leafset(3));s24=parts(leafset(24));s29=parts(leafset(29),turn=1);s01=parts(leafset(1))
o=[clean(s13[i]) for i in (1,2,3)]
put('olive',[slim(tone(o[0],0x64724c,.55),.92),slim(tone(o[1],0x71805a,.55),.86),slim(tone(flip(o[1]),0x5b6a45,.55),.95),slim(tone(o[2],0x687750,.55),.9)],208)
put('laurel',[tone(s03[i],h,.7) for i,h in ((1,0x3a5523),(2,0x446229),(3,0x557536))],208)
put('birch',[tone(s01[i],h,.7) for i,h in ((0,0x4a672c),(2,0x547532),(4,0x64843c),(5,0x446029))],176)
put('ivy',[tone(c,h,.8) for c,h in zip([s29[i] for i in (0,1,4,5)],(0x35602a,0x3f6b2e,0x4c7a34,0x305a26))],208)
put('bract',[tone(s24[0],0xc2136f,.30),tone(s24[1],0xd8318a,.30),tone(s24[2],0xa90f5e,.30)],150)
put('vine',[tone(s24[i],h,.8) for i,h in ((3,0x46742f),(4,0x568634))],150)
def scan(src,al,tex,nodes,choose,target,px,name,keep=.8,thin=0,trim=1):
    L,pic=oriented(src,nodes,al=al,tex=tex);im=load(glob.glob(f'ph/{src}/textures/{src}_{tex}_1k.*')[0],glob.glob(f'ph/{src}/textures/{src}_{al}_1k.*')[0]);v=list(pic.values());out=[]
    for i,h in zip(choose,target): c=turned(im,v[i]['base'],v[i]['tip'],v[i]['rect'],thin,trim,v[i]['tri']);out.append(tone(c,h,keep))
    put(name,out,px)
scan('tree_small_02','leaves_alpha','leaves_diff',None,(0,1,3,4),(0x4c6c38,0x436331,0x708c48,0x5a7a3e),176,'leaflet',.75,13,1)
