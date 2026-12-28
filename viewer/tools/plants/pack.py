"""Leaf atlas, crowns and low plants -> assets/plant-leaves.webp and assets/plants.bin (gzip)"""
import numpy as np,json,gzip,pickle,os,sys,struct
from PIL import Image
from leaves import bleed
from sprites import G as LEAVES
from paths import OUT
def shelf(items,W,pad=8):
    """[(key,w,h)] -> positions, total height"""
    o=sorted(range(len(items)),key=lambda i:-items[i][2]);x=y=pad;row=0;pos={}
    for i in o:
        k,w,h=items[i]
        if x+w+pad>W: x=pad;y+=row+pad*2;row=0
        pos[k]=(x,y);x+=w+pad*2;row=max(row,h)
    return pos,y+row+pad
BLOCKS=dict(gazania=('flower_gazania','alpha',448),periwinkle=('periwinkle_plant','opacity',512),fern=('fern_02','alpha',448),anthurium=('anthurium_botany_01','alpha',448))
def block(n,a,px):
    c=np.asarray(Image.open(f'hi/{n}_diffuse.jpg').convert('RGB')).astype(np.float32)/255;m=np.asarray(Image.open(f'hi/{n}_{a}.png').convert('L').resize((c.shape[1],c.shape[0]))).astype(np.float32)/255
    if n=='anthurium_botany_01': c=np.clip(c*1.35,0,1)
    return np.dstack([c,m]),px
def atlas(groups,W=2048):
    im={}
    groups={**groups,**{k:[block(*v)] for k,v in BLOCKS.items()}}
    for g,v in groups.items():
        for i,(c,px) in enumerate(v):
            s=px/max(c.shape[:2]);w,h=max(2,round(c.shape[1]*s)),max(2,round(c.shape[0]*s))
            im[(g,i)]=Image.fromarray((np.clip(bleed(c),0,1)*255).astype(np.uint8),'RGBA').resize((w,h),Image.LANCZOS)
    pos,H=shelf([(k,*v.size) for k,v in im.items()],W);H=int(np.ceil(H/128)*128)
    A=np.zeros((H,W,4),np.uint8);pad=8
    for k,v in im.items():
        x,y=pos[k];w,h=v.size;a=np.asarray(v);b=np.pad(a,((pad,pad),(pad,pad),(0,0)),mode='edge');b[:pad,:,3]=b[-pad:,:,3]=0;b[:,:pad,3]=b[:,-pad:,3]=0
        A[y-pad:y+h+pad,x-pad:x+w+pad]=b
    rects={}
    for (g,i),(x,y) in pos.items(): rects.setdefault(g,{})[i]=[x,y,*im[(g,i)].size]
    return A,{g:[v[i] for i in sorted(v)] for g,v in rects.items()}
def save_atlas(A,name,q=82):
    # transparent texels keep their bled colour
    Image.fromarray(A,'RGBA').save(f'{OUT}/{name}',quality=q,alpha_quality=70,method=6,exact=True)
    return os.path.getsize(f'{OUT}/{name}')//1024
class Out:
    def __init__(s): s.b=bytearray()
    def add(s,a):
        a=np.ascontiguousarray(a)
        while len(s.b)%4: s.b+=b'\0'
        o=len(s.b);s.b+=a.tobytes();return o
def morton(q):
    q=(q>>6).astype(np.uint64);r=np.zeros(len(q),np.uint64)
    for b in range(10):
        for k in range(3): r|=((q[:,k]>>np.uint64(b))&np.uint64(1))<<np.uint64(3*b+k)
    return r
def octa(n):
    n=n/(np.abs(n).sum(1,keepdims=True)+1e-9);u=n[:,:2].copy();m=n[:,2]<0;s=np.where(u>=0,1,-1);u[m]=((1-np.abs(u[:,::-1]))*s)[m];return u
def basis(d):
    """The same arbitrary frame as in plants.ts: a across vector for each direction"""
    a=np.where(np.abs(d[:,1:2])<.9,np.array([[0,1.,0]]),np.array([[1.,0,0]]));x=np.cross(a,d);x/=np.linalg.norm(x,axis=1,keepdims=True)+1e-9;return x,np.cross(d,x)
def planes(o,q):
    """uint16 columns, delta coded, low bytes and high bytes apart"""
    d=np.diff(q.astype(np.int32),axis=0,prepend=0).astype(np.uint16);z=((d.astype(np.int16)<<1)^(d.astype(np.int16)>>15)).astype(np.uint16)
    return o.add(np.concatenate([(z&255).astype(np.uint8).T.reshape(-1),(z>>8).astype(np.uint8).T.reshape(-1)]))
def leafset(o,c):
    p=c['p'];lo,hi=p.min(0),p.max(0);q=np.round((p-lo)/(hi-lo)*65535).astype(np.int64);s=np.argsort(morton(q),kind='stable');q=q[s]
    y,x,z,l,ao=c['y'][s],c['x'][s],c['z'][s],c['l'][s],np.clip(c['ao'][s]/np.percentile(c['ao'],94),0,1)**.8;u=np.round((octa(y)*.5+.5)*255).astype(np.uint8)
    # rebuild the direction from its code, then measure the roll against the shared frame
    e=u/255*2-1;d=np.concatenate([e,1-np.abs(e).sum(1,keepdims=True)],1);t=np.maximum(-d[:,2:],0);d[:,:2]-=np.where(d[:,:2]>=0,t,-t);d/=np.linalg.norm(d,axis=1,keepdims=True)
    a,b=basis(d);roll=np.round(np.arctan2((x*b).sum(1),(x*a).sum(1))/(2*np.pi)*256).astype(int)%256
    return dict(n=len(p),lo=lo.round(4).tolist(),hi=hi.round(4).tolist(),leaf=float(round(l.max(),4)),p=planes(o,q),dir=o.add(u.T),roll=o.add(roll.astype(np.uint8)),len=o.add(np.round(l/l.max()*255).astype(np.uint8)),ao=o.add(np.round(np.clip(ao,0,1)*255).astype(np.uint8)))
def crown(o,c):
    J=leafset(o,c);T=c['tubes'];C=np.concatenate([a for a,_ in T]);R=np.concatenate([b for _,b in T]);tl,th=C.min(0),C.max(0)
    if 'bloom' in c: J['bloom']=leafset(o,c['bloom'])
    J['twigs']=dict(n=len(T),rings=len(C),lo=tl.round(4).tolist(),hi=th.round(4).tolist(),count=o.add(np.array([len(b) for _,b in T],np.uint8)),c=o.add(np.round((C-tl)/(th-tl)*65535).astype(np.uint16)),r=o.add(np.round(np.sqrt(np.clip(R,0,.12)/.12)*255).astype(np.uint8)))
    if 'trunk' in c:
        P,N,U,F=c['trunk'];tl,th=P.min(0),P.max(0);U=U-np.floor(U.min(0));ul=float(U.max())
        J['trunk']=dict(v=len(P),t=len(F),lo=tl.round(4).tolist(),hi=th.round(4).tolist(),uv=round(ul,4),p=o.add(np.round((P-tl)/(th-tl)*65535).astype(np.uint16)),n=o.add(np.round((octa(N.astype(float))*.5+.5)*255).astype(np.uint8)),u=o.add(np.round(U/ul*65535).astype(np.uint16)),i=o.add(F.astype(np.uint16)))
    return J
def herb(o,h,rects,size):
    P=h['P'];lo,hi=P.min(0),P.max(0);W,H=size;r=np.random.default_rng(5);uv=np.zeros((len(P),2));K=np.array(h['K'],object);pick={}
    # each leaf or flower keeps one of the pictures of its group
    comp=h['hue'].copy();ids=np.zeros(len(P),int);last=None;n=-1
    for i,(k,c) in enumerate(zip(h['K'],comp)):
        if (k,c)!=last: n+=1;last=(k,c)
        ids[i]=n
    choice=r.integers(0,1<<30,n+1)
    for i in range(len(P)):
        b=rects[K[i]];x,y,w,q=b[choice[ids[i]]%len(b)];u,v=h['U'][i];uv[i]=((x+u*w)/W,(y+v*q)/H)
    return dict(v=len(P),t=len(h['I']),lo=lo.round(4).tolist(),hi=hi.round(4).tolist(),p=o.add(np.round((P-lo)/(hi-lo)*65535).astype(np.uint16)),n=o.add(np.round((octa(h['N'].astype(float))*.5+.5)*255).astype(np.uint8)),u=o.add(np.round(np.clip(uv,0,1)*65535).astype(np.uint16)),
        ao=o.add(np.round(np.clip(h['ao'],0,1)*255).astype(np.uint8)),hue=o.add(np.round(np.clip(h['hue'],-1,1)*127).astype(np.int8)),i=o.add(h['I'].astype(np.uint16)))
def main():
    LEAVES.pop('olive')   # drawn as whole twigs
    A,rects=atlas(LEAVES);print('atlas',A.shape,save_atlas(A,'plant-leaves.webp'),'KB')
    o=Out();J=dict(size=[A.shape[1],A.shape[0]],atlas=rects,crowns={},herbs={})
    for n in ('olive','shade','feather','citrus','myrtle','column','shrub','climber','bougain','willow'):
        a=len(o.b);J['crowns'][n]=crown(o,pickle.load(open(f'work/{n}.crown','rb')));print(n,(len(o.b)-a)//1024,'KB raw')
    for n in ('agapanthus','lavender','fountain','mondo','gazania','vinca','fern','arum'):
        a=len(o.b);J['herbs'][n]=herb(o,pickle.load(open(f'work/{n}.herb','rb')),rects,J['size']);print(n,(len(o.b)-a)//1024,'KB raw')
    h=json.dumps(J,separators=(',',':')).encode();h+=b' '*(-len(h)%4);raw=struct.pack('<I',len(h))+h+bytes(o.b);z=gzip.compress(raw,9,mtime=0)
    open(f'{OUT}/plants.bin','wb').write(z);print('plants.bin',len(raw)//1024,'->',len(z)//1024,'KB')
if __name__=='__main__': main()
