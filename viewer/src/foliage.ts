import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { breeze } from './breeze';
import { glow,glowLight } from './glow';
import { random } from './materials';
import type { Litter } from './planting';
import { bakeHerbs,bakeLeaves,leafIndices,type CrownKind,type HerbKind,type PlantLibrary } from './plants';

// One wind for the whole garden. Gusts cross it from the west, trees bend with the
// square of their height, branches follow a little later, and leaves shiver on their stalks.
export const wind=/* glsl */`
uniform float breezeTime, breezeStrength;
float breezeGust(vec2 p) {
  return .55+.45*sin(.62*breezeTime-.38*p.x+.21*p.y+1.6*sin(.19*breezeTime+.07*p.y));
}
vec3 breezeSway(vec3 p, float height) {
  float gust = breezeGust(p.xz), t = breezeTime;
  float bend = min(height*height*.0017,.05)*(.35+.65*sin(1.9*t-.55*p.x+.4*p.z))*gust;
  float limb = smoothstep(.4,2.6,height)*.011*(.4+gust);
  return breezeStrength*(vec3(bend,0.,bend*.35)+limb*vec3(
    sin(2.7*t+2.3*p.x+1.1*p.y),.7*sin(3.4*t+1.9*p.z+2.1*p.x),sin(3.1*t+2.6*p.z+1.4*p.y)));
}
`;
export const windUniforms=()=>({breezeTime:breeze.time,breezeStrength:breeze.strength});

export interface LeafLook {
  /** Colour of the light that comes through a leaf, relative to its upper side. */
  through:[number,number,number];
  /** Paler underside, 0 to 1. Olive leaves are silver below. */
  pale:number;
  gloss:number;
  tint?:[number,number,number];
}
// All plants share one material. With one for each of them, the renderer would load a hundred materials
// in every frame. What differs between two plants comes in attributes that hold one value for a whole
// draw call: which of the leaves to draw, the light that comes through them, and their colour and gloss.
type Four=[number,number,number,number];
const slot={form:13,sun:14,face:15};
const give=(r:T.WebGLRenderer,at:number,v:Four)=>(r.getContext() as WebGL2RenderingContext).vertexAttrib4f(at,...v);

// Petioles follow the scaled tree. The leaf itself keeps its true shape and size.
const crownVertex={declare:/* glsl */`
attribute vec4 leafOffset, leafCrown;
// The share of the leaves to draw, how much larger they are in return, the longest leaf, and the number of all leaves.
layout(location = ${slot.form}) in vec4 leafForm;
mat3 leafFrame() {
  return mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz));
}
float leafHue() { return leafOffset.w; }
`,place:/* glsl */`
mat3 leafTurn = leafFrame();
vec4 leafWorld = modelMatrix*vec4(position,1.);
float leafRank = floor(float(gl_VertexID)/6.)/leafForm.w;
float leafScale = leafForm.z*leafForm.y*clamp((leafForm.x-leafRank)/(leafForm.x*.06),0.,1.);
vec3 leafReach = leafTurn*leafOffset.xyz*leafScale;
float restless = leafOffset.w*3.7+dot(leafWorld.xyz,vec3(7.1,5.3,6.7));
float gusty = breezeGust(leafWorld.xz);
float leafHeight = leafWorld.y-modelMatrix[3].y;
// Leaves brushing the visitor's face step aside.
leafReach *= smoothstep(.22,.75,distance(leafWorld.xyz,cameraPosition));
leafWorld.xyz += leafReach+breezeSway(leafWorld.xyz,leafHeight);
leafWorld.xyz += breezeStrength*length(leafReach)*(leafTurn*normal*sin(breezeTime*(6.+2.4*leafOffset.w)+restless)*(.05+.20*gusty*gusty)
  +vec3(.5,.1,.3)*sin(breezeTime*2.3+restless*.4)*.12*gusty);
`};
// Many copies of one low plant: position and scale, then turn, hue and stretch.
const herbVertex={declare:/* glsl */`
attribute vec4 leafOffset, leafCrown, herbAt, herbTurn;
mat3 leafFrame() {
  return mat3(herbTurn.x,0.,-herbTurn.y,0.,1.,0.,herbTurn.y,0.,herbTurn.x);
}
float leafHue() { return clamp(leafOffset.w*.7+herbTurn.z,-1.,1.); }
`,place:/* glsl */`
mat3 leafTurn = leafFrame();
vec3 leafReach = leafTurn*(position*vec3(1.,herbTurn.w,1.))*herbAt.w;
vec4 leafWorld = vec4(herbAt.xyz+leafReach,1.);
float leafHeight = leafReach.y;
float restless = leafOffset.w*4.1+dot(herbAt.xz,vec2(5.3,7.9));
float gusty = breezeGust(leafWorld.xz);
float slender = leafHeight*leafHeight+dot(leafReach.xz,leafReach.xz)*.6;
leafWorld.xyz += breezeStrength*slender*(vec3(1.,-.25,.4)*(.05+.15*gusty)*(.4+.6*sin(1.7*breezeTime-.6*herbAt.x+restless*.3))
  +vec3(.6,.2,.8)*.05*sin(breezeTime*(4.3+leafOffset.w)+restless*2.));
`};
const project=/* glsl */`
vec4 mvPosition = viewMatrix*leafWorld;
gl_Position = projectionMatrix*mvPosition;
`;
/** Plants know how much sky each leaf sees. The picture's own occlusion may add only this much to it. */
export const ownShade='gl_FragColor.a = .25;';
function replace(shader:string,from:string,to:string){
  if(!shader.includes(from))throw new Error(`Foliage shader: ${from} is missing`);
  return shader.replace(from,()=>to);
}
const chunk=(name:string)=>`#include <${name}>`;

type LeafKind='leaves'|'herbs';
const leafVertex={leaves:crownVertex,herbs:herbVertex};
function leafMaterial(map:T.Texture,kind:LeafKind){
  const m=new T.MeshStandardMaterial({name:kind==='leaves'?'Leaves':'Low plants',map,roughness:.6,side:T.DoubleSide,alphaTest:.42}),{declare,place}=leafVertex[kind];
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,windUniforms(),glow);
    let v=replace(s.vertexShader,chunk('common'),`${chunk('common')}\n${wind}\n${declare}
      // Light through the leaf, and how pale it is below. Then its tint and its gloss.
      layout(location = ${slot.sun}) in vec4 leafSun;
      layout(location = ${slot.face}) in vec4 leafFace;
      varying vec3 vCrown, vPlace;
      varying vec2 vLeaf;
      varying vec4 vSun, vFace;`);
    v=replace(v,chunk('defaultnormal_vertex'),'vec3 transformedNormal = mat3(viewMatrix)*(leafFrame()*objectNormal);');
    v=replace(v,chunk('begin_vertex'),`${place}
      vec3 transformed = vec3(position);
      vCrown = (viewMatrix*vec4(leafTurn*leafCrown.xyz,0.)).xyz;
      vLeaf = vec2(leafCrown.w,leafHue());
      // No lantern shines down into a lightwell.
      vPlace = vec3(leafWorld.x,leafWorld.y<-.5?9.:leafHeight,leafWorld.z);
      vSun = leafSun;
      vFace = leafFace;`);
    v=replace(v,chunk('project_vertex'),project);
    s.vertexShader=replace(v,chunk('worldpos_vertex'),'vec4 worldPosition = leafWorld;');
    let f=replace(s.fragmentShader,chunk('common'),`${chunk('common')}
      varying vec3 vCrown, vPlace;
      varying vec2 vLeaf;
      varying vec4 vSun, vFace;
      uniform float glowPower;
      uniform sampler2D glowMap;`);
    f=replace(f,chunk('map_fragment'),/* glsl */`
      vec4 leaf = texture2D(map,vMapUv);
      vec2 px = vMapUv*vec2(textureSize(map,0)), sx = dFdx(px), sy = dFdy(px);
      // Small leaves would thin out in the mipmaps. Keep the area they cover.
      leaf.a *= 1.+.24*max(0.,.5*log2(max(dot(sx,sx),dot(sy,sy))));
      vec3 upper = leaf.rgb*(1.+.26*vLeaf.y)*mix(vec3(1.),vec3(1.16,1.04,.72),max(0.,vLeaf.y*vLeaf.y*vLeaf.y))*vFace.rgb;
      vec3 lower = mix(upper*vec3(1.06,1.05,1.10),vec3(dot(upper,vec3(.4,.5,.1)))*vec3(1.45,1.55,1.45)+.02,vSun.a);
      diffuseColor *= vec4(gl_FrontFacing?upper:lower,leaf.a);
    `);
    f=replace(f,chunk('roughnessmap_fragment'),'float roughnessFactor = vFace.a;');
    f=replace(f,chunk('normal_fragment_begin'),`${chunk('normal_fragment_begin')}
      vec3 leafFace = normal;
      normal = normalize(leafFace+.62*normalize(vCrown));
    `);
    f=replace(f,chunk('lights_physical_fragment'),`${chunk('lights_physical_fragment')}\nmaterial.specularColor *= .55;`);
    f=replace(f,chunk('lights_fragment_begin'),/* glsl */`${chunk('lights_fragment_begin')}
      #if NUM_DIR_LIGHTS > 0
        // The sun behind this leaf shines through it.
        reflectedLight.directDiffuse += directLight.color*max(0.,-dot(leafFace,directLight.direction))*upper*vSun.rgb*RECIPROCAL_PI;
        // Sunlight handed on from leaf to leaf keeps the inside of the crown green instead of black.
        reflectedLight.directDiffuse += directionalLights[0].color*upper*vSun.rgb*(.055+.17*vLeaf.x)*RECIPROCAL_PI;
      #endif
      ${glowLight('vPlace','exp(-2.2*max(0.,vPlace.y))')}
    `);
    f=replace(f,chunk('aomap_fragment'),/* glsl */`
      float openSky = mix(.26,1.,vLeaf.x);
      reflectedLight.indirectDiffuse *= openSky;
      reflectedLight.indirectSpecular *= openSky*openSky;
    `);
    s.fragmentShader=replace(f,chunk('opaque_fragment'),`${chunk('opaque_fragment')}\n${ownShade}`);
  };
  m.customProgramCacheKey=()=>`garden ${kind}`;
  return m;
}
function leafShadow(map:T.Texture,kind:LeafKind){
  const m=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map,alphaTest:.42,side:T.DoubleSide}),{declare,place}=leafVertex[kind];
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,windUniforms());
    s.vertexShader=replace(replace(replace(s.vertexShader,chunk('common'),`${chunk('common')}\n${wind}\n${declare}`),
      chunk('begin_vertex'),`${place}\nvec3 transformed = vec3(position);`),chunk('project_vertex'),project);
  };
  m.customProgramCacheKey=()=>`shadows of garden ${kind}`;
  return m;
}
/** Bends any material with the wind, in step with the leaves around it. */
export function swaying<M extends T.Material>(m:M,key:string){
  m.userData.sways=true;
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,windUniforms());
    s.vertexShader=replace(replace(s.vertexShader,chunk('common'),`${chunk('common')}\n${wind}`),chunk('begin_vertex'),/* glsl */`
      vec3 transformed = vec3(position);
      vec4 swayWorld = modelMatrix*vec4(position,1.);
      vec3 swayScale = vec3(dot(modelMatrix[0],modelMatrix[0]),dot(modelMatrix[1],modelMatrix[1]),dot(modelMatrix[2],modelMatrix[2]));
      transformed += (breezeSway(swayWorld.xyz,swayWorld.y-modelMatrix[3].y)*mat3(modelMatrix))/swayScale;
    `);
  };
  m.customProgramCacheKey=()=>`swaying ${key}`;
  return m;
}

export type BarkMaps=Record<'olive'|'shade'|'feather'|'plain',{map:T.Texture;normalMap:T.Texture}>;
/** `least` is the smallest share of leaves drawn from afar. Few long withies cannot be thinned as much as a crown of small leaves. */
export interface Species {crown:CrownKind;leaf:string;size?:number;bark:keyof BarkMaps;look:LeafLook;bloom?:{picture:string;look:LeafLook};fruit?:Fruit;least?:number}
type Fruit=keyof typeof fruits;
/** What hangs in the crowns: how many, their colour, gloss, width and height in metres, and a small point below or a crown. */
const fruits={
  lemon:{count:34,color:0xf1c232,gloss:.48,w:.029,h:.036,tip:.007,flare:0},
  orange:{count:44,color:0xf08a1c,gloss:.52,w:.037,h:.036,tip:0,flare:0},
  pomegranate:{count:26,color:0xb5322b,gloss:.45,w:.043,h:.041,tip:0,flare:.020},
} as const;
const petal=(r:number,g:number,b:number):LeafLook=>({through:[r,g,b],pale:0,gloss:.7});
export const species={
  olive:{crown:'olive',leaf:'olivetwig',bark:'olive',look:{through:[.72,.78,.42],pale:.40,gloss:.66}},
  shade:{crown:'shade',leaf:'laurel',bark:'shade',look:{through:[2.1,1.6,.55],pale:.12,gloss:.56}},
  feather:{crown:'feather',leaf:'leaflet',bark:'feather',look:{through:[2.1,1.7,.6],pale:.15,gloss:.60}},
  citrus:{crown:'citrus',leaf:'laurel',bark:'plain',look:{through:[2.2,1.8,.5],pale:.10,gloss:.54},fruit:'lemon'},
  orange:{crown:'citrus',leaf:'laurel',bark:'plain',look:{through:[2.0,1.7,.5],pale:.10,gloss:.50,tint:[.88,.95,.92]},fruit:'orange'},
  pomegranate:{crown:'myrtle',leaf:'birch',size:.82,bark:'plain',look:{through:[2.2,1.8,.5],pale:.08,gloss:.54,tint:[.86,.98,.66]},fruit:'pomegranate'},
  myrtle:{crown:'myrtle',leaf:'birch',bark:'plain',look:{through:[2.1,1.7,.55],pale:.10,gloss:.60},bloom:{picture:'crape',look:petal(1.1,.9,1)}},
  column:{crown:'column',leaf:'laurel',size:.92,bark:'plain',look:{through:[1.7,1.5,.6],pale:.10,gloss:.58}},
  willow:{crown:'willow',leaf:'willow',bark:'plain',look:{through:[1.9,1.8,.6],pale:.26,gloss:.62},least:.5},
  pittosporum:{crown:'shrub',leaf:'laurel',bark:'plain',look:{through:[2.1,1.7,.5],pale:.10,gloss:.55}},
  plumbago:{crown:'shrub',leaf:'birch',bark:'plain',look:{through:[2.1,1.7,.5],pale:.10,gloss:.62},bloom:{picture:'plumbago',look:petal(.9,.95,1.1)}},
  ivy:{crown:'climber',leaf:'ivy',bark:'plain',look:{through:[1.9,1.6,.6],pale:.10,gloss:.58}},
  bougainvillea:{crown:'bougain',leaf:'vine',bark:'plain',look:{through:[2.1,1.7,.5],pale:.10,gloss:.62},bloom:{picture:'bract',look:petal(1.5,.8,1.1)}},
} satisfies Record<string,Species>;
export type SpeciesId=keyof typeof species;
const herbs:Record<HerbKind,LeafLook>={
  agapanthus:{through:[1.6,1.6,.8],pale:.05,gloss:.52},lavender:{through:[1.2,1.2,1.1],pale:.25,gloss:.80},
  fountain:{through:[1.8,1.6,.9],pale:0,gloss:.66},mondo:{through:[1.6,1.6,.7],pale:0,gloss:.55},
  gazania:{through:[1.5,1.3,.8],pale:.35,gloss:.66},vinca:{through:[1.5,1.3,.9],pale:.10,gloss:.56},
  fern:{through:[1.9,1.7,.6],pale:.05,gloss:.62},arum:{through:[1.7,1.6,.6],pale:.10,gloss:.46},
};

export interface Tree {
  group:T.Group;
  leaves:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
  /** Draw fewer, larger leaves from a distance. */
  detail(distance:number,budget:number):void;
  dispose():void;
}
export interface HerbSpot {x:number;y:number;size:number;turn:number;hue?:number;stretch?:number;level?:number}
/** Position and size of each copy, then its turn, hue and stretch. */
function planted(spots:HerbSpot[]){
  const at=new Float32Array(spots.length*4),turn=new Float32Array(spots.length*4);
  spots.forEach((s,i)=>{at.set([s.x,s.level??-.045,-s.y,s.size],i*4);turn.set([Math.cos(s.turn),Math.sin(s.turn),s.hue??0,s.stretch??1],i*4);});
  return {at,turn};
}
/** The room that copies of this plant take up. The renderer sees only the first of them. */
function extent(source:T.BufferGeometry,spots:HerbSpot[],bounds=new T.Box3()){
  const {center,radius}=source.boundingSphere??(source.computeBoundingSphere(),source.boundingSphere!),reach=center.length()+radius,spot=new T.Vector3();
  for(const {x,y,size,stretch=1,level=0} of spots){
    const r=reach*size*Math.max(1,stretch)+.1;
    bounds.expandByPoint(spot.set(x-r,level-r,-y-r)).expandByPoint(spot.set(x+r,level+r,-y+r));
  }
  return bounds;
}
function enclose(g:T.BufferGeometry,box:T.Box3){g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere());}
export class Nursery {
  private barks=new Map<string,T.MeshStandardMaterial>();
  private woodShadow=swaying(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),'bark shadow');
  private harvest=new Map<Fruit,T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>>();
  private paints:Record<LeafKind,{seen:T.MeshStandardMaterial;shadow:T.MeshDepthMaterial}>;
  constructor(readonly plants:PlantLibrary,readonly atlas:T.Texture,private bark:BarkMaps){
    const paint=(kind:LeafKind)=>({seen:leafMaterial(atlas,kind),shadow:leafShadow(atlas,kind)});
    this.paints={leaves:paint('leaves'),herbs:paint('herbs')};
  }
  /** A mesh in the shared leaf material that looks its own way. */
  private green(kind:LeafKind,name:string,g:T.BufferGeometry,{through,pale,gloss,tint=[1,1,1]}:LeafLook){
    const {seen,shadow}=this.paints[kind],m=new T.Mesh(g,seen),sun:Four=[...through,pale],face:Four=[...tint,gloss];
    m.name=name;m.castShadow=m.receiveShadow=true;m.customDepthMaterial=shadow;
    m.onBeforeRender=r=>{give(r,slot.sun,sun);give(r,slot.face,face);};
    return m;
  }
  private wood(kind:keyof BarkMaps){
    let m=this.barks.get(kind);
    if(!m){
      m=swaying(new T.MeshStandardMaterial({name:`Bark, ${kind}`,...this.bark[kind],roughness:.93}),'bark');
      m.normalScale.setScalar(kind==='plain'?.8:1.15);
      if(kind==='olive')m.color.setRGB(1.5,1.45,1.38);
      this.barks.set(kind,m);
    }
    return m;
  }
  /** One tree's own share of the common leaf buffers, with its own level of detail. */
  private foliage(id:string,source:T.BufferGeometry,look:LeafLook,least=.16){
    const g=new T.BufferGeometry(),{leaves:count,longest}=source.userData as {leaves:number;longest:number};
    for(const [name,a] of Object.entries(source.attributes))g.setAttribute(name,a);
    g.setIndex(source.index);g.boundingSphere=source.boundingSphere;g.boundingBox=source.boundingBox;g.userData=source.userData;
    const seen:Four=[1,1,longest,count],few:Four=[...seen],mesh=this.green('leaves',`Leaves, ${id}`,g,look),dress=mesh.onBeforeRender;
    const draw=(r:T.WebGLRenderer,form:Four)=>{give(r,slot.form,form);g.setDrawRange(0,Math.ceil(count*form[0])*leafIndices);};
    // Shadows and mirror images are blurred. Fewer, larger leaves look the same in them.
    mesh.onBeforeRender=(r,scene,camera,...rest)=>{dress.call(mesh,r,scene,camera,...rest);draw(r,camera.userData.coarse?few:seen);};
    mesh.onBeforeShadow=r=>draw(r,few);
    // A photograph has to hold every triangle of the garden at once.
    mesh.userData.bake=()=>{const share=Math.min(.36,seen[0]*.7);return bakeLeaves(g,share,share**-.44,mesh.matrixWorld);};
    const set=(form:Four,keep:number)=>{form[0]=keep;form[1]=keep**-.44;};
    return {mesh,keep(share:number){
      share=Math.max(share,least);
      set(seen,share);set(few,Math.min(share,.42));
    }};
  }
  private fruit(kind:Fruit,crown:CrownKind){
    const known=this.harvest.get(kind);
    if(known)return known;
    const {count,color,gloss,w,h,tip,flare}=fruits[kind],{at,sky,count:n,height}=this.plants.crown(crown),r=random(77),one=new T.SphereGeometry(1,12,9),p=one.attributes.position,pos:number[]=[],index:number[]=[],v=new T.Vector3(),turn=new T.Euler();
    // A small nipple at the lower end tells a lemon from an orange. A pomegranate keeps the calyx of its flower there.
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),low=y<-.9,open=low&&flare?(y<-.99?0:1.15):1;
      p.setXYZ(i,p.getX(i)*w*open,y*h-(low?tip+(y<-.99?0:flare):0),p.getZ(i)*w*open);
    }
    for(let k=0,tries=0;k<count&&tries<9000;tries++){
      const i=Math.floor(r()*n),y=at[i*3+1];
      if(sky[i]<90||sky[i]>225||y<height*.30||y>height*.82)continue;
      const base=pos.length/3;
      turn.set((r()-.5)*.7,r()*6.28,(r()-.5)*.7);
      for(let j=0;j<p.count;j++){v.fromBufferAttribute(p,j).applyEuler(turn);pos.push(at[i*3]+v.x,y-.055+v.y,at[i*3+2]+v.z);}
      for(const j of one.index!.array)index.push(base+j);
      k++;
    }
    one.dispose();
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index);g.computeVertexNormals();
    const fruit=new T.Mesh(g,swaying(new T.MeshStandardMaterial({name:`Fruit, ${kind}`,color,roughness:gloss}),'fruit'));
    fruit.name=`Fruit, ${kind}`;fruit.receiveShadow=true;
    this.harvest.set(kind,fruit);
    return fruit;
  }
  place(id:SpeciesId,at:T.Vector3,scale:T.Vector3,turn:number):Tree{
    const s:Species=species[id],group=new T.Group(),leaves=this.foliage(id,this.plants.leaves(s.crown,s.leaf,s.size),s.look,s.least);
    const wood=new T.Mesh(this.plants.wood(s.crown),this.wood(s.bark)),all=[leaves];
    wood.name=`Trunk and branches, ${id}`;wood.castShadow=wood.receiveShadow=true;wood.customDepthMaterial=this.woodShadow;
    if(s.bloom)all.push(this.foliage(`${id} in flower`,this.plants.leaves(s.crown,s.bloom.picture,1,true),s.bloom.look,.45));
    group.name=id;group.position.copy(at);group.rotation.y=turn;group.scale.copy(scale);
    group.add(wood,...all.map(a=>a.mesh));
    if(s.fruit)group.add(this.fruit(s.fruit,s.crown).clone());
    // Shrubs are looked at from above and up close, but there are many of them.
    const near=s.crown==='shrub'?3.2:s.crown==='climber'||s.crown==='bougain'?4.4:5.2;
    return {group,leaves:leaves.mesh,
      detail(distance,budget){
        const share=T.MathUtils.clamp(budget*(near/Math.max(.1,distance))**1.7,.16,budget);
        for(const a of all)a.keep(share);
      },
      dispose(){for(const {mesh} of all)mesh.geometry.dispose();},
    };
  }
  /** Leaves on something other than a plant. `keep` draws only a share of them. */
  clothe(name:string,leaves:T.BufferGeometry,look:LeafLook){return this.foliage(name,leaves,look);}
  tree(id:SpeciesId,x:number,y:number,height:number,reach:number,turn:number){
    const c=this.plants.crown(species[id].crown),w=reach/c.reach;
    // The scans stand on a plate of ground, which belongs below ours.
    return this.place(id,new T.Vector3(x,c.trunk?-.16:-.05,-y),new T.Vector3(w,height/c.height,w),turn);
  }
  bed(kind:HerbKind,spots:HerbSpot[]){return this.copies(`Bed of ${kind}`,this.plants.herb(kind),herbs[kind],spots);}
  /** Leaves dropped on the lawn and the paving: a few of each kind, so all of them share one mesh. */
  litter(kinds:readonly Litter[]){
    const heaps=kinds.flatMap(({picture,length,tint,spots})=>[0,1].map(v=>{
      const some=spots.filter((_,i)=>i%2===v);
      return {source:this.plants.fallen(picture,v,length),tint,spots:some,...planted(some)};
    }));
    const look:LeafLook={through:[1,1,.6],pale:0,gloss:.8},g=new T.BufferGeometry(),bounds=new T.Box3(),index:number[]=[];
    const names=Object.keys(heaps[0].source.attributes),corners=Object.fromEntries([...names,'herbAt','herbTurn','leafFace'].map(n=>[n,[] as number[]]));
    let first=0;
    for(const {source,tint,spots,at,turn} of heaps){
      const n=source.attributes.position.count;
      extent(source,spots,bounds);
      for(let k=0;k<at.length;k+=4){
        for(let i=0;i<n;i++){
          for(const name of names){const a=source.attributes[name];for(let c=0;c<a.itemSize;c++)corners[name].push(a.getComponent(i,c));}
          corners.herbAt.push(...at.subarray(k,k+4));corners.herbTurn.push(...turn.subarray(k,k+4));corners.leafFace.push(...tint,look.gloss);
        }
        for(const i of source.index!.array)index.push(first+i);
        first+=n;
      }
    }
    for(const [name,values] of Object.entries(corners))g.setAttribute(name,new T.Float32BufferAttribute(values,values.length/first));
    g.setIndex(index);enclose(g,bounds);
    const m=this.green('herbs','Fallen leaves',g,look);
    m.castShadow=false;m.userData.bake=()=>mergeGeometries(heaps.map(h=>bakeHerbs(h.source,h.at,h.turn)));
    return m;
  }
  private copies(name:string,source:T.BufferGeometry,look:LeafLook,spots:HerbSpot[]){
    const g=new T.InstancedBufferGeometry(),{at,turn}=planted(spots);
    for(const [name,a] of Object.entries(source.attributes))g.setAttribute(name,a);
    g.setIndex(source.index);
    g.setAttribute('herbAt',new T.InstancedBufferAttribute(at,4));g.setAttribute('herbTurn',new T.InstancedBufferAttribute(turn,4));
    g.instanceCount=spots.length;enclose(g,extent(source,spots));
    const m=this.green('herbs',name,g,look);
    m.userData.bake=()=>bakeHerbs(source,at,turn);
    return m;
  }
  dispose(){
    for(const m of [...this.barks.values(),this.woodShadow,...Object.values(this.paints).flatMap(p=>[p.seen,p.shadow])])m.dispose();
    for(const {geometry,material} of this.harvest.values()){geometry.dispose();material.dispose();}
  }
}
