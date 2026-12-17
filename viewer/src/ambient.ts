import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { separateGlass } from './glassLayer';
import { RealityFilm } from './realityFilm';
import type { Light } from './options';

const jitter=[[0,0],[.375,.125],[-.125,.375],[-.375,-.125],[.125,-.375]];

class SolidAO extends GTAOPass {
  override render(r:T.WebGLRenderer,w:T.WebGLRenderTarget,b:T.WebGLRenderTarget,dt:number,mask:boolean){
    const layers=this.camera.layers.mask,background=this.scene.background;
    this.camera.layers.set(0);this.scene.background=null;
    try {super.render(r,w,b,dt,mask);} finally {this.camera.layers.mask=layers;this.scene.background=background;}
  }
}
export class ArchitecturalLight {
  private composer:EffectComposer;
  private ao:SolidAO;
  private out=new OutputPass();
  private film?:RealityFilm;
  constructor(renderer:T.WebGLRenderer,scene:T.Scene,private camera:T.PerspectiveCamera){
    separateGlass(scene);
    camera.layers.enable(1);
    const rt=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:Math.min(2,renderer.capabilities.maxSamples)});
    this.composer=new EffectComposer(renderer,rt);
    this.ao=new SolidAO(scene,camera,1,1);
    this.ao.updateGtaoMaterial({radius:.72,thickness:.48,distanceExponent:1.55,distanceFallOff:.97,scale:1.1,samples:12,screenSpaceRadius:false});
    this.ao.updatePdMaterial({radius:4,rings:2,samples:8});this.ao.blendIntensity=.91;
    this.composer.addPass(new RenderPass(scene,camera));this.composer.addPass(this.ao);this.composer.addPass(this.out);
  }
  reality(enabled:boolean){
    if(!!this.film===enabled)return;
    this.composer.removePass(this.film??this.out);
    this.film?.dispose();
    this.film=enabled?new RealityFilm(this.camera,this.ao):undefined;
    // Off still builds the normal, depth and denoised AO textures. Let the
    // film combine those with the original HDR color instead of applying AO twice.
    this.ao.output=enabled?GTAOPass.OUTPUT.Off:GTAOPass.OUTPUT.Default;
    this.ao.needsSwap=!enabled;
    this.ao.enabled=true;
    this.composer.addPass(this.film??this.out);
  }
  size(w:number,h:number,ratio:number){
    const scale=ratio*(this.film?.82:.62);
    this.composer.setPixelRatio(ratio);this.composer.setSize(w,h);this.ao.setSize(Math.max(1,Math.floor(w*scale)),Math.max(1,Math.floor(h*scale)));
  }
  prime(renderer:T.WebGLRenderer,scene:T.Scene,fast:boolean){
    // Submit the visible materials together before the first cubemap draw
    // waits on any one program. Offscreen and display shaders differ.
    const batch=new T.Group(),seen=new Set<T.Material>();
    scene.traverseVisible(o=>{
      if(!(o instanceof T.Mesh))return;
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(seen.has(m))continue;
        seen.add(m);batch.add(new T.Mesh(o.geometry,m));
      }
    });
    const previous=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(fast?null:this.composer.readBuffer);
      return renderer.compileAsync(batch,this.camera,scene);
    }finally{renderer.setRenderTarget(previous);}
  }
  get samples(){return this.film?jitter.length:1;}
  render(light:Light,sample:number,moving:boolean){
    if(!this.film){this.composer.render();return;}
    this.ao.enabled=!moving;
    this.film.light(light);this.film.frame.value=sample;this.film.moving.value=moving;
    const {projectionMatrix:p,projectionMatrixInverse:inverse}=this.camera;
    const {width,height}=this.composer.readBuffer,[dx,dy]=jitter[sample],x=p.elements[8],y=p.elements[9];
    p.elements[8]=x+2*dx/width;p.elements[9]=y+2*dy/height;
    inverse.copy(p).invert();
    try{this.composer.render();}
    finally{
      p.elements[8]=x;p.elements[9]=y;inverse.copy(p).invert();
    }
  }
  dispose(){this.film?.dispose();this.out.dispose();this.ao.dispose();this.composer.dispose();}
}
