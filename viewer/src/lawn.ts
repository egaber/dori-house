import * as T from 'three';
import { glow,glowLight } from './glow';
import { ownShade,wind,windUniforms } from './foliage';
import { random } from './materials';
import type { Rect } from './plan';

/** Side of one tuft of turf in metres, and the size of the photographed turf below it. */
const tuft=.16,turfSize=1.6,bladesInTuft=96;
/** The same tuft drawn with fewer blades and simpler outlines farther away. */
const rings=[{until:2.7,share:1,segments:2},{until:6.2,share:.36,segments:1},{until:13,share:.12,segments:1}] as const;

// Ground photographs repeat every metre or two. Mix each with a turned, larger copy of
// itself and let slow stains drift across, so that no pattern can be picked out.
export function untiled<M extends T.MeshStandardMaterial>(m:M,stain=.16){
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <common>',/* glsl */`#include <common>
      float groundNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453);
        return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
      }`).replace('#include <map_fragment>',/* glsl */`
      vec2 plain=vMapUv, turned=mat2(.819,.574,-.574,.819)*vMapUv*.71+vec2(.37,.61);
      float swap=smoothstep(.38,.62,groundNoise(vMapUv*2.3+7.)*.7+groundNoise(vMapUv*5.1)*.3);
      vec3 ground=mix(texture2D(map,plain).rgb,texture2D(map,turned).rgb,swap);
      float slow=groundNoise(vMapUv*.62)*.6+groundNoise(vMapUv*1.7+3.)*.4-.5;
      diffuseColor.rgb*=ground*(1.+${stain.toFixed(2)}*2.*slow)*mix(vec3(1.),vec3(1.10,1.02,.80),max(0.,slow)*${(stain*4).toFixed(2)});
    `);
  };
  m.customProgramCacheKey=()=>`untiled ${stain}`;
  return m;
}

function tufts(share:number,segments:1|2){
  const r=random(731),n=Math.round(bladesInTuft*share),blade:number[]=[],form:number[]=[],pos:number[]=[],index:number[]=[];
  for(let i=0;i<n;i++){
    // The first blades are the same in every ring, so a tuft thins out without moving.
    const at=[(r()-.5)*tuft*1.12,(r()-.5)*tuft*1.12,r()*6.283,(i+.5)/bladesInTuft],shape=[.016+.024*r()**1.5,.15+.85*r(),.1+.85*r(),r()],base=pos.length/3;
    const outline=segments===2?[[-1,0],[1,0],[-.82,.55],[.82,.55],[0,1]]:[[-1,0],[1,0],[0,1]];
    for(const [x,t] of outline){pos.push(x,t,0);blade.push(...at);form.push(...shape);}
    index.push(...(segments===2?[0,1,3,0,3,2,2,3,4]:[0,1,2]).map(v=>v+base));
  }
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(pos.map((_,i)=>i%3===1?1:0),3));
  g.setAttribute('blade',new T.Float32BufferAttribute(blade,4));g.setAttribute('bladeForm',new T.Float32BufferAttribute(form,4));
  g.setIndex(index);
  return g;
}

function bladeMaterial(turf:T.Texture){
  // The shader takes each blade's colour from the turf below it. Photographs use the plain colour.
  const m=new T.MeshStandardMaterial({name:'Blades of grass',color:0x66803a,roughness:.72,side:T.DoubleSide});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,windUniforms(),glow,{turf:{value:turf}});
    s.vertexShader=s.vertexShader.replace('#include <common>',/* glsl */`#include <common>
      ${wind}
      attribute vec4 blade, bladeForm, tuftAt;
      uniform sampler2D turf;
      varying vec4 vBlade;
      varying vec3 vRoot;
    `).replace('#include <beginnormal_vertex>',/* glsl */`
      float turn = tuftAt.w*6.2832, yaw = blade.z+turn;
      vec2 offset = mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*blade.xy;
      vec3 root = vec3(tuftAt.x+offset.x,tuftAt.y,tuftAt.z+offset.y);
      vec3 across = vec3(cos(yaw),0.,sin(yaw)), ahead = vec3(-across.z,0.,across.x);
      float away = distance(root,cameraPosition);
      float density = clamp(pow(2.7/max(away,.1),1.55),.04,1.);
      float shown = (1.-smoothstep(density*.84,density,blade.w))*(1.-smoothstep(10.5,13.,away));
      float t = position.y, tall = bladeForm.x*shown*(.78+.5*fract(tuftAt.w*17.3));
      vec3 lawn = textureLod(turf,vec2(root.x,-root.z)/${turfSize.toFixed(2)},4.5).rgb;
      vec3 objectNormal = normalize(vec3(0.,1.,0.)*.95+ahead*(bladeForm.y-.35)*.5+across*position.x*.28);
    `).replace('#include <begin_vertex>',/* glsl */`
      float gust = breezeGust(root.xz)*breezeStrength;
      float lean = bladeForm.y*t+bladeForm.z*t*t;
      vec3 transformed = root+across*position.x*.0019*pow(density,-.70)*(1.-.45*t)*step(.001,shown)
        +vec3(0.,1.,0.)*tall*t*(1.-.32*bladeForm.z*t)+ahead*tall*lean
        +vec3(1.,0.,.4)*tall*t*t*gust*(.22*sin(breezeTime*3.1+root.x*4.1-root.z*2.7)+.10*sin(breezeTime*7.7+bladeForm.w*40.));
      float dry = step(.93,bladeForm.w);
      float kind = fract(bladeForm.w*7.13);
      vec3 shade = (.80+.62*bladeForm.w)*mix(vec3(.80,1.06,.72),vec3(1.16,1.02,.86),kind);
      vBlade = vec4(lawn*mix(shade,vec3(1.85,1.50,1.10),dry),t);
      vRoot = root;
    `);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',/* glsl */`#include <common>
      varying vec4 vBlade;
      varying vec3 vRoot;
      uniform sampler2D glowMap;
      uniform float glowPower;
    `).replace('#include <map_fragment>',/* glsl */`
      // Mown turf is darker at the roots and catches the light at the tips.
      diffuseColor.rgb = vBlade.rgb*mix(.72,1.50,vBlade.w);
    `).replace('#include <normal_fragment_begin>',`
      float faceDirection = 1.;
      vec3 normal = normalize(vNormal);
      vec3 nonPerturbedNormal = normal;
    `).replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.specularColor *= .5*vBlade.w;').replace('#include <lights_fragment_begin>',/* glsl */`#include <lights_fragment_begin>
      #if NUM_DIR_LIGHTS > 0
        // Low sun shines through the blades toward the viewer.
        float behind = pow(max(0.,-dot(geometryViewDir,directLight.direction)),3.);
        reflectedLight.directDiffuse += directLight.color*diffuseColor.rgb*vec3(1.5,1.3,.5)*RECIPROCAL_PI*vBlade.w*(.18+1.1*behind);
      #endif
      ${glowLight('vRoot')}
    `).replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse *= mix(.72,1.,vBlade.w);\nreflectedLight.indirectSpecular *= .6*vBlade.w;')
      .replace('#include <opaque_fragment>',`#include <opaque_fragment>\n${ownShade}`);
  };
  m.customProgramCacheKey=()=>'blades of grass';
  return m;
}

function bakeBlades(g:T.InstancedBufferGeometry,at:Float32Array,tuftsShown:number){
  const {position:p,blade:b,bladeForm:f}=g.attributes,v=p.count,n=Math.min(tuftsShown,900),pos=new Float32Array(n*v*3),nor=new Float32Array(n*v*3),index=new Uint32Array(n*g.index!.count);
  for(let k=0;k<n;k++){
    const [x,y,z,w]=at.subarray(k*4),turn=w*6.2832,c=Math.cos(turn),s=Math.sin(turn);
    for(let i=0;i<v;i++){
      const yaw=b.getZ(i)+turn,t=p.getY(i),tall=f.getX(i),lean=f.getY(i)*t+f.getZ(i)*t*t,side=p.getX(i)*.0024*(1-.45*t);
      pos.set([x+c*b.getX(i)-s*b.getY(i)+Math.cos(yaw)*side-Math.sin(yaw)*tall*lean,y+tall*t*(1-.32*f.getZ(i)*t),z+s*b.getX(i)+c*b.getY(i)+Math.sin(yaw)*side+Math.cos(yaw)*tall*lean],(k*v+i)*3);
      nor.set([0,1,0],(k*v+i)*3);
    }
    for(let i=0;i<g.index!.count;i++)index[k*g.index!.count+i]=g.index!.getX(i)+k*v;
  }
  const out=new T.BufferGeometry();
  out.setAttribute('position',new T.BufferAttribute(pos,3));out.setAttribute('normal',new T.BufferAttribute(nor,3));
  out.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*v*2),2));out.setIndex(new T.BufferAttribute(index,1));
  return out;
}

export interface Lawn {group:T.Group;tend(eye:T.Vector3,budget:number):void;dispose():void}
/** Blades of grass wherever `mown` says so inside the given areas. */
export function growLawn(areas:readonly Rect[],mown:(x:number,y:number)=>boolean,level:number,turf:T.Texture):Lawn{
  const group=new T.Group(),material=bladeMaterial(turf),r=random(5303),at:number[]=[];
  group.name='Mown grass';
  for(const g of areas)for(let v=g.y+tuft/2;v<g.Y;v+=tuft)for(let u=g.x+tuft/2;u<g.X;u+=tuft){
    const e=tuft*.34;
    if(mown(u,v)&&mown(u-e,v)&&mown(u+e,v)&&mown(u,v-e)&&mown(u,v+e))at.push(u,level,-v,r());
  }
  const all=Float32Array.from(at),count=all.length/4,meshes=rings.map(({share,segments})=>{
    const g=tufts(share,segments),buffer=new T.InstancedBufferAttribute(new Float32Array(all.length),4);
    buffer.setUsage(T.DynamicDrawUsage);g.setAttribute('tuftAt',buffer);g.instanceCount=0;
    const m=new T.Mesh(g,material);
    m.frustumCulled=false;m.receiveShadow=true;m.name=group.name;
    m.userData.bake=()=>bakeBlades(g,buffer.array as Float32Array,g.instanceCount);
    // Blades would be drawn in the wrong place by passes with their own materials.
    m.layers.set(1);
    group.add(m);
    return m;
  });
  const last=new T.Vector3(1e9,0,0);
  let drawn=-1;
  return {group,
    tend(eye,budget){
      if(last.distanceToSquared(eye)<.04&&drawn===budget)return;
      last.copy(eye);drawn=budget;
      const n=rings.map(()=>0),into=meshes.map(m=>m.geometry.attributes.tuftAt as T.InstancedBufferAttribute);
      for(let i=0;i<count;i++){
        const d=Math.hypot(all[i*4]-eye.x,all[i*4+1]-eye.y,all[i*4+2]-eye.z)/budget,k=rings.findIndex(q=>d<q.until);
        if(k<0)continue;
        (into[k].array as Float32Array).set(all.subarray(i*4,i*4+4),n[k]++*4);
      }
      meshes.forEach((m,k)=>{
        into[k].clearUpdateRanges();into[k].addUpdateRange(0,n[k]*4);into[k].needsUpdate=true;
        m.geometry.instanceCount=n[k];m.visible=n[k]>0;
      });
    },
    dispose(){for(const m of meshes)m.geometry.dispose();material.dispose();},
  };
}
