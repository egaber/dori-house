import * as T from 'three';
import { daylight,skyOrigin,skyScale } from './daylight';
import { Reflections } from './reflections';
import type { State } from './engine';
import type { Palette } from './materials';
import type { Level } from './plan';

// The directional shadow camera is orthographic: the difference in packed
// depths is directly proportional to the blocker-to-receiver distance.
const solarShadow=/* glsl */`
uniform float realitySample;
uniform float sunSpread;
#ifdef USE_SHADOWMAP
float solarVisibility(sampler2D map, vec2 size, float intensity, float bias, float radius, vec4 coord) {
  float visibility = 1.;
  vec3 p = coord.xyz / coord.w;
  p.z += bias;
  if (all(greaterThanEqual(p,vec3(0.))) && all(lessThanEqual(p,vec3(1.)))) {
    const mat2 turn = mat2(-.73737,.67549,-.67549,-.73737);
    vec2 d = vec2(1.,0.);
    float width = 0.;
    if (realitySample >= 0.) {
      float angle = 6.2831853 * fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))) + .618 * realitySample);
      d = vec2(cos(angle),sin(angle));
      float gap = 0., count = 0.;
      for (int j=0; j<9; j++) {
        float r = float(j) * .92;
        float z = unpackRGBAToDepth(textureLod(map,p.xy + d*r/size,0.));
        if (p.z-z > .0001*r) { gap += p.z-z; count += 1.; }
        d = turn*d;
      }
      width = min(8.,sunSpread * gap / max(1.,count));
    }
    if (width < 1.25) {
      visibility = getShadow(map,size,intensity,bias,radius,coord);
    } else {
      float sum = 0.;
      for (int j=0; j<20; j++) {
        float r = width*sqrt((float(j)+.5)/20.);
        float z = unpackRGBAToDepth(textureLod(map,p.xy+d*r/size,0.));
        sum += step(p.z-.00008*r,z);
        d = turn*d;
      }
      visibility = mix(1.,sum/20.,intensity);
    }
  }
  return visibility;
}
#endif
`;
const lights=T.ShaderChunk.lights_fragment_begin.replace('getShadow( directionalShadowMap','solarVisibility( directionalShadowMap');
// Only sampler arrays require constant indices. Keep the unshadowed fixture
// loops compact rather than compiling a separate BRDF for every lamp.
const compactLights=lights.replace(/#pragma unroll_loop_start([\s\S]*?)#pragma unroll_loop_end/g,(block,loop:string)=>{
  if(loop.includes('NUM_RECT_AREA_LIGHTS'))return loop.replace('RE_Direct_RectArea(','if (rectAreaLight.color != vec3(0.)) RE_Direct_RectArea(');
  if(!loop.includes('NUM_POINT_LIGHTS')&&!loop.includes('NUM_SPOT_LIGHTS'))return block;
  return loop.replaceAll('UNROLLED_LOOP_INDEX','0').replace('RE_Direct(','if (directLight.visible) RE_Direct(');
});
const surface=/* glsl */`
uniform highp sampler3D skyField;
uniform vec3 skyOrigin, skyScale;
uniform float ambientFloor;
float mottling(vec2 uv) {
  vec3 p = fract(uv.xyx*vec3(.1031,.1030,.0973));
  p += dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z)-.5;
}
`;
const detail=/* glsl */`
vec3 positionWS = cameraPosition - vViewPosition * mat3(viewMatrix);
vec3 faceWS = nonPerturbedNormal * mat3(viewMatrix);
vec2 surfaceUV = abs(faceWS.y)>.7 ? positionWS.xz : abs(faceWS.x)>.7 ? positionWS.zy : positionWS.xy;
float footprint = length(fwidth(surfaceUV));
float grain = mottling(floor(surfaceUV*310.)) * (1.-smoothstep(.002,.012,footprint));
float variation = mottling(floor(surfaceUV*64.)) * (1.-smoothstep(.01,.04,footprint));
roughnessFactor = clamp(roughnessFactor + .10*grain + .048*variation,.045,1.);
#ifdef USE_SHEEN
  diffuseColor.rgb *= .79 + .21*grain + .08*variation;
  normal = normalize(mix(nonPerturbedNormal,normal,1.45));
#else
  diffuseColor.rgb *= .97 + .065*grain + .033*variation;
#endif
`;
const skylight=/* glsl */`
vec3 sampleWS = positionWS + faceWS*.32;
vec3 uvw = (vec3(sampleWS.x,-sampleWS.z,sampleWS.y)-skyOrigin)*skyScale;
float sky = texture(skyField,uvw).r;
float ambient = mix(ambientFloor,1.08,sqrt(sky));
reflectedLight.indirectDiffuse *= mix(vec3(1.08,.98,.87),vec3(1.),sqrt(sky))*ambient;
reflectedLight.indirectSpecular *= mix(ambient,1.,.30+.65*metalnessFactor);
#ifdef USE_SHEEN
  sheenSpecularIndirect *= ambient;
#endif
#ifdef USE_CLEARCOAT
  clearcoatSpecularIndirect *= mix(ambient,1.,.48);
#endif
`;

const mirrorUniforms=/* glsl */`
uniform sampler2D reflectedScene;
uniform mat4 reflectedView;
uniform vec4 reflectedPlane;
`;
const reflection=/* glsl */`
vec3 mirrorWS = cameraPosition - vViewPosition * mat3(viewMatrix);
vec3 mirrorNormal = nonPerturbedNormal * mat3(viewMatrix);
float grazing = pow(1.-clamp(abs(dot(nonPerturbedNormal,geometryViewDir)),0.,1.),5.);
if (abs(dot(mirrorNormal,reflectedPlane.xyz))>.95 && abs(dot(vec4(mirrorWS,1.),reflectedPlane))<.07) {
  vec4 projected = reflectedView * vec4(mirrorWS,1.);
  vec2 uv = projected.xy/projected.w*.5+.5;
  #ifdef POOL_SURFACE
    vec2 ripple = sin(mirrorWS.xz*43.+sin(mirrorWS.zx*21.))+sin(mirrorWS.zx*71.+mirrorWS.xz*31.);
    uv += ripple*vec2(.002,.004) + (normal-nonPerturbedNormal).xy*.035;
    vec3 water = outgoingLight*vec3(.46,.81,.92);
    outgoingLight = mix(water,texture2D(reflectedScene,uv).rgb,.055+.90*grazing);
  #else
    outgoingLight = texture2D(reflectedScene,uv).rgb;
    diffuseColor.a = .105+.84*grazing;
  #endif
}
`;

export class Reality {
  private reflections=new Reflections();
  private field?:ReturnType<typeof daylight>;
  private panes:ReturnType<typeof daylight>['panes']=[];
  private dirty=true;
  private originals=new Map<T.MeshStandardMaterial,()=>void>();
  private uniforms={
    skyField:new T.Uniform<T.Data3DTexture|null>(null),
    skyOrigin:new T.Uniform(skyOrigin),skyScale:new T.Uniform(skyScale),
    ambientFloor:new T.Uniform(.22),realitySample:new T.Uniform(-1),sunSpread:new T.Uniform(0),
  };
  constructor(private scene:T.Scene,private p:Palette,sun:T.DirectionalLight){
    const {camera,mapSize}=sun.shadow;
    this.uniforms.sunSpread.value=.009*(camera.far-camera.near)*mapSize.x/(camera.right-camera.left);
  }
  private apply(m:T.Material){
    if(!(m instanceof T.MeshStandardMaterial)||this.originals.has(m))return;
    const pane=m===this.p.windowGlass,pool=m===this.p.water;
    if(!pane&&(m.transparent||m.alphaTest>0||m===this.p.frosted||m===this.p.reeded))return;
    const compile=m.onBeforeCompile,cacheKey=m.customProgramCacheKey,key=m.customProgramCacheKey();
    this.originals.set(m,()=>{
      m.onBeforeCompile=compile;m.customProgramCacheKey=cacheKey;
      // Release this variant's cached uniforms as well as its shader.
      m.dispose();
    });
    m.customProgramCacheKey=()=>`${key}/reality/${pool?'pool':pane?'pane':'solid'}`;
    m.onBeforeCompile=(shader,renderer)=>{
      compile.call(m,shader,renderer);
      Object.assign(shader.uniforms,this.uniforms);
      if(!pane){
        const mapped=shader.numPointLightShadows||shader.numSpotLightShadows||shader.numSpotLightMaps;
        shader.fragmentShader=shader.fragmentShader
          .replace('#include <shadowmap_pars_fragment>',`#include <shadowmap_pars_fragment>\n${solarShadow}\n${surface}`)
          .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n${detail}`)
          .replace('#include <lights_fragment_begin>',mapped?lights:compactLights)
          .replace('#include <aomap_fragment>',`#include <aomap_fragment>\n${skylight}`);
      }
      if(pool||pane){
        const source=pool?this.reflections.water:this.reflections.glass;
        Object.assign(shader.uniforms,source.uniforms);
        shader.fragmentShader=(pool?'#define POOL_SURFACE\n':'')+mirrorUniforms+shader.fragmentShader
          .replace('#include <opaque_fragment>',`${reflection}\n#include <opaque_fragment>`);
      }
    };
    m.needsUpdate=true;
  }
  invalidate(){this.dirty=true;}
  update(levels:Level[],state:State){
    if(this.dirty||!this.field){
      this.field?.sky.dispose();
      this.field=daylight(levels,state);
      this.uniforms.skyField.value=this.field.sky;
      this.dirty=false;
    }
    this.panes=state.mode==='cutaway'?this.field.panes.filter(p=>p.level===state.id):this.field.panes;
    this.uniforms.ambientFloor.value=state.mode==='cutaway'?.67:state.light==='night'?.61:.22;
    this.uniforms.realitySample.value=-1;
    this.reflections.clear();
    const live=new Set<T.Material>();
    this.scene.traverse(o=>{
      if(o instanceof T.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])live.add(m);
    });
    for(const [m,restore] of this.originals)if(!live.has(m)){restore();this.originals.delete(m);}
    for(const m of live)this.apply(m);
  }
  prepare(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,waterVisible:boolean,moving:boolean,sample:number){
    if(sample===0&&this.field){
      this.uniforms.realitySample.value=-1;
      this.reflections.render(renderer,this.scene,camera,this.panes,waterVisible,moving);
    }
    this.uniforms.realitySample.value=moving?-1:sample;
  }
  dispose(){
    for(const restore of this.originals.values())restore();
    this.originals.clear();this.reflections.dispose();this.field?.sky.dispose();
  }
}
