import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import type { Light } from './options';

const vertexShader=/* glsl */`
varying vec2 vUv;
void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }
`;
const hdr=/* glsl */`
varying vec2 vUv;
uniform sampler2D image;
vec3 radiance(vec2 p){
  vec3 c=textureLod(image,p,0.).rgb;
  // Reject negative and non-finite highlights before building the mip chain.
  return mix(vec3(0.),min(c,vec3(32.)),greaterThan(c,vec3(0.)));
}
`;
// The RGB mip pyramid spreads bright highlights. Its alpha channel reduces
// centre-weighted log luminance to one meter reading without a CPU readback.
const meter=hdr+/* glsl */`
uniform float middleGrey;
void main(){
  vec2 dp=1./vec2(textureSize(image,0));
  vec3 rgb=.25*(radiance(vUv+dp)+radiance(vUv-dp)+radiance(vUv+vec2(dp.x,-dp.y))+radiance(vUv+vec2(-dp.x,dp.y)));
  float intensity=dot(rgb,vec3(.2126,.7152,.0722));
  float weight=1.-.8*smoothstep(.22,.68,length(vUv-.5));
  gl_FragColor=vec4(rgb*smoothstep(.85,2.4,intensity),weight*log2(max(.012,intensity)/middleGrey));
}
`;
const geometry=/* glsl */`
uniform sampler2D depth;
uniform mat4 inverseLens;
vec3 viewPoint(vec2 uv){
  vec4 p=inverseLens*vec4(vec3(uv,textureLod(depth,uv,0.).x)*2.-1.,1.);
  return p.xyz/p.w;
}
`;
// A short-range gather between mutually facing surfaces. The room probe
// and the sky field still supply light from outside the frame.
const bounce=hdr+geometry+/* glsl */`
uniform sampler2D normals;
uniform float frame;
void main(){
  vec3 p=viewPoint(vUv);
  vec3 sum=vec3(0.);
  if(-p.z<35.){
    vec3 n=texture2D(normals,vUv).xyz*2.-1.;
    vec2 radius=min(1.1/max(.1,-p.z),.30)/vec2(inverseLens[0][0],inverseLens[1][1]);
    float phi=6.2831853*fract(.618*frame+52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    vec2 dir=vec2(cos(phi),sin(phi));
    for(int j=0;j<16;j++){
      float r=(float(j)+.5)/16.;
      vec2 uv=vUv+dir*radius*(.012+r*r);
      dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
      if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))continue;
      vec3 ray=viewPoint(uv)-p;
      float d=length(ray);
      if(d<.015||d>2.25)continue;
      ray/=d;
      vec3 other=textureLod(normals,uv,0.).xyz*2.-1.;
      float facing=max(0.,dot(n,ray))*max(0.,dot(other,-ray));
      sum+=min(radiance(uv),vec3(2.5))*facing*(1.-smoothstep(.35,2.25,d));
    }
  }
  gl_FragColor=vec4(sum/16.,-p.z);
}
`;
const develop=hdr+geometry+/* glsl */`
uniform sampler2D occlusion, indirect, halo;
uniform float frame;
uniform bool moving;
void main(){
  vec3 color=radiance(vUv);
  if(!moving){
    float z=-viewPoint(vUv).z;
    float ao=clamp(texture2D(occlusion,vUv).r,0.,1.);
    vec2 dp=.5/vec2(textureSize(indirect,0));
    vec3 sum=vec3(0.);
    float norm=.05;
    for(int i=0;i<4;i++){
      vec2 uv=vUv+dp*vec2(i<2?-1.:1.,i%2==0?-1.:1.);
      vec4 light=texture2D(indirect,uv);
      float w=exp2(-abs(light.a-z)*24./max(1.,z*.5));
      sum+=light.rgb*w;
      norm+=w;
    }
    vec3 reflectance=sqrt(min(color,vec3(1.)));
    color*=mix(vec3(ao*ao),vec3(ao),.40+reflectance*.55);
    color+=reflectance*sum/norm*.76;
  }
  vec3 glare=textureLod(halo,vUv,1.).rgb*.021+textureLod(halo,vUv,2.6).rgb*.015+textureLod(halo,vUv,4.).rgb*.012;
  float ev=textureLod(halo,vec2(.5),16.).a;
  float exposure=exp2(clamp(-ev*.30,-.38,.40));
  vec2 offset=vUv-.5;
  color=(color+glare)*exposure*(1.-.36*dot(offset,offset));
  gl_FragColor=vec4(color,1./(frame+1.));
}
`;
function target(){
  return new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType});
}
export class RealityFilm extends OutputPass {
  private halo=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  private indirect=target();
  private accumulation=target();
  private image=new T.Uniform<T.Texture|null>(null);
  private depth=new T.Uniform<T.DepthTexture|null>(null);
  private middleGrey=new T.Uniform(.31);
  private metering:T.ShaderMaterial;
  private lighting:T.ShaderMaterial;
  private combine:T.ShaderMaterial;
  private quad=new FullScreenQuad();
  readonly frame=new T.Uniform(0);
  readonly moving=new T.Uniform(false);
  constructor(camera:T.PerspectiveCamera,private ao:GTAOPass){
    super();
    const base={vertexShader,depthTest:false,depthWrite:false};
    const scene={image:this.image,depth:this.depth,inverseLens:{value:camera.projectionMatrixInverse},frame:this.frame};
    this.metering=new T.ShaderMaterial({...base,fragmentShader:meter,uniforms:{image:this.image,middleGrey:this.middleGrey}});
    this.lighting=new T.ShaderMaterial({...base,fragmentShader:bounce,uniforms:{...scene,normals:{value:ao.normalTexture}}});
    this.combine=new T.ShaderMaterial({...base,fragmentShader:develop,uniforms:{
      ...scene,moving:this.moving,halo:{value:this.halo.texture},indirect:{value:this.indirect.texture},occlusion:{value:ao.gtaoMap},
    },transparent:true});
  }
  light(preset:Light){this.middleGrey.value=preset==='night'?.056:preset==='late'?.23:.31;}
  override setSize(w:number,h:number){
    this.halo.setSize(Math.max(1,Math.floor(w/4)),Math.max(1,Math.floor(h/4)));
    this.indirect.setSize(Math.max(1,Math.floor(w/2)),Math.max(1,Math.floor(h/2)));
    this.accumulation.setSize(Math.floor(w),Math.floor(h));
  }
  override render(r:T.WebGLRenderer,w:T.WebGLRenderTarget,b:T.WebGLRenderTarget,dt:number,mask:boolean){
    this.image.value=b.texture;
    // During motion AO is skipped. Binding its depth texture after a resize
    // would allocate immutable storage at the previous viewport size.
    this.depth.value=this.moving.value?null:this.ao.depthTexture;
    this.quad.material=this.metering;r.setRenderTarget(this.halo);this.quad.render(r);
    if(!this.moving.value){
      this.quad.material=this.lighting;r.setRenderTarget(this.indirect);this.quad.render(r);
    }
    const clear=r.autoClear;
    // Average linear radiance, never tone-mapped pixels. Sample zero replaces
    // the entire history, including on the first frame of a move or edit.
    r.autoClear=this.frame.value===0;
    try{
      this.quad.material=this.combine;r.setRenderTarget(this.accumulation);this.quad.render(r);
    }finally{r.autoClear=clear;}
    super.render(r,w,this.accumulation,dt,mask);
  }
  override dispose(){
    this.quad.dispose();this.metering.dispose();this.lighting.dispose();this.combine.dispose();
    this.halo.dispose();this.indirect.dispose();this.accumulation.dispose();super.dispose();
  }
}
