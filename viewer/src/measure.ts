import * as T from 'three';
import { MeshBVH,acceleratedRaycast } from 'three-mesh-bvh';
import { inside,rect,wallRect,wallTvCenter } from './plan';
import type { Item,Kind,Level,Rect,Wall } from './plan';

export interface Reading { total:number; run:number; rise:number }
export const reading=(a:T.Vector3,b:T.Vector3):Reading=>{
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
  return {total:Math.hypot(dx,dy,dz),run:Math.hypot(dx,dz),rise:Math.abs(dy)};
};
export const metres=(v:number)=>`${v.toFixed(2)} m`;
const axes=[new T.Vector3(1,0,0),new T.Vector3(0,1,0),new T.Vector3(0,0,1)];
// Lock a nearly square measurement onto the exact axis, as in CAD tools.
export function align(a:T.Vector3,b:T.Vector3,degrees=2.5):T.Vector3|null{
  const d=b.clone().sub(a),length=d.length();if(length<.05)return null;
  const limit=Math.cos(T.MathUtils.degToRad(degrees));
  for(const axis of axes){
    const along=d.dot(axis);
    if(Math.abs(along)/length>=limit&&Math.abs(along)<length-1e-6)return a.clone().addScaledVector(axis,along);
  }
  return null;
}

// Clear wall-to-wall span through a plan point, ignoring furniture and treating doorways as wall.
export function roomSpan(l:Level,walls:Wall[],x:number,y:number):Rect|null{
  if(!l.floor.some(r=>inside(r,x,y)))return null;
  const solid=walls.filter(w=>(w.height??l.clear)>=1).map(w=>wallRect(w,w.lo,w.hi));
  if(solid.some(r=>inside(r,x,y)))return null;
  let left=-Infinity,right=Infinity,low=-Infinity,high=Infinity;
  for(const r of solid){
    if(r.y<=y&&y<=r.Y){if(r.X<=x)left=Math.max(left,r.X);else if(r.x>=x)right=Math.min(right,r.x);}
    if(r.x<=x&&x<=r.X){if(r.Y<=y)low=Math.max(low,r.Y);else if(r.y>=y)high=Math.min(high,r.y);}
  }
  return [left,right,low,high].every(Number.isFinite)?rect(left,low,right,high):null;
}

const names:Partial<Record<Kind,[string,number]>>={
  bed:['Bed',.62],nightstand:['Nightstand',.6],sofa:['Sofa',.8],lounge:['Chair',.82],entryArmchair:['Armchair',.8],armchair:['Armchair',.82],
  coffee:['Coffee table',.46],hamper:['Laundry basket',.56],desk:['Desk',.76],closet:['Wardrobe',1.5],entryCloset:['Closet',1.5],
  shoeBench:['Storage bench',.45],patioSeat:['Garden seat',.73],patioTable:['Garden table',.36],outdoorKitchen:['Outdoor kitchen',.91],
  dining:['Dining table',.76],rug:['Rug',.02],media:['Media unit',.5],wallTv:['TV',wallTvCenter],vanity:['Vanity',.86],shower:['Shower',1.1],
  toilet:['WC',.42],shelf:['Shelf',1.2],kitchen:['Kitchen run',.92],island:['Island',.92],fridge:['Fridge',1.7],
};
export interface Tag { item:Item; text:string; height:number }
const cm=(v:number)=>Math.round(v*100);
// Width is side to side as you face the piece; depth is front to back.
export function furnitureTags(items:Item[],room?:Rect):Tag[]{
  return items.flatMap(i=>{
    const kind=names[i.k];if(i.deleted||!kind||room&&!inside(room,i.x,i.y))return [];
    const label=i.k==='fridge'&&i.fit==='bank'?'Tall cabinets & fridge':kind[0];
    const scale=i.editScale??1;
    const text=i.d<.12?`${label} · ${cm(i.w*scale)} cm`:`${label} · ${cm(i.w*scale)} × ${cm(i.d*scale)} cm`;
    return [{item:i,text,height:kind[1]*scale}];
  });
}

export interface Hit { point:T.Vector3; corners:T.Vector3[]; object:T.Object3D }
function usable(m:T.Mesh){
  // Leaves and grass are placed by their shaders, so their own vertices are not where they appear.
  if(m.userData.walker||m.userData.bake)return false;
  const list=Array.isArray(m.material)?m.material:[m.material];
  // The additive glow below a light is not a surface to measure.
  return !!m.geometry.getAttribute('position')&&list.some(q=>q.visible&&q.colorWrite!==false&&
    q.blending!==T.AdditiveBlending&&(!q.transparent||q.opacity>.02));
}
function collectMeshes(root:T.Object3D,out:T.Mesh[]){
  root.traverseVisible(o=>{if(o instanceof T.Mesh&&!(o instanceof T.InstancedMesh)&&!(o instanceof T.SkinnedMesh)&&usable(o))out.push(o);});
}
// Hit testing against the visible model with lazily built, non-destructive BVHs.
export class Picker {
  private ray=new T.Raycaster();
  private meshes:T.Mesh[]|null=null;
  private sphere=new T.Sphere();
  private box=new T.Box3();
  private segment=new T.Box3();
  private warming=0;
  constructor(private root:T.Object3D){this.ray.firstHitOnly=true;}
  invalidate(){this.meshes=null;}
  private list(){
    if(!this.meshes){
      const out:T.Mesh[]=[];
      collectMeshes(this.root,out);
      this.meshes=out;
    }
    return this.meshes;
  }
  private prepare(m:T.Mesh){
    const g=m.geometry;
    if(!g.boundsTree)g.boundsTree=new MeshBVH(g,{indirect:true});
    if(m.raycast!==acceleratedRaycast)m.raycast=acceleratedRaycast;
    return g.boundsTree;
  }
  // Reuse nearby mesh trees for every step of one sweep, in the fixed mount's coordinates.
  boxTest(mount:T.Group,moving:T.Group,sweep:T.Box3,extra:T.Object3D[]=[]){
    this.root.updateMatrixWorld(true);
    const bounds=sweep.clone().applyMatrix4(mount.matrixWorld),box=new T.Box3(),matrix=new T.Matrix4();
    const meshes=[...this.list()];
    for(const group of extra)collectMeshes(group,meshes);
    const obstacles=meshes.flatMap(m=>{
      if(m.parent===moving)return [];
      const g=m.geometry;
      if(!g.boundingBox)g.computeBoundingBox();
      if(!box.copy(g.boundingBox!).applyMatrix4(m.matrixWorld).intersectsBox(bounds))return [];
      return [{tree:this.prepare(m),local:m.matrixWorld.clone().invert().multiply(mount.matrixWorld)}];
    });
    return (region:T.Box3,turn?:T.Matrix4)=>obstacles.some(({tree,local})=>
      tree.intersectsBox(region,turn?matrix.multiplyMatrices(local,turn):local));
  }
  // Spread the one-off BVH work over idle slices so the first click stays responsive.
  warm(){
    window.clearTimeout(this.warming);
    const queue=[...this.list()];
    const step=()=>{
      const until=performance.now()+7;
      while(queue.length&&performance.now()<until)this.prepare(queue.pop()!);
      if(queue.length)this.warming=window.setTimeout(step,24);
    };
    this.warming=window.setTimeout(step,40);
  }
  /** The first visible surface along a ray. Meshes that `skip` names are passed through. */
  cast(origin:T.Vector3,direction:T.Vector3,camera:T.Camera,near=0,far=Infinity,skip?:(m:T.Mesh)=>boolean):Hit|null{
    this.ray.set(origin,direction);this.ray.near=near;this.ray.far=far;this.ray.camera=camera;
    if(Number.isFinite(far)){
      this.segment.min.copy(origin).addScaledVector(direction,far);
      this.segment.max.copy(this.segment.min);
      this.segment.expandByPoint(origin);
    }
    let best:T.Intersection|null=null;
    for(const m of this.list()){
      if(!m.layers.test(camera.layers)||skip?.(m))continue;
      const g=m.geometry;if(!g.boundingSphere)g.computeBoundingSphere();
      this.sphere.copy(g.boundingSphere!).applyMatrix4(m.matrixWorld);
      if(!this.ray.ray.intersectsSphere(this.sphere))continue;
      if(Number.isFinite(far)){
        if(!g.boundingBox)g.computeBoundingBox();
        if(!this.box.copy(g.boundingBox!).applyMatrix4(m.matrixWorld).intersectsBox(this.segment))continue;
      }
      this.prepare(m);
      const found:T.Intersection[]=[];m.raycast(this.ray,found);
      for(const h of found)if(h.distance>=near&&h.distance<=far&&(!best||h.distance<best.distance))best=h;
    }
    if(!best)return null;
    const corners:T.Vector3[]=[],face=best.face,pos=(best.object as T.Mesh).geometry.getAttribute('position');
    if(face&&pos)for(const v of [face.a,face.b,face.c])corners.push(new T.Vector3().fromBufferAttribute(pos,v).applyMatrix4(best.object.matrixWorld));
    return {point:best.point.clone(),corners,object:best.object};
  }
  dispose(){window.clearTimeout(this.warming);}
}

type Screen=[number,number];
const SVG='http://www.w3.org/2000/svg';
// Screen-space annotations drawn over the canvas, so they never enter photos or exports.
export class Annotator {
  private svg:SVGSVGElement;
  private labels:HTMLDivElement;
  private lines:SVGLineElement[]=[];
  private dots:SVGCircleElement[]=[];
  private tags:HTMLDivElement[]=[];
  private used=[0,0,0];
  private taken:Rect[]=[];
  private w=0;private h=0;
  private cam=new T.PerspectiveCamera();
  private view=new T.Vector3();private far=new T.Vector3();
  constructor(host:HTMLElement){
    this.svg=document.createElementNS(SVG,'svg');this.svg.setAttribute('class','markLines');
    this.labels=document.createElement('div');this.labels.className='markTags';
    host.replaceChildren(this.svg,this.labels);
  }
  begin(camera:T.PerspectiveCamera,w:number,h:number){
    this.cam=camera;this.used=[0,0,0];this.taken=[];
    w=Math.max(1,w);h=Math.max(1,h);
    // Even the same value would lay out and paint the whole overlay again, in every frame of a walk.
    if(w===this.w&&h===this.h)return;
    this.w=w;this.h=h;
    this.svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
  }
  private toScreen(v:T.Vector3):Screen{
    v.applyMatrix4(this.cam.projectionMatrix);
    return [(v.x+1)/2*this.w,(1-v.y)/2*this.h];
  }
  point(p:T.Vector3):Screen|null{
    const v=this.view.copy(p).applyMatrix4(this.cam.matrixWorldInverse);
    if(v.z>-this.cam.near)return null;
    return this.toScreen(v);
  }
  segment(a:T.Vector3,b:T.Vector3):[Screen,Screen]|null{
    const near=-this.cam.near-1e-4,u=this.view.copy(a).applyMatrix4(this.cam.matrixWorldInverse),v=this.far.copy(b).applyMatrix4(this.cam.matrixWorldInverse);
    if(u.z>near&&v.z>near)return null;
    if(u.z>near)u.lerp(v,(near-u.z)/(v.z-u.z));
    else if(v.z>near)v.lerp(u,(near-v.z)/(u.z-v.z));
    return [this.toScreen(u),this.toScreen(v)];
  }
  // Midpoint of the part of a screen segment that is inside the view, if any.
  private visibleMiddle([p,q]:[Screen,Screen]):Screen|null{
    let lo=0,hi=1;const m=14,dx=q[0]-p[0],dy=q[1]-p[1];
    for(const [d,start,min,max] of [[dx,p[0],m,this.w-m],[dy,p[1],m,this.h-m]] as const){
      if(Math.abs(d)<1e-9){if(start<min||start>max)return null;continue;}
      let t0=(min-start)/d,t1=(max-start)/d;if(t0>t1)[t0,t1]=[t1,t0];
      lo=Math.max(lo,t0);hi=Math.min(hi,t1);if(lo>hi)return null;
    }
    const t=(lo+hi)/2;return [p[0]+dx*t,p[1]+dy*t];
  }
  private stroke([x1,y1]:Screen,[x2,y2]:Screen,cls:string){
    let el=this.lines[this.used[0]];
    if(!el){el=document.createElementNS(SVG,'line');this.svg.prepend(el);this.lines.push(el);}
    this.used[0]++;
    el.setAttribute('x1',x1.toFixed(1));el.setAttribute('y1',y1.toFixed(1));el.setAttribute('x2',x2.toFixed(1));el.setAttribute('y2',y2.toFixed(1));
    el.setAttribute('class',cls);el.style.display='';
  }
  line(a:T.Vector3,b:T.Vector3,cls:string,label?:string,{ticks=false,force=false,tagClass=cls}={}){
    const s=this.segment(a,b);if(!s)return;
    this.stroke(s[0],s[1],cls);
    if(ticks){
      const [p,q]=s,len=Math.max(1e-6,Math.hypot(q[0]-p[0],q[1]-p[1])),nx=-(q[1]-p[1])/len*6,ny=(q[0]-p[0])/len*6;
      for(const [x,y] of s)this.stroke([x-nx,y-ny],[x+nx,y+ny],cls);
    }
    if(label){const mid=this.visibleMiddle(s);if(mid)this.tag(mid,label,tagClass,force);}
  }
  dot(p:T.Vector3|Screen,cls:string,r=4.5){
    const s=p instanceof T.Vector3?this.point(p):p;if(!s)return;
    let el=this.dots[this.used[1]];
    if(!el){el=document.createElementNS(SVG,'circle');this.svg.append(el);this.dots.push(el);}
    this.used[1]++;
    el.setAttribute('cx',s[0].toFixed(1));el.setAttribute('cy',s[1].toFixed(1));el.setAttribute('r',String(r));
    el.setAttribute('class',cls);el.style.display='';
  }
  tag(p:T.Vector3|Screen,text:string,cls:string,force=false){
    const s=p instanceof T.Vector3?this.point(p):p;if(!s)return false;
    const [x,y]=s,w=text.length*6.6+18,h=24,box=rect(x-w/2,y-h/2,x+w/2,y+h/2);
    if(x<-w/2||x>this.w+w/2||y<-h||y>this.h+h)return false;
    if(!force&&this.taken.some(r=>r.x<box.X&&box.x<r.X&&r.y<box.Y&&box.y<r.Y))return false;
    this.taken.push(box);
    let el=this.tags[this.used[2]];
    if(!el){el=document.createElement('div');this.labels.append(el);this.tags.push(el);}
    this.used[2]++;
    if(el.textContent!==text)el.textContent=text;
    const name=`markTag ${cls}`;if(el.className!==name)el.className=name;
    el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;el.style.display='';
    return true;
  }
  end(){
    for(const [list,n] of [[this.lines,this.used[0]],[this.dots,this.used[1]],[this.tags,this.used[2]]] as const)
      for(let i=n;i<list.length;i++)if(list[i].style.display!=='none')list[i].style.display='none';
  }
}
