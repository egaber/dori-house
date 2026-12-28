import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { glow,glowLight } from './glow';

/**
 * Natural stone underfoot, laid piece by piece in the shader. Every stone shows its own part of
 * a photographed limestone, and the joints are computed, so both stay sharp from any distance.
 */
export interface StoneScans {face:T.Texture;reliefA:T.Texture;reliefB:T.Texture;teak:T.Texture}
export type Laying='crazy'|'bond'|'single'|'coping';
interface Look {tones:readonly [number,number,number,number];mortar:number;joint:number;relief:number;contrast:number;stain:number;moss:number}
/** Edge of the garden water in world metres: x, z, X, Z. Stone beside it is splashed. */
export const poolRim={value:new T.Vector4(0,0,-1,-1)};

const photo=1.5;
// Metres after which each laying repeats. The photographs bake exactly one repeat.
const repeats:Record<Laying,[number,number]>={crazy:[4.2,4.2],bond:[4.8,3.6],single:[photo,photo],coping:[photo,photo]};
const layings=Object.keys(repeats) as Laying[];

const library=/* glsl */`
uniform sampler2D stoneFace, stoneReliefA, stoneReliefB;
uniform vec4 poolRim;
uniform vec3 stoneTone[4], stoneMortar;
uniform float stoneJoint, stoneRelief, stoneContrast, stoneStain, stoneMoss;
vec2 stoneHash2(vec2 p) {
  vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.xx+q.yz)*q.zy);
}
vec3 stoneHash3(vec2 p) {
  vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q += dot(q,q.yxz+33.33);
  return fract((q.xxy+q.yzz)*q.zyx);
}
// Each laying gives the distance to the nearest joint, the way toward it and the stone's number.
void laid(vec2 at, out float edge, out vec2 away, out vec2 id) {
#if STONE_LAYING == 0
  vec2 p = at/.60, n = floor(p), f = p-n, mg = vec2(0.), mr = vec2(0.);
  float nearest = 9.;
  for (int j=-1; j<=1; j++) for (int i=-1; i<=1; i++) {
    vec2 g = vec2(i,j), r = g+.10+.80*stoneHash2(mod(n+g,7.)+3.)-f;
    float d = dot(r,r);
    if (d<nearest) { nearest = d; mr = r; mg = g; }
  }
  edge = 9.; away = vec2(0.);
  for (int j=-2; j<=2; j++) for (int i=-2; i<=2; i++) {
    vec2 g = mg+vec2(i,j), r = g+.10+.80*stoneHash2(mod(n+g,7.)+3.)-f, e = r-mr;
    float l = dot(e,e);
    if (l<1e-4) continue;
    e /= sqrt(l);
    // A soft minimum knocks the corners off the stones.
    float d = dot(.5*(mr+r),e), k = clamp(.5+.5*(edge-d)/.06,0.,1.);
    away = mix(away,e,k); edge = mix(edge,d,k)-.06*k*(1.-k);
  }
  edge *= .60; id = mod(n+mg,7.);
#elif STONE_LAYING == 1
  float course = floor(at.y/.60);
  vec2 size = vec2(1.20,.60), p = vec2(at.x+.42*mod(course,3.),at.y), n = floor(p/size), q = p-n*size;
  vec4 d = vec4(q.x,size.x-q.x,q.y,size.y-q.y);
  edge = min(min(d.x,d.y),min(d.z,d.w));
  away = edge==d.x?vec2(-1.,0.):edge==d.y?vec2(1.,0.):edge==d.z?vec2(0.,-1.):vec2(0.,1.);
  id = mod(n,vec2(4.,6.));
#elif STONE_LAYING == 3
  // Coping stones of about 60 cm. The long sides run through the corners.
  bool along = at.y<poolRim.y||at.y>poolRim.w;
  float run = along?at.x-poolRim.x:at.y-poolRim.y, whole = along?poolRim.z-poolRim.x:poolRim.w-poolRim.y;
  float pitch = whole/max(1.,floor(whole/.60+.5)), n = floor(run/pitch), q = run-n*pitch;
  edge = min(q,pitch-q); away = (q<pitch-q?-1.:1.)*(along?vec2(1.,0.):vec2(0.,1.));
  id = vec2(n,along?(at.y<poolRim.y?1.:2.):(at.x<poolRim.x?3.:4.));
#else
  edge = 9.; away = vec2(0.); id = vec2(2.,5.);
#endif
}
struct Stone { vec3 color, normal; float rough, open; };
/** at: metres on the ground. dx, dy: how far one pixel reaches. */
Stone layStone(vec2 at, vec2 dx, vec2 dy, bool splashed) {
  float reach = max(length(dx),length(dy)), edge;
  vec2 away, id;
#if STONE_LAYING == 0
  // Hand-broken edges wander by about a centimetre.
  laid(at+(texture2D(stoneFace,at/2.1).rg-.5)*.034,edge,away,id);
#else
  laid(at,edge,away,id);
#endif
  vec3 h = stoneHash3(id+vec2(3.,11.)), g = stoneHash3(id+vec2(29.,5.));
#if STONE_LAYING == 2
  float a = 0.;
  h.yz = vec2(0.);
#else
  float a = h.x*6.2832;
#endif
  mat2 turn = mat2(cos(a),sin(a),-sin(a),cos(a));
  vec2 uv = turn*at/${photo.toFixed(2)}+h.yz*7., gx = turn*dx/${photo.toFixed(2)}, gy = turn*dy/${photo.toFixed(2)};
  vec3 face = textureGrad(stoneFace,uv,gx,gy).rgb;
#if STONE_LAYING == 0
  float pitted = step(.62,g.x);
#else
  float pitted = 0.;
#endif
  float detail = 2.*mix(face.r,face.g,pitted);
  // Dark blotches of the wild rock would look like dirt on a new terrace.
  detail = detail<1.?mix(1.,detail,.62):detail;
  vec2 bump = (mix(textureGrad(stoneReliefA,uv,gx,gy).xy,textureGrad(stoneReliefB,uv,gx,gy).xy,pitted)*2.-1.)*stoneRelief;
  vec2 tilt = bump*turn;
#if STONE_LAYING == 0
  tilt += (g.yz-.5)*.030;
#endif
  vec3 color = mix(mix(stoneTone[0],stoneTone[1],g.y),mix(stoneTone[2],stoneTone[3],g.y),step(.58,h.y));
  color *= pow(max(detail,.02),stoneContrast);
  color *= mix(vec3(1.),vec3(1.13,.98,.76),smoothstep(.45,.78,face.b)*stoneStain*(.4+g.z));
  float slow = texture2D(stoneFace,at/6.3+.31).b;
  color *= .90+.22*slow;
  float soft = .0010+.6*reach, joint = 1.-smoothstep(stoneJoint-soft,stoneJoint+soft,edge);
  float worn = 1.-clamp((edge-stoneJoint)/.016,0.,1.);
  worn *= worn*(1.-smoothstep(.004,.016,reach));
  tilt += away*worn*(.18+stoneRelief*.5);
  float grit = texture2D(stoneFace,at*2.3).g*2.;
  vec3 filling = stoneMortar*(.62+.42*grit);
  float moss = smoothstep(.40,.66,texture2D(stoneFace,at/4.4+.13).b+.22*(grit-1.))*stoneMoss;
  filling = mix(filling,vec3(.060,.082,.022)*(.5+.7*grit),moss);
  Stone s;
  s.color = mix(color*(1.-.26*worn),filling,joint);
  s.rough = mix(clamp(.80+.16*(detail-1.),.62,.95),.97,joint);
  s.open = mix(1.-.30*worn,.58,joint);
  if (splashed && poolRim.z>poolRim.x) {
    vec2 out2 = max(max(poolRim.xy-at,at-poolRim.zw),0.);
    float drops = texture2D(stoneFace,at/3.7+.55).b*.62+texture2D(stoneFace,at/.83).b*.38;
    float wet = smoothstep(.02,.13,(drops-.50)*1.5-length(out2)*.70+.05);
    s.color *= mix(1.,.52,wet);
    s.rough = mix(s.rough,mix(.20,.10,joint),wet);
    tilt *= mix(1.,.38,wet);
    s.open = mix(s.open,1.,wet*.5);
  }
  s.normal = normalize(vec3(tilt.x*(1.-joint*.6),1.,tilt.y*(1.-joint*.6)));
  return s;
}
/** Sawn or broken sides of a slab. */
vec3 stoneSide(vec3 at, vec3 n) {
  vec3 face = texture2D(stoneFace,(abs(n.x)>abs(n.z)?at.zy:at.xy)/.9).rgb;
  return mix(stoneTone[0],stoneTone[1],.5)*pow(max(2.*face.r,.02),stoneContrast)*.88;
}
`;

function put(shader:string,at:string,code:string){
  if(!shader.includes(at))throw new Error(`Paving shader: ${at} is missing`);
  return shader.replace(at,()=>code);
}
/** Adds the world position to a material as `vGround`. */
function grounded(s:{vertexShader:string}){
  s.vertexShader=put(put(s.vertexShader,'#include <common>','#include <common>\nvarying vec3 vGround;'),'#include <project_vertex>',
    '#include <project_vertex>\nvGround = (modelMatrix*vec4(transformed,1.)).xyz;');
}

export function stonePaving(name:string,laying:Laying,look:Look,scans:StoneScans){
  const m=new T.MeshStandardMaterial({name,roughness:.86,color:0xffffff});
  const uniforms={stoneFace:{value:scans.face},stoneReliefA:{value:scans.reliefA},stoneReliefB:{value:scans.reliefB},poolRim,
    stoneTone:{value:look.tones.map(c=>new T.Color(c))},stoneMortar:{value:new T.Color(look.mortar)},stoneJoint:{value:look.joint/2},stoneRelief:{value:look.relief},
    stoneContrast:{value:look.contrast},stoneStain:{value:look.stain},stoneMoss:{value:look.moss}};
  const define=`#define STONE_LAYING ${layings.indexOf(laying)}\n`;
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);grounded(s);
    let f=put(s.fragmentShader,'#include <common>',`#include <common>\n${define}varying vec3 vGround;\n${library}`);
    f=put(f,'#include <map_fragment>',/* glsl */`
      vec3 groundNormal = inverseTransformDirection(normalize(vNormal),viewMatrix);
      bool level = groundNormal.y>.7;
      Stone stone = layStone(vGround.xz,dFdx(vGround.xz),dFdy(vGround.xz),level);
      if (!level) { stone.color = stoneSide(vGround,groundNormal); stone.rough = .9; stone.open = 1.; }
      diffuseColor.rgb *= stone.color;
    `);
    f=put(f,'#include <roughnessmap_fragment>','float roughnessFactor = stone.rough;');
    f=put(f,'#include <normal_fragment_maps>','if (level) normal = normalize((viewMatrix*vec4(stone.normal,0.)).xyz);');
    s.fragmentShader=put(f,'#include <aomap_fragment>','reflectedLight.indirectDiffuse *= stone.open;\nreflectedLight.indirectSpecular *= stone.open;\nreflectedLight.directDiffuse *= mix(1.,stone.open,.35);');
  };
  m.customProgramCacheKey=()=>`stone paving ${laying}`;
  m.userData.photoMaps=(renderer:T.WebGLRenderer)=>bake(renderer,define,uniforms,repeats[laying],laying==='coping'?'single':laying);
  return m;
}
/** One repeat of the paving as ordinary textures, for the ray-traced photographs. */
function bake(renderer:T.WebGLRenderer,define:string,uniforms:Record<string,{value:unknown}>,[w,h]:[number,number],laying:Laying){
  const material=new T.ShaderMaterial({uniforms:{...uniforms,wantNormal:{value:0}},depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 vAt;\nvoid main(){ vAt = uv; gl_Position = vec4(position.xy,0.,1.); }',
    fragmentShader:`${laying==='single'?'#define STONE_LAYING 2\n':define}varying vec2 vAt;\nuniform float wantNormal;\n${library}
      void main() {
        vec2 at = vec2(vAt.x*${w.toFixed(2)},-vAt.y*${h.toFixed(2)});
        Stone s = layStone(at,dFdx(at),dFdy(at),false);
        gl_FragColor = wantNormal>.5?vec4(s.normal.x*.5+.5,-s.normal.z*.5+.5,s.normal.y*.5+.5,1.):vec4(s.color*mix(1.,s.open,.5),1.);
      }`});
  const quad=new FullScreenQuad(material),before=renderer.getRenderTarget(),mapping=renderer.toneMapping;
  renderer.toneMapping=T.NoToneMapping;
  const draw=(normal:boolean)=>{
    const target=new T.WebGLRenderTarget(1024,1024,{type:T.HalfFloatType,depthBuffer:false,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});
    material.uniforms.wantNormal.value=normal?1:0;
    renderer.setRenderTarget(target);quad.render(renderer);
    target.texture.repeat.set(1/w,1/h);
    return target;
  };
  const color=draw(false),normal=draw(true);
  renderer.setRenderTarget(before);renderer.toneMapping=mapping;quad.dispose();material.dispose();
  return {map:color.texture,normalMap:normal.texture,dispose(){color.dispose();normal.dispose();}};
}

/** Boards whose UVs hold metres along the grain, and the board's number plus metres from its middle. */
export function deckBoards(scans:StoneScans){
  const m=new T.MeshStandardMaterial({name:'Garden deck boards',map:scans.teak,roughness:.74});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{stoneFace:{value:scans.face},poolRim},glow);grounded(s);
    let f=put(s.fragmentShader,'#include <common>','#include <common>\nvarying vec3 vGround;\nuniform sampler2D stoneFace, glowMap;\nuniform vec4 poolRim;\nuniform float glowPower;');
    f=put(f,'#include <map_fragment>',/* glsl */`
      vec2 board = vMapUv*vec2(textureScale);
      float number = floor(board.y+.5), across = board.y-number;
      vec3 chance = fract(sin(number*vec3(12.99,78.23,37.71)+floor(vGround.y*7.))*43758.5453);
      vec3 wood = texture2D(map,vMapUv).rgb*(.80+.42*chance.x)*mix(vec3(1.),vec3(1.10,.98,.86),chance.y);
      // Sun and rain turn the boards grey in patches. Their edges stay darker.
      float slow = texture2D(stoneFace,vGround.xz/3.3).b*.6+texture2D(stoneFace,vGround.xz/vec2(2.2,.5)).b*.4;
      wood = mix(wood,vec3(dot(wood,vec3(.36,.48,.16)))*vec3(1.22,1.20,1.16),smoothstep(.35,.80,slow+.35*(chance.z-.5))*.42);
      wood *= mix(.55,1.,smoothstep(.0700,.0625,abs(across)));
      // Two screws at every joist.
      vec2 screw = vec2(mod(vGround.x+.25,.5)-.25,abs(across)-.046);
      float head = 1.-smoothstep(.0034,.0034+max(.0008,fwidth(vGround.x)*.8),length(screw));
      float ring = 1.-smoothstep(.004,.007,length(screw));
      wood = mix(wood*(1.-.45*ring),vec3(.17,.16,.15),head*step(.5,normalize(vNormal*mat3(viewMatrix)).y));
      vec2 beyond = max(max(poolRim.xy-vGround.xz,vGround.xz-poolRim.zw),0.);
      float wet = poolRim.z>poolRim.x?smoothstep(.02,.13,(slow-.50)*1.5-length(beyond)*.70+.05):0.;
      diffuseColor.rgb *= wood*mix(1.,.55,wet);
    `.replace('vec2(textureScale)',`${(1/scans.teak.repeat.x).toFixed(3)}`));
    f=put(f,'#include <roughnessmap_fragment>','float roughnessFactor = mix(roughness+.12*(slow-.5),.26,wet);');
    s.fragmentShader=put(f,'#include <lights_fragment_begin>',`#include <lights_fragment_begin>\n${glowLight('vGround')}`);
  };
  m.customProgramCacheKey=()=>'garden deck';
  // Its UVs number the boards, so the baked lantern light is looked up by place instead.
  m.userData.ownGlow=true;
  return m;
}
