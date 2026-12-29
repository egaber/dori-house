import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { centralHearth,tvTop } from './centralDesign';
import { withFurniture } from './furniture';
import { withFitOut } from './gardenDesign';
import { mediaSize,screenFit } from './media';
import { placedPoint,screenHeight,wallTvCenter,type Id,type Item,type Level } from './plan';
import type { SeatDesign } from './seats';
import { live } from './stage';

/** A television that can be switched on: the middle of its glass in the world, and the way it faces. */
export interface Screen {key:string;id:Id;at:T.Vector3;yaw:number;w:number;h:number}

const base=.83;
function screenOf(l:Level,i:Item,ceiling:number):Omit<Screen,'key'|'id'>{
  const wall=i.k==='wallTv',scale=i.editScale??1,width=wall?i.w:mediaSize(i.w).tv,height=screenHeight(width);
  const face=wall?i.d/2:-i.d/2+.056,bottom=wall?wallTvCenter-height/2:i.style===1?screenFit(i.w,ceiling).bottom:base;
  // The picture lies a hair in front of the dark glass.
  const [x,y]=placedPoint(i,0,face-.0485);
  return {at:new T.Vector3(x+l.offset[0],l.ffl+(bottom+height/2+.0015)*scale,-y-l.offset[1]),yaw:i.a*Math.PI/180,w:(width-.034)*scale,h:(height-.037)*scale};
}
export function screensIn(rooms:Record<Id,Level>,d:SeatDesign&{centralTv?:boolean;tvHeight?:number}):Screen[]{
  const out:Screen[]=[];
  for(const l of Object.values(rooms)){
    const add=(i:Item,ceiling=l.clear)=>{
      if(!i.deleted)out.push({key:`${l.id}-${out.length}`,id:l.id,...screenOf(l,i,ceiling)});
    };
    for(const i of withFitOut(l,d,withFurniture(l,d)))if((i.k==='media'||i.k==='wallTv')&&i!==centralHearth)add(i);
    if(l.central&&d.centralTv)add(centralHearth,tvTop(l,d.tvHeight));
  }
  return out;
}

const vertexShader=/* glsl */`
varying vec2 vUv;
void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
`;
// A film of places that do not exist, computed as it plays: a coast at dusk, hills in the mist
// and a town by night, each about fifteen seconds long.
const film=/* glsl */`
uniform float time;
float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return s; }
vec3 coast(vec2 p,float t){
  float line=.44, up=(p.y-line)/(1.-line);
  vec2 sun=vec2(.62+.01*t,.56);
  float glow=length((p-sun)*vec2(1.78,1.));
  vec3 sky=mix(vec3(1.,.52,.22),vec3(.16,.27,.50),smoothstep(0.,.95,up));
  sky+=vec3(1.,.62,.28)*exp(-7.*glow)*.9;
  float cloud=smoothstep(.46,.78,fbm(vec2(p.x*2.3+t*.018,p.y*7.)));
  sky=mix(sky,mix(vec3(1.,.55,.36),vec3(.52,.42,.55),up),cloud*.62*smoothstep(0.,.18,up));
  sky=mix(sky,vec3(1.,.93,.74),smoothstep(.052,.047,glow));
  float d=max(.004,line-p.y);
  vec2 w=vec2((p.x-.5)/d*.35+t*.05,.42/d);
  float wave=fbm(w*vec2(1.,2.6)+vec2(0.,t*.55));
  vec3 sea=mix(vec3(.05,.17,.24),vec3(.80,.46,.27),clamp(.20+.9*(wave-.42)+.12/(d+.35),0.,1.)*.75);
  float path=exp(-abs(p.x-sun.x+.08*(wave-.5))*(9.-12.*d));
  sea+=vec3(1.,.66,.34)*path*smoothstep(.44,.72,wave)*1.25;
  float surf=.115+.018*sin(t*.55)+.025*fbm(vec2(p.x*7.,t*.22)), foam=smoothstep(.014,0.,abs(p.y-surf))+.5*smoothstep(.030,0.,abs(p.y-surf-.03));
  vec3 sand=vec3(.46,.33,.24)*(.72+.35*fbm(p*vec2(60.,90.)))+vec3(.32,.17,.08)*smoothstep(.10,0.,surf-p.y);
  vec3 c=p.y>line?sky:mix(sea,sand,smoothstep(.006,-.006,p.y-surf));
  if(p.y<line)c=mix(c,vec3(1.,.90,.82),clamp(foam*(.4+.9*noise(vec2(p.x*46.,t*1.4))),0.,.85));
  for(int i=0;i<4;i++){
    float k=float(i); vec2 b=(p-vec2(fract(.09*k+.021*t+.17*k*k),.73+.035*sin(k*2.+t*.4)))*vec2(1.78,1.)*(48.+9.*k);
    c=mix(c,vec3(.10,.09,.13),smoothstep(.16,.02,abs(b.y+abs(b.x)*(.30+.32*sin(t*6.+k*1.9))-.18*abs(b.x)*abs(b.x)))*step(abs(b.x),1.));
  }
  return c;
}
vec3 hills(vec2 p,float t){
  vec3 c=mix(vec3(.93,.86,.74),vec3(.36,.56,.74),smoothstep(.40,1.,p.y));
  c+=vec3(1.,.72,.42)*exp(-6.*length((p-vec2(.27,.66))*vec2(1.78,1.)))*.55;
  c=mix(c,vec3(1.,.97,.93),.65*smoothstep(.50,.80,fbm(vec2(p.x*3.1-t*.014,p.y*6.5)))*smoothstep(.55,.8,p.y));
  for(int i=0;i<6;i++){
    float k=float(i), x=p.x*(1.1+k*.42)+t*(.004+.005*k)+k*7.3;
    float ridge=.66-.095*k+.17*(fbm(vec2(x*1.8,k*3.1))-.5)+.014*k*(noise(vec2(x*42.,k))-.5);
    vec3 far=vec3(.62,.70,.76), near=vec3(.07,.17,.10);
    vec3 land=mix(far,near,k/5.)*(.82+.36*fbm(vec2(x*16.,p.y*30.)));
    float mist=smoothstep(.0,.16,ridge-p.y);
    land=mix(land,vec3(.90,.87,.80),(1.-k/6.)*.55*mist*(.5+.5*fbm(vec2(x*2.6-t*.05,p.y*5.))));
    c=mix(c,land,smoothstep(.0035,-.0035,p.y-ridge));
  }
  return c;
}
vec3 town(vec2 p,float t){
  vec3 c=mix(vec3(.34,.17,.24),vec3(.025,.035,.085),smoothstep(.30,.95,p.y));
  c+=vec3(.9,.92,1.)*step(.9975,hash(floor(p*vec2(320.,180.))))*smoothstep(.55,.9,p.y)*(.5+.5*sin(t*2.+p.x*90.));
  float water=.26; bool wet=p.y<water;
  vec2 q=wet?vec2(p.x+.006*sin(p.y*240.+t*2.2)*(water-p.y)*9.,2.*water-p.y):p;
  vec3 seen=c;
  for(int i=0;i<3;i++){
    float k=float(i), x=q.x*(9.+4.*k)+t*(.05+.05*k)+k*31., id=floor(x), h=water+.10+(.44-.11*k)*hash(vec2(id,k+3.))*(.55+.45*noise(vec2(id*.21,k)));
    vec2 cell=vec2(fract(x),(q.y-water)*(62.-9.*k));
    float gap=step(.05,cell.x)*step(cell.x,.95);
    if(q.y<h&&gap>0.){
      vec2 g=vec2(floor(cell.x*6.),floor(cell.y)), f=vec2(fract(cell.x*6.),fract(cell.y));
      float on=step(.56,hash(g+id*13.1+k*5.))*step(.18,f.x)*step(f.x,.82)*step(.24,f.y)*step(f.y,.80);
      on*=.72+.28*sin(t*.3+hash(g+id)*40.);
      vec3 lamp=mix(vec3(1.,.70,.36),vec3(.62,.80,1.),step(.74,hash(vec2(id,k))));
      seen=mix(vec3(.05,.05,.10),vec3(.018,.02,.038),k/2.)+lamp*on*(.42+.30*k);
    }
  }
  if(wet){seen=seen*.52+vec3(.02,.03,.06);seen*=.8+.4*noise(vec2(p.x*22.,p.y*160.+t*1.6));}
  float road=smoothstep(.006,.001,abs(p.y-water-.008));
  seen+=road*(vec3(1.,.86,.62)*smoothstep(.75,.98,noise(vec2(p.x*34.-t*3.,1.)))+vec3(1.,.16,.10)*smoothstep(.78,.98,noise(vec2(p.x*34.+t*2.4,7.))));
  return seen;
}
vec3 show(vec2 uv){
  float each=15., s=time/each, n=mod(floor(s),3.), t=fract(s)*each, u=t+40.;
  // Each shot moves slowly in or across.
  vec2 p=(uv-.5)*(1.-.0045*t)+.5+vec2(.0016*(t-7.5),0.);
  vec3 c=n<.5?coast(p,u):n<1.5?hills(p,u):town(p,u);
  return max(c,0.)*smoothstep(0.,.7,t)*smoothstep(each,each-.7,t);
}
`;
const picture=film+/* glsl */`
varying vec2 vUv;
uniform float bright;
void main(){
  vec3 c=show(vUv);
  c=pow(c,vec3(1.75))*bright;
  vec2 e=min(vUv,1.-vUv)*vec2(1.78,1.);
  gl_FragColor=vec4(c*smoothstep(0.,.004,min(e.x,e.y)),1.);
}
`;
/** The average colour of the three places, which is what the room sees of the film. */
const casts=[new T.Color(.62,.36,.22),new T.Color(.52,.56,.50),new T.Color(.17,.13,.17)];

/** All pictures come from one film, so two televisions show the same programme. */
export class Televisions {
  readonly group=new T.Group();
  readonly glow=new T.Color();
  private lit=new Set<string>();
  private made=new Map<string,T.Mesh>();
  private time={value:0};
  private material=new T.ShaderMaterial({name:'Television picture',vertexShader,fragmentShader:picture,uniforms:{time:this.time,bright:{value:1.55}},toneMapped:false});
  private plane=new T.PlaneGeometry(1,1);
  screens:Screen[]=[];
  constructor(){
    this.group.name='Television pictures';live(this.group);
    this.material.userData.still=(r:T.WebGLRenderer)=>this.still(r);
  }
  /** Follow the furniture. A television keeps playing when its wall is moved or refitted. */
  fit(screens:Screen[]){
    this.screens=screens;
    for(const [key,mesh] of this.made)if(!screens.some(s=>s.key===key)){mesh.removeFromParent();this.made.delete(key);this.lit.delete(key);}
    for(const s of screens){
      let m=this.made.get(s.key);
      if(!m){
        m=new T.Mesh(this.plane,this.material);m.name='Television picture';m.userData.walker=true;m.visible=false;
        this.made.set(s.key,m);this.group.add(m);
      }
      m.position.copy(s.at);m.rotation.y=s.yaw;m.scale.set(s.w,s.h,1);
    }
    this.group.updateMatrixWorld(true);
  }
  isOn(key:string){return this.lit.has(key);}
  get playing(){return this.lit.size>0;}
  meshes(){return [...this.made.values()];}
  toggle(key:string){if(!this.lit.delete(key))this.lit.add(key);}
  /** Only those in rooms that are drawn at all. */
  show(drawn:(s:Screen)=>boolean){for(const s of this.screens)this.made.get(s.key)!.visible=this.lit.has(s.key)&&drawn(s);}
  /** The nearest one that is on in this storey lights the room. */
  lamp(id:Id,x:number,y:number){
    return this.screens.filter(s=>s.id===id&&this.lit.has(s.key)).map(s=>({s,far:Math.hypot(s.at.x-x,-s.at.z-y)})).sort((a,b)=>a.far-b.far).find(({far})=>far<8)?.s;
  }
  play(dt:number){
    this.time.value=(this.time.value+dt)%2700;
    const s=this.time.value/15,n=Math.floor(s)%3,t=(s%1)*15,dim=T.MathUtils.smoothstep(t,0,.7)*(1-T.MathUtils.smoothstep(t,14.3,15));
    this.glow.copy(casts[n]).multiplyScalar(dim*(1+.10*Math.sin(t*1.9)+.05*Math.sin(t*5.3)));
  }
  /** One frame of the film as a picture, for the path tracer. */
  private still(r:T.WebGLRenderer){
    const w=960,h=540,target=new T.WebGLRenderTarget(w,h,{depthBuffer:false}),pixels=new Uint8Array(w*h*4),before=r.getRenderTarget();
    const quad=new FullScreenQuad(new T.ShaderMaterial({uniforms:{time:this.time},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`${film}varying vec2 vUv;void main(){gl_FragColor=vec4(clamp(show(vUv),0.,1.),1.);}`}));
    try{r.setRenderTarget(target);quad.render(r);r.readRenderTargetPixels(target,0,0,w,h,pixels);}
    finally{r.setRenderTarget(before);quad.material.dispose();quad.dispose();target.dispose();}
    const map=new T.DataTexture(pixels,w,h);map.colorSpace=T.SRGBColorSpace;map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
    return map;
  }
  dispose(){this.plane.dispose();this.material.dispose();}
}
