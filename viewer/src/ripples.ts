import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { random } from './materials';

/** Side of the periodic water patch in metres. Every wave fits it a whole number of times. */
export const rippleTile=2.56;
const waveCount=44,gravity=9.81,tension=7.3e-5;

// A light breeze over a small basin: short waves from every side, a few longer
// swells, all moving at the speed real water waves of that length have.
function spectrum(){
  const r=random(6151),waves:T.Vector4[]=[],heights:number[]=[];
  let energy=0;
  for(let i=0;i<waveCount;i++){
    const reach=2.6+21*(i/waveCount)**1.35,angle=i*2.39996+(r()-.5)*.9;
    const nx=Math.round(Math.cos(angle)*reach)||1,ny=Math.round(Math.sin(angle)*reach);
    const kx=nx*2*Math.PI/rippleTile,ky=ny*2*Math.PI/rippleTile,k=Math.hypot(kx,ky);
    const facing=.72+.28*Math.cos(Math.atan2(ky,kx)-.7);
    const height=facing*(.6+.8*r())/(k**1.55);
    waves.push(new T.Vector4(kx,ky,Math.sqrt(gravity*k+tension*k**3)*.80,r()*2*Math.PI));heights.push(height);
    energy+=(k*height)**2/2;
  }
  // Root-mean-square slope of about 3.6°, a calm pool with a little wind.
  const scale=.063/Math.sqrt(energy);
  return {waves,heights:heights.map(h=>h*scale)};
}

const quad=/* glsl */`
varying vec2 vUv;
void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }
`;
const waveField=/* glsl */`
varying vec2 vUv;
uniform vec4 waves[${waveCount}];
uniform float heights[${waveCount}];
uniform float time;
uniform float strength;
void main(){
  vec2 p=vUv*${rippleTile.toFixed(2)},slope=vec2(0.);
  float height=0.;
  for(int i=0;i<${waveCount};i++){
    vec4 w=waves[i];
    float a=dot(w.xy,p)-w.z*time+w.w;
    height+=heights[i]*cos(a);
    slope-=heights[i]*sin(a)*w.xy;
  }
  slope*=strength;
  gl_FragColor=vec4(slope,height*strength,dot(slope,slope));
}
`;
// Sunlight through a flat patch of surface lands on a bent patch of floor. The
// ratio of the two areas is its brightness, and overlapping folds add up.
const causticVertex=/* glsl */`
uniform sampler2D ripples;
uniform float bend;
varying vec2 before;
void main(){
  before=position.xy;
  vec2 after=before+textureLod(ripples,before,0.).xy*bend/${rippleTile.toFixed(2)};
  gl_Position=vec4(after*2.-1.,0.,1.);
}
`;
const causticFragment=/* glsl */`
uniform float pixels;
uniform vec2 channel;
varying vec2 before;
void main(){
  vec2 a=dFdx(before),b=dFdy(before);
  gl_FragColor=vec4(channel*min(9.,abs(a.x*b.y-a.y*b.x)*pixels*pixels),0.,1.);
}
`;

export class Ripples {
  private field=new T.WebGLRenderTarget(256,256,{type:T.HalfFloatType,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,
    minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,depthBuffer:false,anisotropy:4});
  private light=new T.WebGLRenderTarget(512,512,{type:T.HalfFloatType,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,
    minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,depthBuffer:false,anisotropy:4});
  private wave:T.ShaderMaterial;
  private caustic:T.ShaderMaterial;
  private pass:FullScreenQuad;
  private sheet:T.Mesh;
  private scene=new T.Scene();
  private camera=new T.Camera();
  readonly slopes=this.field.texture;
  readonly caustics=this.light.texture;
  constructor(strength:{value:number}){
    const {waves,heights}=spectrum();
    this.wave=new T.ShaderMaterial({vertexShader:quad,fragmentShader:waveField,depthTest:false,depthWrite:false,
      uniforms:{waves:{value:waves},heights:{value:heights},time:{value:0},strength}});
    this.pass=new FullScreenQuad(this.wave);
    this.caustic=new T.ShaderMaterial({vertexShader:causticVertex,fragmentShader:causticFragment,depthTest:false,depthWrite:false,
      side:T.DoubleSide,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,
      uniforms:{ripples:{value:this.field.texture},bend:{value:0},pixels:{value:512},channel:{value:new T.Vector2()}}});
    // The margin carries light in from the neighbouring repeats of the patch.
    const sheet=new T.PlaneGeometry(1.24,1.24,176,176);sheet.translate(.5,.5,0);
    this.sheet=new T.Mesh(sheet,this.caustic);this.sheet.frustumCulled=false;this.scene.add(this.sheet);
  }
  static supported(r:T.WebGLRenderer){
    return r.extensions.has('EXT_color_buffer_float')||r.extensions.has('EXT_color_buffer_half_float');
  }
  update(r:T.WebGLRenderer,time:number){
    const target=r.getRenderTarget(),auto=r.autoClear,shadows=r.shadowMap.autoUpdate,needs=r.shadowMap.needsUpdate;
    const color=r.getClearColor(new T.Color()),alpha=r.getClearAlpha();
    r.shadowMap.autoUpdate=r.shadowMap.needsUpdate=false;
    try{
      this.wave.uniforms.time.value=time;
      r.setRenderTarget(this.field);this.pass.render(r);
      r.setRenderTarget(this.light);r.setClearColor(0,1);r.clear(true,false,false);r.autoClear=false;
      // Red: the pool floor. Green: the shallow treads, where the light has hardly focused.
      for(const [bend,x,y] of [[.33,1,0],[.115,0,1]] as const){
        this.caustic.uniforms.bend.value=bend;this.caustic.uniforms.channel.value.set(x,y);
        r.render(this.scene,this.camera);
      }
    }finally{
      r.autoClear=auto;r.setClearColor(color,alpha);
      r.shadowMap.autoUpdate=shadows;r.shadowMap.needsUpdate=needs;
      r.setRenderTarget(target);
    }
  }
  dispose(){
    this.field.dispose();this.light.dispose();this.wave.dispose();this.caustic.dispose();this.pass.dispose();this.sheet.geometry.dispose();
  }
}
