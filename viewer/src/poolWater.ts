import * as T from 'three';
import type { Rect } from './plan';
import type { PoolStep } from './yardPlans';
import { rippleTile } from './ripples';

/** Below the coping, where the ripples run. */
export const waterHeight=-.058;
export const poolDepth=1.40;
const maxSteps=6,maxLamps=12;
export interface Basin {water:Rect;steps:PoolStep[]}

const box=(r:Rect)=>new T.Vector4(r.x,-r.Y,r.X,-r.y);
// Flat water under even light, for graphics cards that cannot draw to float textures.
function still(rgba:[number,number,number,number]){
  const t=new T.DataTexture(new Float32Array(rgba),1,1,T.RGBAFormat,T.FloatType);
  t.needsUpdate=true;
  return t;
}
export function poolUniforms(){
  return {
    ripples:{value:still([0,0,0,0]) as T.Texture},caustics:{value:still([1,1,0,1]) as T.Texture},
    basins:{value:[new T.Vector4(),new T.Vector4()]},
    stepBox:{value:Array.from({length:maxSteps},()=>new T.Vector4())},
    stepTop:{value:new Array<number>(maxSteps).fill(-99)},
    sunMatrix:{value:new T.Matrix4()},
    lamps:{value:Array.from({length:maxLamps},()=>new T.Vector3(0,-99,0))},lampPower:{value:0},
    mirrorScene:{value:null as T.Texture|null},mirrorView:{value:new T.Matrix4()},mirrorReady:{value:0},
  };
}
export type PoolUniforms=ReturnType<typeof poolUniforms>;
/** The front pool is a plain basin. The garden pool also has treads and a bench. */
export function setBasins(u:PoolUniforms,plain:Rect,garden?:Basin){
  u.basins.value[0].copy(box(plain));
  if(garden)u.basins.value[1].copy(box(garden.water));
  else u.basins.value[1].set(0,0,0,0);
  for(let i=0;i<maxSteps;i++){
    const s=garden?.steps[i];
    if(s){u.stepBox.value[i].copy(box(s.r));u.stepTop.value[i]=waterHeight-s.depth;}
    else{u.stepBox.value[i].set(0,0,0,0);u.stepTop.value[i]=-99;}
  }
}
export function setPoolLamps(u:PoolUniforms,points:readonly (readonly [number,number])[]){
  u.lamps.value.forEach((v,i)=>{const p=points[i];if(p)v.set(p[0],waterHeight-.32,-p[1]);else v.set(0,-99,0);});
}

const declarations=/* glsl */`
#define POOL_WATER
uniform sampler2D ripples, caustics, mirrorScene;
uniform vec4 basins[2];
uniform vec4 stepBox[${maxSteps}];
uniform float stepTop[${maxSteps}];
uniform mat4 sunMatrix, mirrorView;
uniform vec3 lamps[${maxLamps}];
uniform float lampPower, mirrorReady;
const float waterTop = ${waterHeight.toFixed(3)};
const float floorTop = ${(waterHeight-poolDepth).toFixed(3)};
// Water swallows red first. Clear, treated pool water over about a metre and a half.
const vec3 absorb = vec3(.36,.062,.034);

float poolHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
// 25 mm glass mosaic with pale joints. Joints and tones average out with distance.
vec3 mosaic(vec2 uv, float footprint, float dark) {
  vec2 cell = floor(uv/.025), f = fract(uv/.025);
  float tone = poolHash(cell), hue = poolHash(cell+71.3);
  float near = 1.-smoothstep(.006,.022,footprint);
  vec3 glass = mix(vec3(.30,.58,.63),vec3(.46,.72,.74),mix(.5,tone,near));
  glass = mix(glass,vec3(.62,.80,.79),step(.86,hue)*.55*near);
  glass = mix(glass,vec3(.13,.36,.46),step(hue,.12)*.60*near);
  vec2 edge = min(f,1.-f)*.025;
  float joint = 1.-smoothstep(.0009,.0009+max(.0010,footprint),min(edge.x,edge.y));
  glass = mix(glass,vec3(.60,.63,.61),joint*mix(.20,.72,1.-smoothstep(.002,.012,footprint)));
  return glass*mix(1.,.40,dark);
}
`;

const body=/* glsl */`
vec3 surfaceWS = cameraPosition - vViewPosition*mat3(viewMatrix);
vec3 sight = normalize(surfaceWS-cameraPosition);
vec4 wave = texture2D(ripples,surfaceWS.xz/${rippleTile.toFixed(2)});
vec2 slope = wave.xy;
float spread = max(0.,wave.w-dot(slope,slope));
vec3 up = normalize(vec3(-slope.x,1.,-slope.y));
float facing = clamp(dot(-sight,up),.03,1.);
float fresnel = .02+.98*pow(1.-facing,5.);
// Seen from afar, the ripples inside one pixel tilt some water toward the viewer.
fresnel = mix(fresnel,fresnel/(1.+6.*fresnel*sqrt(spread)*8.),.8);

// Follow the bent ray to the first tile it meets: floor, wall, tread or bench.
vec3 ray = refract(sight,up,1./1.333);
bool garden = surfaceWS.x>=basins[1].x-.01 && surfaceWS.x<=basins[1].z+.01 && surfaceWS.z>=basins[1].y-.01 && surfaceWS.z<=basins[1].w+.01;
vec4 rim = garden?basins[1]:basins[0];
float reach = (floorTop-waterTop)/ray.y;
vec3 face = vec3(0.,1.,0.);
// A ray straight down one axis must not divide by zero, nor change sides.
vec2 level = vec2(ray.x>0.?max(ray.x,1e-4):min(ray.x,-1e-4),ray.z>0.?max(ray.z,1e-4):min(ray.z,-1e-4));
float sideX = ((ray.x>0.?rim.z:rim.x)-surfaceWS.x)/level.x;
float sideZ = ((ray.z>0.?rim.w:rim.y)-surfaceWS.z)/level.y;
if (sideX<reach) { reach = sideX; face = vec3(ray.x>0.?-1.:1.,0.,0.); }
if (sideZ<reach) { reach = sideZ; face = vec3(0.,0.,ray.z>0.?-1.:1.); }
float nosing = 9.;
if (garden) for (int i=0; i<${maxSteps}; i++) {
  if (stepTop[i]<-9.) break;
  vec4 b = stepBox[i];
  float down = (stepTop[i]-waterTop)/ray.y;
  vec3 at = surfaceWS+ray*down;
  if (at.x>b.x && at.x<b.z && at.z>b.y && at.z<b.w) {
    if (down<reach) {
      reach = down; face = vec3(0.,1.,0.);
      vec4 open = vec4(b.x>rim.x+.02?at.x-b.x:9.,b.w<rim.w-.02?b.w-at.z:9.,b.z<rim.z-.02?b.z-at.x:9.,b.y>rim.y+.02?at.z-b.y:9.);
      nosing = min(min(open.x,open.y),min(open.z,open.w));
    }
  } else {
    // The riser: enter the tread's box through one of its open sides.
    vec2 t0 = (b.xy-surfaceWS.xz)/level, t1 = (b.zw-surfaceWS.xz)/level, enter = min(t0,t1), leave = max(t0,t1);
    float t = max(enter.x,enter.y);
    if (t>down && t<min(leave.x,leave.y) && t<reach) {
      reach = t; nosing = 9.;
      face = enter.x>enter.y?vec3(-sign(ray.x),0.,0.):vec3(0.,0.,-sign(ray.z));
    }
  }
}
vec3 hit = surfaceWS+ray*reach;
float under = waterTop-hit.y;
vec2 sheet = abs(face.y)>.5?hit.xz:abs(face.x)>.5?hit.zy:hit.xy;
float footprint = length(fwidth(surfaceWS.xz))*(.75+.35*under)+length(slope)*.004;
// Dark strip along each open tread edge, so the steps can be read from the deck.
float band = nosing<.05?1.:0.;
band = max(band,step(under,.15)*(1.-abs(face.y)));
vec3 tiles = mosaic(sheet,footprint,band*.62);

// Sun: bend it into the water, find where it entered, then its shadow and its focus.
vec3 light = vec3(0.);
#if NUM_DIR_LIGHTS > 0
  vec3 sunWS = directionalLights[0].direction*mat3(viewMatrix);
  vec3 beam = refract(-sunWS,vec3(0.,1.,0.),1./1.333);
  vec3 entry = hit-beam*(under/max(.12,-beam.y));
  float inside = step(rim.x,entry.x)*step(entry.x,rim.z)*step(rim.y,entry.z)*step(entry.z,rim.w);
  float sunny = inside*step(.02,sunWS.y);
  #ifdef USE_SHADOWMAP
    #if NUM_DIR_LIGHT_SHADOWS > 0
    vec4 shadowAt = sunMatrix*vec4(entry.x,waterTop+.01,entry.z,1.);
    DirectionalLightShadow cover = directionalLightShadows[0];
    if (sunny>0. && receiveShadow) sunny *= getShadow(directionalShadowMap[0],cover.shadowMapSize,cover.shadowIntensity,cover.shadowBias,cover.shadowRadius+1.2*under,shadowAt);
    #endif
  #endif
  vec2 focus = texture2D(caustics,entry.xz/${rippleTile.toFixed(2)}).xy;
  float glow = mix(focus.y,focus.x,smoothstep(.15,.95,under));
  glow = mix(1.,glow,smoothstep(.03,.25,under));
  float lambert = max(0.,dot(face,-beam));
  light += directionalLights[0].color*lambert*sunny*glow*.95*exp(-absorb*under/max(.12,-beam.y));
#endif
// Daylight from the open sky above, weaker in the corners and against the walls.
float corner = min(min(hit.x-rim.x,rim.z-hit.x),min(hit.z-rim.y,rim.w-hit.z));
float open = (face.y>.5?1.:.56)*mix(.62,1.,smoothstep(0.,.55,face.y>.5?corner:under+.2));
light += getIBLIrradiance(normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz))*open*exp(-absorb*under*1.15)*.96;
light += ambientLightColor*open*.5;
#if NUM_HEMI_LIGHTS > 0
  light += hemisphereLights[0].skyColor*open*exp(-absorb*under);
#endif
vec3 halo = vec3(0.), lens = vec3(0.);
for (int i=0; i<${maxLamps}; i++) {
  if (lamps[i].y<-9.) break;
  vec3 d = lamps[i]-hit;
  float r2 = dot(d,d), size = sqrt(r2), blur = .003+footprint*.5;
  // A round lamp behind glass in a steel ring, set into the wall.
  tiles = mix(tiles,vec3(.42,.45,.46),1.-smoothstep(.098-blur,.098+blur,size));
  tiles = mix(tiles,vec3(.75,.80,.80),1.-smoothstep(.080-blur,.080+blur,size));
  if (lampPower<=0.) continue;
  lens += vec3(.72,.97,1.)*5.*(1.-smoothstep(.080-blur,.080+blur,size));
  light += vec3(.60,.93,1.)*lampPower*exp(-.55*sqrt(r2))/(.22+r2)*(.35+.65*max(0.,dot(face,d)/sqrt(r2+.0001)));
  // Light scattered on the way to the eye makes each lamp glow in the water.
  float along = clamp(dot(lamps[i]-surfaceWS,ray),0.,reach);
  vec3 off = lamps[i]-(surfaceWS+ray*along);
  halo += vec3(.35,.86,1.)*lampPower*.030/(.05+dot(off,off));
}
vec3 poolBody = (tiles*RECIPROCAL_PI*light+lens)*exp(-absorb*reach);
vec3 haze = vec3(.10,.33,.37)*RECIPROCAL_PI*(light*.55+halo);
poolBody += (haze+halo*.05)*(1.-exp(-.20*reach));

// The sky, the trees and the house, bent by the same ripples.
vec3 bounce = reflect(sight,up);
bounce.y = abs(bounce.y)+.004;
vec3 reflected = vec3(0.);
#ifdef ENVMAP_TYPE_CUBE_UV
  reflected = textureCubeUV(envMap,envMapRotation*bounce,.06+sqrt(spread)).rgb*envMapIntensity*2.1;
#endif
if (mirrorReady>0.) {
  vec4 seen = mirrorView*vec4(surfaceWS,1.);
  vec2 at = seen.xy/seen.w*.5+.5;
  float far = length(vViewPosition);
  at += slope*vec2(.55,1.05)*(.32+.12/max(.4,far));
  at = clamp(at,.002,.998);
  vec3 scene = min(texture2D(mirrorScene,at).rgb,vec3(6.));
  reflected = scene;
}
vec3 outgoingWater = mix(poolBody,reflected,clamp(fresnel,0.,1.));
#if NUM_DIR_LIGHTS > 0
  // Sun glitter on the ripples, narrowed or widened by how many share a pixel.
  vec3 middle = normalize(sunWS-sight);
  float rough = .00022+1.6*spread, nh = max(0.,dot(up,middle)), nh2 = nh*nh;
  float lobe = exp((nh2-1.)/(nh2*rough))/(PI*rough*nh2*nh2);
  float shade = 1.;
  #ifdef USE_SHADOWMAP
    #if NUM_DIR_LIGHT_SHADOWS > 0
    if (receiveShadow) shade = getShadow(directionalShadowMap[0],cover.shadowMapSize,cover.shadowIntensity,cover.shadowBias,cover.shadowRadius,sunMatrix*vec4(surfaceWS+vec3(0.,.012,0.),1.));
    #endif
  #endif
  outgoingWater += directionalLights[0].color*min(26.,lobe*(.02+.98*pow(1.-max(0.,dot(sunWS,middle)),5.))*.25)*shade*step(.02,sunWS.y);
#endif
outgoingLight = outgoingWater;
diffuseColor.a = 1.;
`;

/** Replace the painted surface with a traced basin. Other renderers keep the plain material. */
export function clearWater(m:T.MeshStandardMaterial,uniforms:PoolUniforms){
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    // Standard lighting is not used, so skip its lamp loops on every water pixel.
    shader.fragmentShader=declarations+shader.fragmentShader
      .replace('#include <lights_fragment_begin>','vec3 geometryPosition = - vViewPosition;\nvec3 geometryNormal = normal;\nvec3 geometryViewDir = normalize( vViewPosition );\nvec3 geometryClearcoatNormal = vec3( 0.0 );')
      .replace('#include <lights_fragment_maps>','').replace('#include <lights_fragment_end>','')
      .replace('#include <opaque_fragment>',`${body}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>'clear-water';
  m.needsUpdate=true;
}
