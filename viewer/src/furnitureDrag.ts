import { Raycaster,Vector2,type Object3D,type PerspectiveCamera } from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Picker } from './measure';
import type { Level,Pt } from './plan';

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
  picker:Picker,l:Level,drag:FurnitureDrag){
  const events=new AbortController(),options={capture:true,signal:events.signal};
  const releaseTouches=claimTouches(canvas);
  const caster=new Raycaster(),ndc=new Vector2();
  let grab:{id:number;height:number}|undefined;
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
    const {origin,direction}=ray(e),hit=picker.cast(origin,direction,camera);
    if(!hit)return;
    let node:Object3D|null=hit.object;
    while(node&&!node.userData.furniture)node=node.parent;
    if(!node)return;
    e.preventDefault();e.stopImmediatePropagation();
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    grab={id:e.pointerId,height:hit.point.y};
    orbit.enabled=false;canvas.style.cursor='grabbing';
    drag.start(node.userData.furniture,[hit.point.x-l.offset[0],-hit.point.z-l.offset[1]]);
  },options);
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId!==grab?.id)return;
    e.stopImmediatePropagation();
    const {origin,direction}=ray(e),t=(grab.height-origin.y)/direction.y;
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
