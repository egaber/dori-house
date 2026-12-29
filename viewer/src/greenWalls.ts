import * as T from 'three';
import type { GardenScans } from './assets';
import type { Nursery,Tree } from './foliage';
import type { WallFace } from './gardenWalls';
import { glow,glowLight } from './glow';
import { random } from './materials';
import { drift } from './planting';
import type { LooseLeaf } from './plants';
import { live } from './stage';

// Ivy on a wall is two things: a dense mat with a photographed face, a hand deep and never
// flat, and separate leaves and shoots that stand off it. The mat covers the wall from any
// distance. The leaves give it depth and an uneven edge, and thin out as the visitor walks away.
const hang=.52,reach=4.6,trim=.035;
const smooth=(a:number,b:number,v:number)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
const up=new T.Vector3(0,1,0);

/** The outside of the ivy: `u` runs along the wall and `s` up it, over the top and down the other side. */
function outside(f:WallFace,seed:number){
  const across=f.axis==='x',along=new T.Vector3(across?1:0,0,across?0:-1),away=new T.Vector3(across?0:f.out,0,across?-f.out:0);
  const rise=f.top-f.bottom,cap=f.cap??0,thick=f.slim??1,length=rise+(cap?cap+hang:0),broad=drift(seed),fine=drift(seed+9),fray=drift(seed+23);
  function cover(u:number,s:number,h:number){
    let c=1;
    if(f.loose[0])c=Math.min(c,smooth(0,.16,u-f.lo-.05*fray(u*3,s*4)));
    if(f.loose[1])c=Math.min(c,smooth(0,.16,f.hi-u-.05*fray(u*3,s*4)));
    if(!cap)c=Math.min(c,smooth(0,.07,f.top-h));
    else if(s>rise+cap)c=Math.min(c,smooth(0,.12,hang*(.32+.66*fray(u*1.9,3.7))-(s-rise-cap)));
    for(const r of f.bare)c=Math.min(c,smooth(trim,trim+.09,Math.hypot(Math.max(r.x-u,u-r.X,0),Math.max(r.y-h,h-r.Y,0))-.05*fray(u*4.6,h*4.6)));
    return c;
  }
  return {along,away,rise,length,at(u:number,s:number,p:T.Vector3,n:T.Vector3){
    const a=(cap?smooth(rise-.06,rise+.06,s)+smooth(rise+cap-.06,rise+cap+.06,s):0)*Math.PI/2;
    const h=f.bottom+Math.min(s,rise)-Math.max(0,s-rise-cap),c=cover(u,s,h),deep=.55*broad(u*1.25,s*1.25)+.45*fine(u*4.2,s*4.2);
    n.copy(away).multiplyScalar(Math.cos(a)).addScaledVector(up,Math.sin(a));
    if(across)p.set(u,h,-f.line);else p.set(f.line,h,-u);
    p.addScaledVector(away,-Math.min(Math.max(0,s-rise),cap)).addScaledVector(n,c*thick*(.03+.095*deep+.03*Math.sin(a))-.02*(1-c));
    // The outside of a bend is longer than the wall inside it. Without this, the picture would stretch there.
    return {cover:c,deep,h,run:s+a*.10};
  }};
}
type Outside=ReturnType<typeof outside>;

/** Even steps from `lo` to `hi`, moved so that lines fall on all of the `edges`. */
function lines(lo:number,hi:number,step:number,edges:number[]){
  const stops=[lo,...edges.filter(e=>e>lo+.02&&e<hi-.02).sort((a,b)=>a-b),hi].filter((v,i,all)=>!i||v-all[i-1]>.015);
  return stops.flatMap((b,i)=>{
    if(!i)return [b];
    const a=stops[i-1],n=Math.max(1,Math.round((b-a)/step));
    return Array.from({length:n},(_,k)=>a+(b-a)*(k+1)/n);
  });
}
function mat(f:WallFace,skin:Outside,m:T.Material){
  // The edges of windows and doors run along the lines of the mesh, so that nothing hangs into the opening.
  const us=lines(f.lo,f.hi,.125,f.bare.flatMap(r=>[r.x-trim,r.X+trim])),ss=lines(0,skin.length,.105,f.bare.flatMap(r=>[r.y-trim-f.bottom,r.Y+trim-f.bottom]).filter(s=>s<skin.rise));
  const nu=us.length-1,ns=ss.length-1,p=new T.Vector3(),n=new T.Vector3(),cover:number[]=[];
  const pos:number[]=[],uv:number[]=[],color:number[]=[],index:number[]=[],turn=new T.Vector3().crossVectors(skin.along,up).dot(skin.away)<0,shift=f.line*.37,crest=skin.at(f.lo,skin.rise+(f.cap??0)/2,p,n).run;
  for(let j=0;j<=ns;j++)for(let i=0;i<=nu;i++){
    const u=us[i],s=ss[j],q=skin.at(u,s,p,n);
    // Below the ground a lightwell gets darker with depth. Everywhere, hollows are darker than the leaves in front of them.
    const deep=f.bottom<-1?.74+.34*smooth(f.bottom,-.2,q.h):.66+.34*smooth(0,.55,s),shade=(.72+.44*q.deep)*deep;
    pos.push(p.x,p.y,p.z);uv.push(u+shift,q.run<crest?q.run:2*crest-q.run);color.push(shade,shade,shade,1);cover.push(q.cover);
  }
  for(let j=0;j<ns;j++)for(let i=0;i<nu;i++){
    const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1,u=(us[i]+us[i+1])/2,h=f.bottom+(ss[j]+ss[j+1])/2;
    if(ss[j]<skin.rise&&f.bare.some(r=>u>r.x-trim&&u<r.X+trim&&h>r.y-trim&&h<r.Y+trim))continue;
    for(const t of [[a,b,d],[a,d,c]])if(t.some(v=>cover[v]>.02))index.push(...(turn?[t[0],t[2],t[1]]:t));
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(color,4));
  g.setIndex(index);g.computeVertexNormals();
  const mesh=new T.Mesh(g,m);
  mesh.name='Ivy on a wall';mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}

/** Leaves and shoots between two points along the wall, measured from `origin`. */
function leavesOn(f:WallFace,skin:Outside,lo:number,hi:number,density:number,origin:T.Vector3,r:()=>number):LooseLeaf[]{
  const out:LooseLeaf[]=[],p=new T.Vector3(),n=new T.Vector3(),t=new T.Vector3(),side=new T.Vector3(),bell=()=>(r()+r()+r()-1.5)/1.5;
  const push=(at:T.Vector3,along:T.Vector3,face:T.Vector3,length:number,hue:number,sky:number)=>
    out.push({at:at.clone().sub(origin),along:along.clone().normalize(),face:face.clone().normalize(),up:n.clone().addScaledVector(up,.45).normalize(),length,hue,sky});
  // Leaves hang. On top of the wall they lean to either side.
  const fall=()=>{t.set(0,-1,0).addScaledVector(n,n.y);if(t.lengthSq()<.2)t.copy(skin.away).multiplyScalar(r()<.5?-1:1);t.normalize();side.crossVectors(n,t);};
  for(let k=Math.round((hi-lo)*skin.length*density);k>0;k--){
    const u=lo+(hi-lo)*r(),q=skin.at(u,skin.length*r(),p,n);
    if(q.cover<.22+.5*r())continue;
    fall();
    const a=bell()*1.15,lift=.18+.5*r(),along=t.clone().multiplyScalar(Math.cos(a)).addScaledVector(side,Math.sin(a)).multiplyScalar(Math.cos(lift)).addScaledVector(n,Math.sin(lift));
    push(p.addScaledVector(n,-.006),along,n.clone().addScaledVector(up,.25+.3*r()).addScaledVector(side,bell()*.5),.046+.040*r(),r()*1.5-.95,.55+.42*q.deep);
  }
  // Young shoots reach out, then bend under their own weight. Most of them stand along the top.
  const reaching=Math.round((hi-lo)*skin.length*density*.06),standing=f.cap?Math.round((hi-lo)*density*.24):0;
  for(let k=reaching+standing;k>0;k--){
    const crown=k<=standing,u=lo+(hi-lo)*r(),q=skin.at(u,crown?skin.rise-.05+((f.cap??0)+.1)*r():skin.length*r(),p,n);
    if(q.cover<.6)continue;
    fall();
    const way=n.clone().multiplyScalar(crown?.35:.7).addScaledVector(up,crown?.55+.5*r():.25+.55*r()).addScaledVector(side,bell()*1.3).normalize(),count=(crown?2:4)+Math.floor(5*r());
    for(let i=0;i<count;i++){
      const e=i/count,s=i%2?1:-1;
      p.addScaledVector(way,(crown?.012:.020)+.010*r());way.y-=.11;way.normalize();
      const along=way.clone().multiplyScalar(.55).addScaledVector(side,s*(.75-.3*e)).addScaledVector(up,crown?.1:-.25);
      // Seen from the garden, the leaves on top of a wall show their faces and not their edges.
      const face=crown?skin.away.clone().multiplyScalar(r()<.5?.8:-.8).addScaledVector(up,.30+.3*r()).addScaledVector(side,bell()):up.clone().multiplyScalar(.7).addScaledVector(n,.6);
      push(p,along,face,(.070-.036*e)*(.85+.3*r()),-.1+1.05*e*(.6+.4*r()),.80+.18*e);
    }
  }
  return out;
}

/** The photographed ivy, without a pattern that repeats along the wall. */
export function ivyMaterial({map,normalMap}:GardenScans['ivy']){
  const m=new T.MeshStandardMaterial({name:'Ivy',map,normalMap,roughness:.60,vertexColors:true});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,glow);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vIvy;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvIvy = (modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',/* glsl */`#include <common>
      varying vec3 vIvy;
      uniform sampler2D glowMap;
      uniform float glowPower;
      float ivyNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453);
        return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
      }`).replace('#include <map_fragment>',/* glsl */`
      // The other picture is a mirror image, so its leaves hang the same way.
      vec2 ivyB = vec2(.37-vMapUv.x*1.09,vMapUv.y*1.09+.61);
      float ivyMix = smoothstep(.46,.54,ivyNoise(vMapUv*2.3+7.)*.62+ivyNoise(vMapUv*6.7)*.38);
      float ivyAge = ivyNoise(vMapUv*.55)*.6+ivyNoise(vMapUv*1.6+3.)*.4-.5;
      diffuseColor.rgb *= mix(texture2D(map,vMapUv).rgb,texture2D(map,ivyB).rgb,ivyMix)*(1.+.42*ivyAge)*mix(vec3(1.17,1.06,.80),vec3(1.40,1.14,.58),max(0.,ivyAge)*1.3);
    `).replace('#include <normal_fragment_maps>',/* glsl */`#include <normal_fragment_maps>
      vec3 ivyN = texture2D(normalMap,ivyB).xyz*2.-1.;
      normal = normalize(tbn*mix(mapN,vec3(-ivyN.x,ivyN.yz),ivyMix));
    `).replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.specularColor *= .5;\nmaterial.specularF90 = .25;')
      .replace('#include <lights_fragment_begin>',`#include <lights_fragment_begin>\n${glowLight('vIvy','exp(-2.2*max(0.,vIvy.y))*step(-.5,vIvy.y)')}`);
  };
  m.customProgramCacheKey=()=>'ivy on walls';
  return m;
}

const look={through:[1.9,1.6,.6] as [number,number,number],pale:.10,gloss:.58};
/** A climber over all of the given walls. `density` is the number of loose leaves on a square metre. */
export function greenWall(name:string,faces:readonly WallFace[],nursery:Nursery,ivy:T.Material,density:number){
  const group=new T.Group(),plants=new T.Group(),trees:Tree[]=[];
  group.name=name;plants.name=`${name}, leaves`;
  faces.forEach((f,k)=>{
    // Walls in one plane share their hollows, so that no gap opens where one meets the next.
    const seed=6101+k*37,skin=outside(f,6101+Math.round(f.line*20)*7+(f.axis==='x'?3:0)+f.out),r=random(seed),n=Math.max(1,Math.round((f.hi-f.lo)/reach));
    group.add(mat(f,skin,ivy));
    for(let j=0;j<n;j++){
      const lo=f.lo+(f.hi-f.lo)*j/n,hi=f.lo+(f.hi-f.lo)*(j+1)/n,mid=(lo+hi)/2,origin=new T.Vector3(f.axis==='x'?mid:f.line,f.bottom,f.axis==='x'?-f.line:-mid);
      const {mesh,keep}=nursery.clothe('ivy on a wall',nursery.plants.loose('ivy',leavesOn(f,skin,lo,hi,density,origin,r),seed+j),look),spray=new T.Group();
      // It comes and goes with the distance, so it must stay on the list of what is drawn.
      spray.add(mesh);spray.position.copy(origin);plants.add(live(spray));
      trees.push({group:spray,leaves:mesh,detail(distance,budget){
        // Beyond this the mat alone looks the same.
        spray.visible=distance<22;
        keep(T.MathUtils.clamp(budget*(4.2/Math.max(.1,distance))**1.7,.16,budget));
      },dispose(){mesh.geometry.dispose();}});
    }
  });
  group.add(plants);
  return {group,plants,trees,dispose(){
    group.removeFromParent();
    for(const t of trees)t.dispose();
    group.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
  }};
}
export type GreenWall=ReturnType<typeof greenWall>;
