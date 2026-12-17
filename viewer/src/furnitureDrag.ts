import { Box3,Raycaster,Vector2,Vector3,type Object3D,type PerspectiveCamera,type Ray } from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Picker } from './measure';
import { sillOf,wallRect,type Gap,type Level,type Pt,type Wall } from './plan';

export interface OpeningTarget {key:string;wall:Wall;gap:Gap;deleted:boolean}
// Frames and panes share batches. Hit the logical aperture, including the
// parked-open part and the footprint of high windows in a low cutaway.
export function pickOpening(ray:Ray,l:Level,targets:OpeningTarget[],cut:boolean,until=Infinity){
  const [x,y]=l.offset,box=new Box3(),point=new Vector3();
  let result:{key:string;point:Vector3;axis:'x'|'y'|'z'}|undefined;
  for(const {key,wall:w,gap:g,deleted} of targets){
    if(deleted)continue;
    const r=wallRect(w,g.at,g.at+g.w,w.t+.025);
    box.min.set(x+r.x,l.ffl+(cut?0:sillOf(g)),-y-r.Y);
    box.max.set(x+r.X,l.ffl+(cut?1:sillOf(g)+g.h),-y-r.y);
    if(!ray.intersectBox(box,point))continue;
    const distance=ray.origin.distanceTo(point);
    if(distance>=until)continue;
    const normal=w.axis==='x'?'z':'x';
    result={key,point:point.clone(),axis:Math.abs(ray.direction.y)>Math.abs(ray.direction[normal])?'y':normal};
    until=distance;
  }
  return result;
}

export interface FurnitureDrag {
  start:(key:string,point:Pt)=>void;
  move:(point:Pt)=>void;
  end:(cancel:boolean)=>void;
}

// Pointer events own this surface. A fast swipe must not start an inertial
// scroll that consumes the next tap on a control outside it.
export function claimTouches(surface:Element){
  const claim=(e:Event)=>{if(e.cancelable)e.preventDefault();};
  surface.addEventListener('touchstart',claim,{passive:false});
  return ()=>surface.removeEventListener('touchstart',claim);
}

// Use the height of the actual grab point, not the floor under the cursor.
// A drag that doesn't hit furniture belongs to OrbitControls.
export function bindFurniture(canvas:HTMLCanvasElement,camera:PerspectiveCamera,orbit:OrbitControls,
  picker:Picker,l:Level,drag:FurnitureDrag,openings:()=>{targets:OpeningTarget[];cut:boolean}){
  const events=new AbortController(),options={capture:true,signal:events.signal};
  const releaseTouches=claimTouches(canvas);
  const caster=new Raycaster(),ndc=new Vector2();
  let grab:{id:number;point:Vector3;axis:'x'|'y'|'z'}|undefined;
  function ray(e:PointerEvent){
    const r=canvas.getBoundingClientRect();
    camera.updateMatrixWorld();
    caster.setFromCamera(ndc.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera);
    return caster.ray;
  }
  function finish(cancel:boolean){
    if(!grab)return;
    const {id}=grab;grab=undefined;
    if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    orbit.enabled=true;
    canvas.style.cursor='';
    drag.end(cancel);
  }
  canvas.addEventListener('pointerdown',e=>{
    if(grab){e.stopImmediatePropagation();return;}
    if(!e.isPrimary||e.button!==0)return;
    const cast=ray(e),{origin,direction}=cast,hit=picker.cast(origin,direction,camera);
    let node:Object3D|null=hit?.object??null;
    while(node&&!node.userData.furniture)node=node.parent;
    const {targets,cut}=openings();
    const target=node&&hit?{key:node.userData.furniture,point:hit.point,axis:'y' as const}:
      pickOpening(cast,l,targets,cut,hit?origin.distanceTo(hit.point)+.025:Infinity);
    if(!target)return;
    e.preventDefault();e.stopImmediatePropagation();
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    grab={id:e.pointerId,point:target.point,axis:target.axis};
    orbit.enabled=false;canvas.style.cursor='grabbing';
    drag.start(target.key,[target.point.x-l.offset[0],-target.point.z-l.offset[1]]);
  },options);
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId!==grab?.id)return;
    e.stopImmediatePropagation();
    const {origin,direction}=ray(e),{axis}=grab,t=(grab.point[axis]-origin[axis])/direction[axis];
    if(t>0&&Number.isFinite(t))drag.move([origin.x+t*direction.x-l.offset[0],-origin.z-t*direction.z-l.offset[1]]);
  },options);
  for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)canvas.addEventListener(event,e=>{
    if(e.pointerId!==grab?.id)return;
    e.stopImmediatePropagation();finish(event!=='pointerup');
  },options);
  window.addEventListener('blur',()=>finish(true),options);
  window.addEventListener('keydown',e=>{
    if(grab&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();finish(true);}
  },options);
  return ()=>{events.abort();releaseTouches();finish(true);};
}
