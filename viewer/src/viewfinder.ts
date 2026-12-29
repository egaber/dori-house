import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { Light } from './options';

/**
 * The live picture. Every frame draws the house once, at a fraction of the final size and
 * shifted by part of a pixel. The frames are added up at full size: while the visitor moves,
 * what was seen before is carried along to its new place, and when he stops the same samples
 * keep adding detail. So walking costs little, and standing still ends in a finer image than
 * one full-size frame. Moving and still frames use the same shaders and the same light.
 */

const vertexShader=/* glsl */`
varying vec2 vUv;
void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }
`;
const space=/* glsl */`
varying vec2 vUv;
uniform highp sampler2D depth;
uniform vec2 size;
uniform mat4 lens;
/** Distance along the line of sight, from the depth buffer. */
float reach(ivec2 p){ return lens[3][2]/(texelFetch(depth,clamp(p,ivec2(0),ivec2(size)-1),0).x*2.-1.+lens[2][2]); }
vec3 place(vec2 pixel){
  float z=reach(ivec2(pixel));
  return vec3((pixel/size*2.-1.+vec2(lens[2][0],lens[2][1]))/vec2(lens[0][0],lens[1][1])*z,-z);
}
`;
// Ambient occlusion straight from the depth of the picture itself (GTAO, Jimenez et al. 2016).
// It needs no second drawing of the house, and the pattern of rays turns in every frame.
const normal=/* glsl */`
vec3 facing(vec2 p,vec3 c){
  vec3 l=place(p-vec2(1.,0.)), r=place(p+vec2(1.,0.)), b=place(p-vec2(0.,1.)), t=place(p+vec2(0.,1.));
  // Take the side that belongs to the same surface.
  vec3 x=abs(l.z-c.z)<abs(r.z-c.z)?c-l:r-c, y=abs(b.z-c.z)<abs(t.z-c.z)?c-b:t-c;
  return normalize(cross(x,y));
}
`;
const relief=space+normal+/* glsl */`
void main(){
  vec2 pixel=floor(vUv*size)+.5;
  gl_FragColor=vec4(facing(pixel,place(pixel))*.5+.5,1.);
}
`;
const occlusion=space+normal+/* glsl */`
uniform float frame;
const float radius=.72, thickness=.48;
void main(){
  vec2 pixel=floor(vUv*size)+.5;
  vec3 p=place(pixel);
  float open=1.;
  if(-p.z<60.){
    vec3 n=facing(pixel,p), eye=normalize(-p);
    float noise=fract(52.982919*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))+.61803399*frame);
    float sum=0.;
    for(int i=0;i<2;i++){
      float a=(float(i)+noise)*1.5707963;
      vec3 ray=vec3(cos(a),sin(a),0.);
      vec3 side=normalize(cross(ray,eye)), along=cross(side,eye);
      // The surface as this slice cuts it, and the horizon to both sides of it.
      vec3 cut=n-side*dot(n,side);
      cut/=max(length(cut),1e-4);
      vec3 lean=cross(cut,side);
      vec2 horizon=vec2(dot(eye,lean),dot(eye,-lean));
      for(int j=0;j<4;j++){
        float t=pow((float(j)+.35+.65*fract(noise*7.13+float(i)*.5))/4.,1.55)*radius;
        for(int k=0;k<2;k++){
          vec3 q=p+ray*(k==0?t:-t);
          vec2 at=((q.xy*vec2(lens[0][0],lens[1][1])/-q.z)-vec2(lens[2][0],lens[2][1]))*.5+.5;
          vec3 d=place(floor(clamp(at,0.,1.)*size)+.5)-p;
          if(abs(d.z)>=thickness||dot(d,d)<1e-8)continue;
          float up=dot(eye,normalize(d)), trust=mix(1.,2./float(j+2),.97);
          if(k==0)horizon.x+=max(0.,(up-horizon.x)*trust);else horizon.y+=max(0.,(up-horizon.y)*trust);
        }
      }
      horizon=clamp(horizon,-1.,1.);
      vec2 s=sqrt(1.-horizon*horizon);
      sum+=dot(cut,along)*.5*(acos(horizon.y)-acos(horizon.x)+s.x*horizon.x-s.y*horizon.y)+dot(cut,eye)*.5*(2.-dot(horizon,horizon));
    }
    open=mix(pow(clamp(sum*.5,0.,1.),1.1),1.,smoothstep(40.,60.,-p.z));
  }
  gl_FragColor=vec4(open,-p.z,0.,1.);
}
`;
const smoothing=/* glsl */`
varying vec2 vUv;
uniform sampler2D shade;
uniform vec2 size;
void main(){
  ivec2 p=ivec2(vUv*size), edge=ivec2(size)-1;
  vec2 c=texelFetch(shade,p,0).rg;
  float sum=0., n=0.;
  for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){
    vec2 s=texelFetch(shade,clamp(p+ivec2(x,y),ivec2(0),edge),0).rg;
    float w=max(1e-3,1.-abs(s.g-c.g)*9./(.15+c.g*.12));
    sum+=s.r*w;n+=w;
  }
  gl_FragColor=vec4(sum/n,c.g,0.,1.);
}
`;
// Highlights can come out of a material negative or not as numbers at all. One such pixel
// would stay in the picture for good, since every frame builds on the ones before.
const drawn=/* glsl */`
uniform sampler2D view;
vec3 drawn(ivec2 p,float most){
  vec3 c=texelFetch(view,p,0).rgb;
  return mix(vec3(0.),min(c,vec3(most)),greaterThan(c,vec3(0.)));
}
`;
// A short-range gather between surfaces that face each other. The room probe and
// the field of sky still supply the light from outside the frame.
const bounce=space+drawn+/* glsl */`
uniform sampler2D normals;
uniform float frame;
void main(){
  vec2 pixel=floor(vUv*size)+.5;
  vec3 p=place(pixel), sum=vec3(0.);
  if(-p.z<35.){
    vec3 n=texelFetch(normals,ivec2(gl_FragCoord.xy),0).xyz*2.-1.;
    vec2 radius=min(1.1/max(.1,-p.z),.30)*vec2(lens[0][0],lens[1][1])*size;
    float phi=6.2831853*fract(.618*frame+52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    vec2 dir=vec2(cos(phi),sin(phi));
    for(int j=0;j<16;j++){
      float r=(float(j)+.5)/16.;
      vec2 at=pixel+dir*radius*(.012+r*r);
      dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
      if(any(lessThan(at,vec2(0.)))||any(greaterThanEqual(at,size)))continue;
      vec3 ray=place(floor(at)+.5)-p;
      float d=length(ray);
      if(d<.015||d>2.25)continue;
      ray/=d;
      vec3 other=texelFetch(normals,ivec2(at*.5),0).xyz*2.-1.;
      float facing=max(0.,dot(n,ray))*max(0.,dot(other,-ray));
      sum+=drawn(ivec2(at),2.5)*facing*(1.-smoothstep(.35,2.25,d));
    }
  }
  gl_FragColor=vec4(sum/16.,1.);
}
`;
// Colours are averaged as the eye will see them. One glint must not outweigh a whole wall.
const light=/* glsl */`
const vec3 luma=vec3(.2126,.7152,.0722);
vec3 squeeze(vec3 c){ return c/(1.+dot(c,luma)); }
vec3 expand(vec3 c){ return c/max(1e-3,1.-dot(c,luma)); }
`;
const gather=light+drawn+/* glsl */`
varying vec2 vUv;
uniform sampler2D past, shade, bounced;
uniform highp sampler2D depth;
uniform vec2 size, shift, full;
uniform mat4 before, lens, walked, body;
uniform float memory, gain, dark;
uniform bool figure;
uniform int phase;
uniform bool rich;
vec3 indirect;
float open;
vec3 lit(ivec2 p){
  vec3 c=drawn(p,60.);
  if(!rich)return squeeze(c*open);
  // Dark surfaces lose more light in a corner than bright ones, which hand it back and forth.
  vec3 reflectance=sqrt(min(c,vec3(1.)));
  return squeeze(c*mix(vec3(open*open),vec3(open),.40+reflectance*.55)+reflectance*indirect*.76);
}
vec3 tone(vec3 c){ return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); }
vec3 untone(vec3 c){ return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z); }
vec4 sharpest(vec2 uv){
  // Catmull-Rom in five reads. Plain interpolation would blur a little more in every frame.
  vec2 at=uv*full, mid=floor(at-.5)+.5, f=at-mid;
  vec2 w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w12=w1+w2;
  vec2 a=(mid-1.)/full, b=(mid+w2/w12)/full, c=(mid+2.)/full;
  vec4 sum=texture2D(past,vec2(b.x,a.y))*w12.x*w0.y+texture2D(past,vec2(a.x,b.y))*w0.x*w12.y+texture2D(past,b)*w12.x*w12.y+
    texture2D(past,vec2(c.x,b.y))*w3.x*w12.y+texture2D(past,vec2(b.x,c.y))*w12.x*w3.y;
  return sum/(w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y);
}
void main(){
  vec2 at=vUv*size-shift, base=clamp(floor(at),vec2(0.),size-1.), off=at-base-.5;
  ivec2 middle=ivec2(base), edge=ivec2(size)-1;
  open=1.;indirect=vec3(0.);
  float own=dark*clamp(texelFetch(view,middle,0).a,0.,1.);
  if(own>0.){
    // The occlusion is coarser than the picture. Read it on this side of every outline.
    float z=lens[3][2]/(texelFetch(depth,middle,0).x*2.-1.+lens[2][2]), n=1e-4;
    vec2 coarse=ceil(size*.5), g=(base+.5)*.5-.5, h=fract(g);
    float sum=1e-4;
    for(int i=0;i<4;i++){
      ivec2 o=ivec2(i&1,i>>1);
      ivec2 q=clamp(ivec2(floor(g))+o,ivec2(0),ivec2(coarse)-1);
      vec2 s=texelFetch(shade,q,0).rg;
      vec2 k=mix(1.-h,h,vec2(o));
      float w=(k.x*k.y+.02)*max(1e-3,1.-abs(s.g-z)*8./(.1+z*.12));
      sum+=s.r*w;n+=w;
      if(rich)indirect+=texelFetch(bounced,q,0).rgb*w;
    }
    own*=step(z,120.);
    open=mix(1.,sum/n,own);indirect*=own/n;
  }
  float zoom=full.x/size.x, narrow=phase==0?1.6:2.29*zoom*zoom, total=0., best=0., near=1.;
  vec3 sum=vec3(0.), mean=vec3(0.), square=vec3(0.);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    ivec2 q=clamp(middle+ivec2(i,j),ivec2(0),edge);
    vec3 c=lit(q), y=tone(c);
    vec2 d=vec2(i,j)-off;
    float w=exp(-narrow*dot(d,d));
    sum+=c*w;total+=w;best=max(best,w);
    mean+=y;square+=y*y;
    near=min(near,texelFetch(depth,q,0).x);
  }
  vec3 now=sum/max(total,1e-6), old=vec3(0.);
  float weight=0.;
  if(phase==2){
    // Nothing moves: add up, without second thoughts.
    vec4 h=texelFetch(past,ivec2(gl_FragCoord.xy),0);
    old=h.rgb;weight=min(h.a,memory);
  }else if(phase==1){
    vec4 here=vec4(vUv*2.-1.,near*2.-1.,1.), p=before*here;
    if(figure){
      // Somebody walks here. What he looked like a moment ago has come along with him.
      vec4 q=body*here;q/=q.w;
      if(q.y>.02&&q.y<2.05&&length(q.xz)<.72)p=walked*here;
    }
    vec2 uv=p.xy/p.w*.5+.5;
    if(all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
      vec4 h=sharpest(uv);
      mean/=9.;
      vec3 room=sqrt(max(vec3(0.),square/9.-mean*mean))*1.25+vec3(.004,.003,.003), y=tone(max(h.rgb,vec3(0.)))-mean, a=abs(y)/room;
      float beyond=max(a.x,max(a.y,a.z));
      // What cannot be here any more is pulled back to the colours around it.
      old=beyond>1.?untone(mean+y/beyond):h.rgb;
      float speed=length((uv-vUv)*full);
      weight=min(h.a,mix(memory,memory*.45,clamp(speed/40.,0.,1.)))/(1.+.25*max(0.,beyond-1.));
    }
  }
  float fresh=phase==0?.35:max(best,.02)*gain;
  // A corner of the picture that has just come into view needs a value at once.
  if(weight<=0.&&phase==1){
    vec3 wide=vec3(0.);float n=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 d=vec2(i,j)-off;float w=exp(-1.6*dot(d,d));
      wide+=lit(clamp(middle+ivec2(i,j),ivec2(0),edge))*w;n+=w;
    }
    now=wide/n;fresh=.35;
  }
  gl_FragColor=vec4((now*fresh+old*weight)/(fresh+weight),fresh+weight);
}
`;
// The smaller copies of the picture spread bright highlights. Their alpha channel boils the
// brightness of the whole frame, weighted to the centre, down to one meter reading.
const meter=light+/* glsl */`
varying vec2 vUv;
uniform sampler2D past;
uniform float middleGrey;
vec3 radiance(vec2 p){ return min(expand(max(texture2D(past,p).rgb,vec3(0.))),vec3(32.)); }
void main(){
  vec2 d=1./vec2(textureSize(past,0));
  vec3 rgb=.25*(radiance(vUv+d)+radiance(vUv-d)+radiance(vUv+vec2(d.x,-d.y))+radiance(vUv+vec2(-d.x,d.y)));
  float intensity=dot(rgb,luma), weight=1.-.8*smoothstep(.22,.68,length(vUv-.5));
  gl_FragColor=vec4(rgb*smoothstep(.85,2.4,intensity),weight*log2(max(.012,intensity)/middleGrey));
}
`;
const develop=light+/* glsl */`
varying vec2 vUv;
uniform sampler2D past, halo;
uniform float crisp;
uniform bool rich;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), edge=textureSize(past,0)-1;
  vec3 e=texelFetch(past,min(p,edge),0).rgb;
  vec3 b=texelFetch(past,clamp(p+ivec2(0,-1),ivec2(0),edge),0).rgb, d=texelFetch(past,clamp(p+ivec2(-1,0),ivec2(0),edge),0).rgb;
  vec3 f=texelFetch(past,clamp(p+ivec2(1,0),ivec2(0),edge),0).rgb, h=texelFetch(past,clamp(p+ivec2(0,1),ivec2(0),edge),0).rgb;
  // Sharpen as far as the neighbours allow without ringing (RCAS, AMD FidelityFX).
  vec3 low=min(min(b,d),min(f,h)), high=max(max(b,d),max(f,h));
  vec3 lo=min(low,e)/(4.*high+1e-4), hi=(1.-max(high,e))/(4.*low-4.);
  float lobe=max(-.1875,min(max(max(-lo.r,hi.r),max(max(-lo.g,hi.g),max(-lo.b,hi.b))),0.))*crisp;
  vec3 c=max(vec3(0.),(lobe*(b+d+f+h)+e)/(4.*lobe+1.));
  gl_FragColor=vec4(expand(c),1.);
  if(rich){
    vec3 glare=textureLod(halo,vUv,1.).rgb*.021+textureLod(halo,vUv,2.6).rgb*.015+textureLod(halo,vUv,4.).rgb*.012;
    float exposure=exp2(clamp(-textureLod(halo,vec2(.5),16.).a*.30,-.38,.40));
    vec2 off=vUv-.5;
    gl_FragColor.rgb=(gl_FragColor.rgb+glare)*exposure*(1.-.36*dot(off,off));
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // Break up the steps between two shades of a plain wall.
  gl_FragColor.rgb+=(fract(52.982919*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
}
`;

const halton=(i:number,b:number)=>{let f=1,r=0;for(;i>0;i=Math.floor(i/b)){f/=b;r+=f*(i%b);}return r;};
/** Offsets within a pixel that cover it evenly, whatever number of them is used. */
export const jitter=Array.from({length:32},(_,i):[number,number]=>[halton(i+1,2)-.5,halton(i+1,3)-.5]);
/** Samples after which another one no longer shows. */
export const enough=24;

export interface Shot {
  /** Side of the drawn frame relative to the finished picture, up to 1. */
  share:number;
  /** Something other than the camera moves: leaves, water, a door. */
  restless:boolean;
  /** Ambient occlusion, 0 to 1. */
  dark:number;
  /** Insane Reality: light passed on between surfaces, glare and a camera that meters the scene. */
  rich?:Light;
  /** A person who moves through the picture. */
  figure?:T.Object3D;
}
export class Viewfinder {
  private view:T.WebGLRenderTarget;
  private past=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}));
  private shade=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,format:T.RGFormat,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter}));
  /** Only Insane Reality uses these. They take up memory once it does. */
  private relief=new T.WebGLRenderTarget(1,1,{depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  private bounced=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  private halo=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  private quad=new FullScreenQuad();
  private passes:Record<'relief'|'occlusion'|'smoothing'|'bounce'|'gather'|'meter'|'develop',T.ShaderMaterial>;
  private last=new T.Matrix4();
  private now=new T.Matrix4();
  private back=new T.Matrix4();
  private stood=new T.Matrix4();
  private lastFigure?:T.Object3D;
  private frame=0;
  private started=false;
  /** Samples of the current, motionless picture. */
  calm=0;
  constructor(private renderer:T.WebGLRenderer){
    const depthTexture=new T.DepthTexture(1,1);
    this.view=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
    const size={value:new T.Vector2()},depth={value:depthTexture},lens={value:new T.Matrix4()};
    const make=(name:string,fragmentShader:string,uniforms:Record<string,T.IUniform>)=>new T.ShaderMaterial({name,vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false});
    const frame={value:0},halo={value:this.halo.texture},rich={value:false},past={value:null as T.Texture|null},view={value:this.view.texture};
    this.passes={
      relief:make('Relief',relief,{depth,size,lens}),
      occlusion:make('Occlusion',occlusion,{depth,size,lens,frame}),
      bounce:make('Bounced light',bounce,{depth,size,lens,frame,view,normals:{value:this.relief.texture}}),
      smoothing:make('Smooth occlusion',smoothing,{shade:{value:this.shade[0].texture},size:{value:new T.Vector2()}}),
      gather:make('Gather samples',gather,{view,past,shade:{value:this.shade[1].texture},bounced:{value:this.bounced.texture},depth,size,lens,rich,
        shift:{value:new T.Vector2()},full:{value:new T.Vector2()},before:{value:new T.Matrix4()},walked:{value:new T.Matrix4()},body:{value:new T.Matrix4()},figure:{value:false},memory:{value:9},gain:{value:1},dark:{value:0},phase:{value:0}}),
      meter:make('Meter',meter,{past,middleGrey:{value:.31}}),
      develop:make('Develop',develop,{past,halo,rich,crisp:{value:.5}}),
    };
  }
  /** Where materials will be drawn, for compiling them ahead of time. */
  get target(){return this.view;}
  size(w:number,h:number){
    w=Math.max(1,Math.floor(w));h=Math.max(1,Math.floor(h));
    if(w===this.view.width&&h===this.view.height)return;
    this.view.setSize(w,h);
    for(const t of this.past)t.setSize(w,h);
    for(const t of [...this.shade,this.relief,this.bounced])t.setSize(Math.ceil(w/2),Math.ceil(h/2));
    this.halo.setSize(Math.ceil(w/4),Math.ceil(h/4));
    this.cut();
  }
  /** The next frame shows another place. Nothing of the last one can be kept. */
  cut(){this.started=false;this.calm=0;}
  private run(pass:T.ShaderMaterial,target:T.WebGLRenderTarget|null){
    this.quad.material=pass;this.renderer.setRenderTarget(target);this.quad.render(this.renderer);
  }
  /** Take one more sample and show the result. */
  draw(scene:T.Scene,camera:T.PerspectiveCamera,{share,restless,dark,rich,figure}:Shot){
    const {view,past,shade,relief,bounced,halo,passes,renderer:r}=this,{gather,develop}=passes,{width:W,height:H}=view;
    // Whole pairs of pixels, so that the coarser occlusion fits.
    const w=Math.min(W,Math.max(2,Math.round(W*share/2)*2)),h=Math.min(H,Math.max(2,Math.round(H*share/2)*2));
    const {projectionMatrix:p,projectionMatrixInverse:inverse}=camera,x=p.elements[8],y=p.elements[9];
    if(camera.parent===null)camera.updateMatrixWorld();
    this.now.multiplyMatrices(p,camera.matrixWorldInverse);
    const still=this.started&&!restless&&this.now.equals(this.last);
    this.calm=still?this.calm+1:0;
    // The samples of a motionless picture are always the same ones, so the same view always ends in the same picture.
    const turn=still?this.calm:this.started?++this.frame:0,[dx,dy]=jitter[turn%jitter.length];
    const g=gather.uniforms;
    g.phase.value=!this.started?0:still?2:1;
    // The first motionless sample outweighs the blur of the walk that ended here, and the later ones wear it away.
    g.memory.value=still?(this.calm===1?1.2:1e3):9;
    g.gain.value=still?1+this.calm/8:1;
    g.before.value.multiplyMatrices(this.last,this.back.copy(this.now).invert());
    g.figure.value=!!figure&&figure===this.lastFigure;
    if(figure){
      g.body.value.copy(figure.matrixWorld).invert().multiply(this.back);
      g.walked.value.multiplyMatrices(this.last,this.stood).multiply(g.body.value);
      this.stood.copy(figure.matrixWorld);
    }
    this.lastFigure=figure;
    this.last.copy(this.now);
    p.elements[8]=x+2*dx/w;p.elements[9]=y+2*dy/h;inverse.copy(p).invert();
    const auto=r.autoClear;
    try{
      view.viewport.set(0,0,w,h);
      r.setRenderTarget(view);r.render(scene,camera);
      r.autoClear=false;
      g.size.value.set(w,h);g.shift.value.set(dx,dy);g.full.value.set(W,H);g.lens.value.copy(p);g.dark.value=dark;
      g.rich.value=!!rich;
      if(dark>0){
        const half=[Math.ceil(w/2),Math.ceil(h/2)] as const;
        for(const t of [...shade,relief,bounced])t.viewport.set(0,0,...half);
        passes.occlusion.uniforms.frame.value=turn%64;
        passes.smoothing.uniforms.size.value.set(...half);
        this.run(passes.occlusion,shade[0]);this.run(passes.smoothing,shade[1]);
        if(rich){this.run(passes.relief,relief);this.run(passes.bounce,bounced);}
      }
      g.past.value=past[0].texture;
      this.run(gather,past[1]);past.reverse();
      this.started=true;
      g.past.value=past[0].texture;
      if(rich){
        passes.meter.uniforms.middleGrey.value=rich==='night'?.056:rich==='late'?.23:.31;
        this.run(passes.meter,halo);
      }
      develop.uniforms.crisp.value=still?.35:.55;
      this.run(develop,null);
    }finally{
      r.autoClear=auto;p.elements[8]=x;p.elements[9]=y;inverse.copy(p).invert();
    }
  }
  dispose(){
    this.view.depthTexture?.dispose();
    for(const t of [this.view,...this.past,...this.shade,this.relief,this.bounced,this.halo])t.dispose();
    for(const m of Object.values(this.passes))m.dispose();
    this.quad.dispose();
  }
}
