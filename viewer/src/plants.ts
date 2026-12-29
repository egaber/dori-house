import * as T from 'three';
import { random } from './materials';

/**
 * Crowns, trunks and leaf pictures reduced from CC0 plant scans and leaf photographs.
 * `assets/plants.bin` holds every leaf as petiole, direction, roll and length, and every
 * branch as a centre line. They become plain vertex buffers here, once per species.
 */
export type CrownKind='olive'|'shade'|'feather'|'citrus'|'myrtle'|'column'|'shrub'|'climber'|'bougain'|'willow';
export type HerbKind='agapanthus'|'lavender'|'fountain'|'mondo'|'gazania'|'vinca'|'fern'|'arum';
type Triple=[number,number,number];
interface TwigHeader {n:number;rings:number;lo:Triple;hi:Triple;count:number;c:number;r:number}
interface TrunkHeader {v:number;t:number;lo:Triple;hi:Triple;uv:number;p:number;n:number;u:number;i:number}
interface LeafHeader {n:number;lo:Triple;hi:Triple;leaf:number;p:number;dir:number;roll:number;len:number;ao:number}
interface CrownHeader extends LeafHeader {bloom?:LeafHeader;twigs:TwigHeader;trunk?:TrunkHeader}
interface HerbHeader {v:number;t:number;lo:Triple;hi:Triple;p:number;n:number;u:number;ao:number;hue:number;i:number}
export type LeafBox=[x:number,y:number,w:number,h:number];
interface Header {size:[number,number];atlas:Record<string,LeafBox[]>;crowns:Record<CrownKind,CrownHeader>;herbs:Record<HerbKind,HerbHeader>}

/** Vertices of one leaf: two halves folded along the midrib. */
const corners=[[-1,0],[0,0],[1,0],[-1,1],[0,1],[1,1]] as const;
const halves=[0,1,4,0,4,3,1,2,5,1,5,4];
export const leafIndices=halves.length;
const fold=.34;
const byte=(v:number)=>Math.max(-127,Math.min(127,Math.round(v*127)));

function direction(u:number,v:number,out:T.Vector3){
  const x=u/127.5-1,y=v/127.5-1,z=1-Math.abs(x)-Math.abs(y),t=Math.max(-z,0);
  return out.set(x-(x>=0?t:-t),y-(y>=0?t:-t),z).normalize();
}

/** A leaf that something other than a plant carries, such as a wall. */
export interface LooseLeaf {
  /** The petiole, the way the leaf points, the way its upper side looks, and the way out of the foliage. */
  at:T.Vector3;along:T.Vector3;face:T.Vector3;up:T.Vector3;
  length:number;hue:number;
  /** Open sky above it, 0 to 1. */
  sky:number;
}
/** Writes leaves into the vertex buffers that the foliage shader reads. */
function leafWriter(n:number,longest:number,[W,H]:[number,number],crease:number,droop:number){
  const at=new Float32Array(n*18),offset=new Int8Array(n*24),normal=new Int8Array(n*24),crown=new Int8Array(n*24),uv=new Uint16Array(n*12);
  const index=new Uint32Array(n*leafIndices),q=new T.Vector3();
  return {
    /** `x`, `y` and `z` point across the leaf, along it and out of its upper side. */
    put(j:number,p:T.Vector3,x:T.Vector3,y:T.Vector3,z:T.Vector3,length:number,[bx,by,bw,bh]:LeafBox,mirror:number,hue:number,up:T.Vector3,sky:number){
      const half=length*bw/bh/2;
      for(let k=0;k<6;k++){
        const [s,t]=corners[k],v=j*6+k;
        p.toArray(at,v*3);
        q.copy(y).multiplyScalar(t*length).addScaledVector(x,s*half).addScaledVector(z,Math.abs(s)*half*crease-t*t*length*droop).divideScalar(longest);
        offset.set([byte(q.x),byte(q.y),byte(q.z),byte(hue)],v*4);
        q.copy(z).addScaledVector(x,-s*crease*1.3).addScaledVector(y,(t-.35)*.22).normalize();
        normal.set([byte(q.x),byte(q.y),byte(q.z),0],v*4);
        crown.set([byte(up.x),byte(up.y),byte(up.z),sky],v*4);
        uv[v*2]=Math.round((bx+(s*mirror+1)/2*bw)/W*65535);uv[v*2+1]=Math.round((by+(1-t)*bh)/H*65535);
      }
      for(let k=0;k<leafIndices;k++)index[j*leafIndices+k]=j*6+halves[k];
    },
    finish(){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.BufferAttribute(at,3));
      g.setAttribute('leafOffset',new T.BufferAttribute(offset,4,true));
      g.setAttribute('normal',new T.BufferAttribute(normal,4,true));
      g.setAttribute('leafCrown',new T.BufferAttribute(crown,4,true));
      g.setAttribute('uv',new T.BufferAttribute(uv,2,true));
      g.setIndex(new T.BufferAttribute(index,1));
      g.userData={leaves:n,longest};
      g.computeBoundingBox();g.boundingBox!.expandByScalar(longest);
      g.boundingSphere=g.boundingBox!.getBoundingSphere(new T.Sphere());
      return g;
    },
  };
}

interface Leaves {count:number;at:Float32Array;sky:Uint8Array;along:Float32Array}
/** Petiole of every leaf, how much open sky it sees, and the size of the whole crown. */
export interface Crown extends Leaves {height:number;reach:number;trunk:boolean}
export class PlantLibrary {
  readonly head:Header;
  private bytes:ArrayBuffer;
  private start:number;
  private crowns=new Map<CrownKind,Crown>();
  private made=new Map<string,T.BufferGeometry>();
  constructor(buffer:ArrayBuffer){
    const n=new DataView(buffer).getUint32(0,true);
    this.head=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n))) as Header;
    this.bytes=buffer;this.start=4+n;
  }
  private u8(at:number,n:number){return new Uint8Array(this.bytes,this.start+at,n);}
  private u16(at:number,n:number){return new Uint16Array(this.bytes,this.start+at,n);}
  crown(kind:CrownKind):Crown{
    const known=this.crowns.get(kind);
    if(known)return known;
    const leaves=this.unfold(this.head.crowns[kind]),{count:n,at}=leaves;
    let height=0,reach=0;
    for(let i=0;i<n;i++){height=Math.max(height,at[i*3+1]);reach+=Math.hypot(at[i*3],at[i*3+2])/n;}
    const crown={...leaves,height,reach:reach*1.55,trunk:!!this.head.crowns[kind].trunk};
    this.crowns.set(kind,crown);
    return crown;
  }
  private unfold(h:LeafHeader):Leaves{
    const n=h.n,at=new Float32Array(n*3),along=new Float32Array(n*3),low=this.u8(h.p,n*6);
    for(let k=0;k<3;k++){
      let q=0;
      const size=(h.hi[k]-h.lo[k])/65535;
      for(let i=0;i<n;i++){
        const z=low[k*n+i]|low[(k+3)*n+i]<<8;
        q=q+((z>>>1)^-(z&1))&65535;
        at[i*3+k]=h.lo[k]+q*size;
      }
    }
    const code=this.u8(h.dir,n*2),d=new T.Vector3();
    for(let i=0;i<n;i++){
      direction(code[i],code[n+i],d);along.set([d.x,d.y,d.z],i*3);
    }
    return {count:n,at,along,sky:this.u8(h.ao,n)};
  }
  /** Leaves in random order, so that the first part of them is always a fair, thinner crown. */
  leaves(kind:CrownKind,pictures:string,scale=1,bloom=false):T.BufferGeometry{
    const key=`${kind}/${pictures}/${scale}`,known=this.made.get(key);
    if(known)return known;
    const whole=this.crown(kind),h=bloom?this.head.crowns[kind].bloom!:this.head.crowns[kind],c=bloom?this.unfold(h):whole,n=c.count,r=random(4409),boxes=this.head.atlas[pictures];
    const roll=this.u8(h.roll,n),len=this.u8(h.len,n),order=Uint32Array.from({length:n},(_,i)=>i);
    for(let i=n-1;i>0;i--){const j=Math.floor(r()*(i+1)),t=order[i];order[i]=order[j];order[j]=t;}
    const longest=Math.max(...boxes.map(b=>Math.max(1,b[2]/b[3]*.5+fold)))*h.leaf*scale;
    const y=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),x=new T.Vector3(),z=new T.Vector3(),p=new T.Vector3(),up=new T.Vector3();
    const middle=whole.height*.62,tall=whole.height*.5,flat=kind==='climber'||kind==='bougain',sheet=leafWriter(n,longest,this.head.size,bloom?0:fold,bloom?0:.10);
    for(let j=0;j<n;j++){
      const i=order[j],turn=roll[i]/256*2*Math.PI,box=boxes[Math.floor(r()*boxes.length)],hue=r()*2-1;
      y.fromArray(c.along,i*3);
      a.set(Math.abs(y.y)<.9?0:1,Math.abs(y.y)<.9?1:0,0).cross(y).normalize();b.crossVectors(y,a);
      x.copy(a).multiplyScalar(Math.cos(turn)).addScaledVector(b,Math.sin(turn));z.crossVectors(x,y);
      const length=len[i]/255*h.leaf*scale,mirror=r()<.5?-1:1,{x:px,y:py,z:pz}=p.fromArray(c.at,i*3);
      // Climbers face away from their wall, other crowns away from their middle.
      if(flat)up.set(px*.12,.35+.25*py,1).normalize();
      else up.set(px/whole.reach,(py-middle)/tall*.9+.25,pz/whole.reach).normalize();
      sheet.put(j,p,x,y,z,length,box,mirror,hue,up,c.sky[i]>>1);
    }
    const g=sheet.finish();
    this.made.set(key,g);
    return g;
  }
  /** Leaves of one picture on something other than a plant, in random order like those of a crown. */
  loose(pictures:string,leaves:readonly LooseLeaf[],seed:number):T.BufferGeometry{
    const boxes=this.head.atlas[pictures],r=random(seed),longest=Math.max(...boxes.map(b=>Math.max(1,b[2]/b[3]*.5+fold)))*Math.max(...leaves.map(l=>l.length));
    const sheet=leafWriter(leaves.length,longest,this.head.size,fold,.16),x=new T.Vector3(),z=new T.Vector3(),order=leaves.map((leaf)=>({leaf,rank:r()})).sort((a,b)=>a.rank-b.rank);
    order.forEach(({leaf:l},j)=>{
      x.crossVectors(l.along,l.face).normalize();z.crossVectors(x,l.along);
      sheet.put(j,l.at,x,l.along,z,l.length,boxes[Math.floor(r()*boxes.length)],r()<.5?-1:1,l.hue,l.up,Math.round(l.sky*127));
    });
    return sheet.finish();
  }
  /** One low plant. Its instances are placed by the foliage shader. */
  herb(kind:HerbKind):T.BufferGeometry{
    const known=this.made.get(kind);
    if(known)return known;
    const h=this.head.herbs[kind],p=this.u16(h.p,h.v*3),code=this.u8(h.n,h.v*2),sky=this.u8(h.ao,h.v),hue=new Int8Array(this.bytes,this.start+h.hue,h.v);
    const pos=new Float32Array(h.v*3),normal=new Int8Array(h.v*4),crown=new Int8Array(h.v*4),offset=new Int8Array(h.v*4),d=new T.Vector3();
    for(let v=0;v<h.v;v++){
      for(let k=0;k<3;k++)pos[v*3+k]=h.lo[k]+(h.hi[k]-h.lo[k])*p[v*3+k]/65535;
      direction(code[v*2],code[v*2+1],d);normal.set([byte(d.x),byte(d.y),byte(d.z),0],v*4);
      d.set(pos[v*3]*1.2,pos[v*3+1]+h.hi[1]*.35,pos[v*3+2]*1.2).normalize();
      crown.set([byte(d.x),byte(d.y),byte(d.z),sky[v]>>1],v*4);offset[v*4+3]=hue[v];
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(normal,4,true));
    g.setAttribute('leafCrown',new T.BufferAttribute(crown,4,true));g.setAttribute('leafOffset',new T.BufferAttribute(offset,4,true));
    g.setAttribute('uv',new T.BufferAttribute(this.u16(h.u,h.v*2),2,true));g.setIndex(new T.BufferAttribute(this.u16(h.i,h.t*3),1));
    g.userData={height:h.hi[1]};
    this.made.set(kind,g);
    return g;
  }
  /** A single dropped leaf, lying on the ground with its edges curled up. */
  fallen(picture:string,variant:number,length:number):T.BufferGeometry{
    const key=`fallen/${picture}/${variant}`,known=this.made.get(key);
    if(known)return known;
    const boxes=this.head.atlas[picture],[bx,by,bw,bh]=boxes[variant%boxes.length],[W,H]=this.head.size,half=length*bw/bh/2;
    const pos:number[]=[],normal:number[]=[],uv:number[]=[],crown:number[]=[],offset:number[]=[];
    for(const [s,t] of corners){
      pos.push((t-.5)*length,Math.abs(s)*half*.42+t*t*length*.10,s*half);normal.push(-t*.2,1,-s*.4);
      uv.push((bx+(s+1)/2*bw)/W,(by+(1-t)*bh)/H);crown.push(0,1,0,.94);offset.push(0,0,0,0);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('leafCrown',new T.Float32BufferAttribute(crown,4));g.setAttribute('leafOffset',new T.Float32BufferAttribute(offset,4));g.setIndex(halves);
    this.made.set(key,g);
    return g;
  }
  /** Trunk and branches in one mesh. Branches borrow a patch of bark from the trunk's own texture. */
  wood(kind:CrownKind):T.BufferGeometry{
    const known=this.made.get(kind);
    if(known)return known;
    const {twigs:w,trunk:t}=this.head.crowns[kind],pos:number[]=[],nor:number[]=[],uv:number[]=[],index:number[]=[],d=new T.Vector3();
    if(t){
      const p=this.u16(t.p,t.v*3),n=this.u8(t.n,t.v*2),u=this.u16(t.u,t.v*2),i=this.u16(t.i,t.t*3);
      for(let v=0;v<t.v;v++){
        for(let k=0;k<3;k++)pos.push(t.lo[k]+(t.hi[k]-t.lo[k])*p[v*3+k]/65535);
        direction(n[v*2],n[v*2+1],d);nor.push(d.x,d.y,d.z);uv.push(u[v*2]/65535*t.uv,u[v*2+1]/65535*t.uv);
      }
      for(const v of i)index.push(v);
    }
    const count=this.u8(w.count,w.n),c=this.u16(w.c,w.rings*3),radius=this.u8(w.r,w.rings);
    const [u0,u1,v0,v1]=patches[kind]??[0,1,0,1],axis=new T.Vector3(),side=new T.Vector3(),over=new T.Vector3(),points:T.Vector3[]=[];
    for(let j=0,o=0;j<w.n;o+=count[j++]){
      points.length=0;
      for(let k=0;k<count[j];k++)points.push(new T.Vector3(...[0,1,2].map(q=>w.lo[q]+(w.hi[q]-w.lo[q])*c[(o+k)*3+q]/65535) as Triple));
      const size=(k:number)=>Math.max(.0016,(radius[o+k]/255)**2*.12),sides=size(0)>.03?9:size(0)>.012?6:4,base=pos.length/3;
      let run=0;
      points.forEach((p,k)=>{
        axis.subVectors(points[Math.min(points.length-1,k+1)],points[Math.max(0,k-1)]).normalize();
        if(!k)side.set(Math.abs(axis.y)<.9?0:1,Math.abs(axis.y)<.9?1:0,0);
        side.addScaledVector(axis,-side.dot(axis)).normalize();over.crossVectors(axis,side);
        if(k)run+=p.distanceTo(points[k-1]);
        // The patch runs back and forth along the branch, so its ends always match.
        const along=run/.55%2,v=v0+(v1-v0)*(along>1?2-along:along);
        for(let s=0;s<=sides;s++){
          const a=s/sides*2*Math.PI,q=d.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(over,Math.sin(a));
          nor.push(q.x,q.y,q.z);pos.push(p.x+q.x*size(k),p.y+q.y*size(k),p.z+q.z*size(k));
          uv.push(u0+(u1-u0)*Math.abs(s/sides*2-1),v);
          if(k&&s<sides){const e=base+k*(sides+1)+s;index.push(e-sides-1,e-sides,e,e,e-sides,e+1);}
        }
      });
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);
    g.computeBoundingSphere();
    this.made.set(kind,g);
    return g;
  }
}
// Plain bark in each trunk texture: left, right, top, bottom.
const patches:Partial<Record<CrownKind,[number,number,number,number]>>={
  olive:[.16,.255,.26,.44],shade:[.44,.53,.70,.94],feather:[.52,.61,.58,.94],
};

export async function unpack(url:string){
  const stream=(await fetch(url)).body!.pipeThrough(new DecompressionStream('gzip'));
  return new PlantLibrary(await new Response(stream).arrayBuffer());
}

/** The leaves as they stand in still air, for the ray-traced photographs. */
export function bakeLeaves(source:T.BufferGeometry,share:number,grow:number,world:T.Matrix4):T.BufferGeometry{
  const {leaves,longest}=source.userData as {leaves:number;longest:number},n=Math.max(1,Math.round(leaves*share)),v=n*6;
  const at=source.attributes.position,offset=source.attributes.leafOffset,normal=source.attributes.normal,pos=new Float32Array(v*3),nor=new Float32Array(v*3);
  const turn=new T.Matrix3().setFromMatrix4(new T.Matrix4().extractRotation(world)),p=new T.Vector3(),q=new T.Vector3();
  for(let i=0;i<v;i++){
    p.fromBufferAttribute(at,i).applyMatrix4(world).add(q.fromBufferAttribute(offset,i).multiplyScalar(longest*grow).applyMatrix3(turn)).toArray(pos,i*3);
    q.fromBufferAttribute(normal,i).applyMatrix3(turn).normalize().toArray(nor,i*3);
  }
  const g=new T.BufferGeometry(),uv=source.attributes.uv,uvs=new Float32Array(v*2);
  for(let i=0;i<v;i++){uvs[i*2]=uv.getX(i);uvs[i*2+1]=uv.getY(i);}
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('uv',new T.BufferAttribute(uvs,2));
  g.setIndex(new T.BufferAttribute((source.index!.array as Uint32Array).slice(0,n*leafIndices),1));
  return g;
}
/** Every copy of a low plant as one mesh. `at` holds position and scale, `turn` cosine, sine, hue and stretch. */
export function bakeHerbs(source:T.BufferGeometry,at:Float32Array,turn:Float32Array):T.BufferGeometry{
  const p=source.attributes.position,q=source.attributes.normal,u=source.attributes.uv,index=source.index!,v=p.count,n=at.length/4;
  const pos=new Float32Array(n*v*3),nor=new Float32Array(n*v*3),uv=new Float32Array(n*v*2),all=new Uint32Array(n*index.count);
  for(let k=0;k<n;k++){
    const [x,y,z,size]=at.subarray(k*4),[c,s,,stretch]=turn.subarray(k*4);
    for(let i=0;i<v;i++){
      const o=k*v+i,a=p.getX(i)*size,b=p.getZ(i)*size;
      pos.set([x+c*a+s*b,y+p.getY(i)*size*stretch,z-s*a+c*b],o*3);
      nor.set([c*q.getX(i)+s*q.getZ(i),q.getY(i),c*q.getZ(i)-s*q.getX(i)],o*3);uv.set([u.getX(i),u.getY(i)],o*2);
    }
    for(let i=0;i<index.count;i++)all[k*index.count+i]=index.getX(i)+k*v;
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.setIndex(new T.BufferAttribute(all,1));
  return g;
}
