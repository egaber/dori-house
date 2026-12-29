import * as T from 'three';
import type { Rect } from './plan';
import type { daylight } from './daylight';
import { waterHeight } from './poolWater';
import { coarse } from './stage';

const basin=(r:Rect)=>new T.Box3(new T.Vector3(r.x,waterHeight,-r.Y),new T.Vector3(r.X,waterHeight,-r.y));
type Panes=ReturnType<typeof daylight>['panes'];

export class Reflection {
  private target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType});
  readonly uniforms={
    reflectedScene:new T.Uniform<T.Texture|null>(null),
    reflectedPlane:new T.Uniform(new T.Vector4()),
    reflectedView:new T.Uniform(new T.Matrix4()),
  };
  clear(){
    this.uniforms.reflectedScene.value=null;
    this.uniforms.reflectedPlane.value.set(0,0,0,0);
  }
  /** On the move the image is a little wider than the view, because it has to do for some frames after this one. */
  capture(r:T.WebGLRenderer,scene:T.Scene,eye:T.PerspectiveCamera,mirror:T.PerspectiveCamera,plane:T.Plane,edge:number,moving:boolean){
    const distance=plane.distanceToPoint(eye.position);
    if(Math.abs(distance)<.08)return;
    if(distance<0)plane.negate();
    const n=plane.normal;
    mirror.position.copy(eye.position).addScaledVector(n,-2*Math.abs(distance));
    mirror.up.set(0,1,0).applyQuaternion(eye.quaternion).reflect(n);
    mirror.lookAt(eye.getWorldDirection(new T.Vector3()).reflect(n).add(mirror.position));
    mirror.layers.mask=eye.layers.mask;
    coarse(mirror,moving).updateMatrixWorld();
    const e=mirror.projectionMatrix.copy(eye.projectionMatrix).elements;
    if(moving){e[0]*=.88;e[5]*=.88;}
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();

    // Put the near plane just beyond the reflecting surface. The mirrored
    // camera may itself be inside a wall or below the bottom of the pool.
    const clip=plane.clone();clip.constant-=.05;clip.applyMatrix4(mirror.matrixWorldInverse);
    const c=new T.Vector4(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant);
    const q=new T.Vector4(Math.sign(c.x),Math.sign(c.y),1,1).applyMatrix4(mirror.projectionMatrixInverse);
    if(c.dot(q)<.001)return;
    c.multiplyScalar(2/c.dot(q));
    e[2]=c.x;e[6]=c.y;e[10]=c.z+1;e[14]=c.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    this.target.setSize(Math.max(1,Math.round(edge*Math.min(eye.aspect,1))),Math.max(1,Math.round(edge*Math.min(1/eye.aspect,1))));
    r.setRenderTarget(this.target);r.render(scene,mirror);
    this.uniforms.reflectedView.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    this.uniforms.reflectedPlane.value.set(n.x,n.y,n.z,plane.constant);
    this.uniforms.reflectedScene.value=this.target.texture;
  }
  dispose(){this.target.dispose();}
}

/** One mirror image of the garden for both pools, which share a water level. */
export class PoolMirror {
  private image=new Reflection();
  private camera=new T.PerspectiveCamera();
  /** `unseen` is left out of the reflection: furniture deep inside the house costs more than it shows. */
  render(r:T.WebGLRenderer,scene:T.Scene,eye:T.PerspectiveCamera,pools:Rect[],edge:number,moving=false,unseen:T.Object3D[]=[]){
    this.image.clear();
    if(eye.position.y<=waterHeight)return;
    eye.updateMatrixWorld();
    const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
    if(!pools.some(p=>frustum.intersectsBox(basin(p))))return;
    const previous=r.getRenderTarget(),hidden=unseen.filter(o=>o.visible);
    for(const o of hidden)o.visible=false;
    try{this.image.capture(r,scene,eye,this.camera,new T.Plane(new T.Vector3(0,1,0),-waterHeight),edge,moving);}
    finally{
      r.setRenderTarget(previous);
      for(const o of hidden)o.visible=true;
    }
  }
  clear(){this.image.clear();}
  get texture(){return this.image.uniforms.reflectedScene.value;}
  get view(){return this.image.uniforms.reflectedView.value;}
  dispose(){this.image.dispose();}
}
export class Reflections {
  readonly glass=new Reflection();
  private camera=new T.PerspectiveCamera();
  clear(){this.glass.clear();}
  render(r:T.WebGLRenderer,scene:T.Scene,eye:T.PerspectiveCamera,panes:Panes,edge:number,moving=false){
    // One plane covers all coplanar leaves even when a sliding panel moves.
    this.clear();
    eye.updateMatrixWorld();
    const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
    let best=0,facade:T.Plane|undefined;
    const center=new T.Vector3();
    for(const {bounds,normal,area} of panes){
      if(!frustum.intersectsBox(bounds))continue;
      bounds.getCenter(center);
      const plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,center);
      const score=area*Math.abs(plane.distanceToPoint(eye.position))/(1+center.distanceToSquared(eye.position))**1.5;
      if(score>best){facade=plane;best=score;}
    }
    const previous=r.getRenderTarget();
    try{
      if(facade)this.glass.capture(r,scene,eye,this.camera,facade,edge,moving);
    }finally{r.setRenderTarget(previous);}
  }
  dispose(){this.glass.dispose();}
}
