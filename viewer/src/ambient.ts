import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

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
  constructor(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera){
    // The normal override ignores alpha maps. Don't turn the gaps between
    // branches and rooftops into solid rectangles in the occlusion pass.
    scene.traverse(o=>{if(o instanceof T.Mesh&&!Array.isArray(o.material)&&(o.material.transparent||o.material.alphaTest>0))o.layers.set(1);});
    camera.layers.enable(1);
    const rt=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:Math.min(2,renderer.capabilities.maxSamples)});
    this.composer=new EffectComposer(renderer,rt);
    this.ao=new SolidAO(scene,camera,1,1);
    this.ao.updateGtaoMaterial({radius:.72,thickness:.48,distanceExponent:1.55,distanceFallOff:.97,scale:1.1,samples:12,screenSpaceRadius:false});
    this.ao.updatePdMaterial({radius:4,rings:2,samples:8});this.ao.blendIntensity=.91;
    this.composer.addPass(new RenderPass(scene,camera));this.composer.addPass(this.ao);this.composer.addPass(this.out);
  }
  size(w:number,h:number,ratio:number){
    this.composer.setPixelRatio(ratio);this.composer.setSize(w,h);this.ao.setSize(Math.max(1,Math.floor(w*ratio*.62)),Math.max(1,Math.floor(h*ratio*.62)));
  }
  render(){this.composer.render();}
  dispose(){this.out.dispose();this.ao.dispose();this.composer.dispose();}
}
