import * as T from 'three';
import { Batch } from './batch';
import type { Palette } from './materials';
import type { Pt } from './plan';
import { live } from './stage';

/**
 * Noam, the person who lives here for as long as the visit lasts. `assets/person.bin` holds a
 * scanned body, its skeleton and recorded human movement. Recordings know neither this house nor
 * his height, so his feet are placed on the real floor and treads, his seat on the real cushion
 * and his hands on his knees or on the table. See `tools/person` for the source.
 */
type Triple=[number,number,number];
type Quad=[number,number,number,number];
export type Movement='stand'|'walk'|'run'|'down'|'up'|'sit'|'table';
interface Clip {frames:number;duration:number;loop:boolean;stride:number;turns:number;root:number;shift?:number;under?:number;behind?:number}
interface Header {
  height:number;
  bones:{name:string;parent:number;p:Triple;q:Quad}[];
  shape:{v:number;i:number;lo:Triple;hi:Triple;uv:number;groups:{part:'body'|'head'|'hair';start:number;count:number}[];
    at:Record<'position'|'normal'|'uv'|'joint'|'weight'|'index',number>};
  moving:number[];
  motion:Record<Movement,Clip>;
}
export class PersonData {
  readonly head:Header;
  private from:number;
  constructor(readonly bytes:ArrayBuffer){
    const n=new DataView(bytes).getUint32(0,true);
    this.head=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,n))) as Header;
    this.from=4+n;
  }
  bone(name:string){
    const i=this.head.bones.findIndex(b=>b.name===name);
    if(i<0)throw new Error(`The skeleton has no ${name}.`);
    return i;
  }
  turns(m:Movement){const {frames,turns}=this.head.motion[m];return new Int16Array(this.bytes,this.from+turns,frames*this.head.moving.length*4);}
  root(m:Movement){const {frames,root}=this.head.motion[m];return new Float32Array(this.bytes,this.from+root,frames*3);}
  geometries(){
    const {v,i,lo,hi,uv,at,groups}=this.head.shape,from=this.from,small=new Uint16Array(this.bytes,from+at.position,v*3),map=new Uint16Array(this.bytes,from+at.uv,v*2);
    const position=new Float32Array(v*3),coords=new Float32Array(v*2);
    for(let k=0;k<v*3;k++)position[k]=lo[k%3]+(hi[k%3]-lo[k%3])*small[k]/65535;
    for(let k=0;k<v*2;k++)coords[k]=map[k]*uv/65535;
    const shared={
      position:new T.BufferAttribute(position,3),normal:new T.BufferAttribute(new Int8Array(this.bytes,from+at.normal,v*4),4,true),uv:new T.BufferAttribute(coords,2),
      skinIndex:new T.BufferAttribute(new Uint8Array(this.bytes,from+at.joint,v*4),4),skinWeight:new T.BufferAttribute(new Uint8Array(this.bytes,from+at.weight,v*4),4,true),
    },index=new Uint16Array(this.bytes,from+at.index,i);
    return groups.map(({part,start,count})=>{
      const g=new T.BufferGeometry();
      for(const [name,a] of Object.entries(shared))g.setAttribute(name,a);
      g.setIndex(new T.BufferAttribute(index.slice(start,start+count),1));
      if(part==='hair'){
        // Loose locks are flat strips. Lit by the shape of the head, they become one head of hair.
        const own=shared.normal.clone(),box=new T.Box3(),middle=new T.Vector3(),at=new T.Vector3(),n=new T.Vector3(),used=new Set(g.index!.array);
        for(const i of used)box.expandByPoint(at.fromBufferAttribute(shared.position,i));
        box.getCenter(middle);middle.y-=.02;
        for(const i of used){
          at.fromBufferAttribute(shared.position,i).sub(middle).normalize();
          n.fromBufferAttribute(shared.normal,i);if(n.dot(at)<0)n.negate();
          at.lerp(n,.22).normalize();own.setXYZ(i,at.x,at.y,at.z);
        }
        g.setAttribute('normal',own);
      }
      return {part,g};
    });
  }
}

export interface PersonMaps {
  body:T.Texture;bodyNormal:T.Texture;bodyMaps:T.Texture;
  head:T.Texture;headNormal:T.Texture;headMaps:T.Texture;
  hair:T.Texture;
}
function swap(chunk:string,from:string,to:string){
  if(!chunk.includes(from))throw new Error(`Unexpected surface shader: ${from} is missing`);
  return chunk.replace(from,()=>to);
}
/** Light travels a little way through skin and catches in the fibres of wool. */
function alive(m:T.MeshStandardMaterial){
  m.onBeforeCompile=shader=>{
    const light=swap(T.ShaderChunk.lights_physical_pars_fragment,'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
      `vec3 reach = skinHere * vec3( .36, .13, .07 ) + woolHere * .12;
	reflectedLight.directDiffuse += max( vec3( 0. ), ( dot( geometryNormal, directLight.direction ) + reach ) / ( ( 1. + reach ) * ( 1. + reach ) ) ) * directLight.color * BRDF_Lambert( material.diffuseColor );`);
    let f=swap(shader.fragmentShader,'#include <lights_physical_pars_fragment>',`float skinHere = 0., woolHere = 0.;\n${light}`);
    f=swap(f,'#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
	#ifdef USE_ROUGHNESSMAP
		skinHere = texelRoughness.r;
		woolHere = texelRoughness.b * ( 1. - texelRoughness.r );
	#endif`);
    f=swap(f,'#include <lights_fragment_end>',`#include <lights_fragment_end>
	float edge = pow( 1. - saturate( dot( geometryNormal, geometryViewDir ) ), 3. );
	reflectedLight.indirectDiffuse *= 1. + woolHere * edge * .9 + skinHere * vec3( .10, .02, .0 );
	reflectedLight.directDiffuse *= 1. + woolHere * edge * .5;`);
    shader.fragmentShader=f;
  };
  m.customProgramCacheKey=()=>'person';
  return m;
}
/** A lock looks the same from both sides, so its normal is not turned over. */
function combed(m:T.MeshStandardMaterial){
  m.onBeforeCompile=shader=>{shader.fragmentShader=swap(shader.fragmentShader,'#include <normal_fragment_begin>','#include <normal_fragment_begin>\n\tnormal = normalize( vNormal );');};
  m.customProgramCacheKey=()=>'hair';
  return m;
}
function finishes(maps?:PersonMaps):Record<'body'|'head'|'hair',T.MeshStandardMaterial>{
  // Both sides, so that the sun's soft edge on skin is not cut off where the surface turns away.
  const side=T.DoubleSide;
  if(!maps)return {body:new T.MeshStandardMaterial({side}),head:new T.MeshStandardMaterial({side}),hair:new T.MeshStandardMaterial({side})};
  const surface=(name:string,map:T.Texture,normalMap:T.Texture,roughnessMap:T.Texture)=>
    alive(new T.MeshStandardMaterial({name,map,normalMap,roughnessMap,roughness:1,side}));
  return {
    body:surface('Knitwear, trousers and hands',maps.body,maps.bodyNormal,maps.bodyMaps),
    head:surface('Face',maps.head,maps.headNormal,maps.headMaps),
    hair:combed(new T.MeshStandardMaterial({name:'Loose hair',map:maps.hair,alphaTest:.36,roughness:.84,side})),
  };
}

/** Where he sits. Plan points in metres, heights above the datum of the house. */
export interface Perch {
  hip:Pt;
  /** The way he faces. */
  yaw:number;
  /** The cushion under his weight, and the floor under his feet. */
  top:number;floor:number;
  /** How far the backrest lets him lean, in radians. */
  lean:number;
  /** On the way to and from the seat, from the clear floor inwards. */
  path:Pt[];
  /** Where he turns round to sit down, if a table leaves no room in front of the chair. */
  side?:Pt;
  /** A table to rest the hands on: its height above the floor and the distance from the hip to its edge. */
  table?:{height:number;ahead:number};
  /** A foot rail above the floor, and how far it is ahead of the hip. */
  rail?:{height:number;ahead:number};
  bunk?:Bunk;
}
/** Where he lies: `yaw` points from the head to the feet. */
export interface Bunk {hip:Pt;yaw:number;top:number;pillow:number;raise:number}
type Act='free'|'going'|'down'|'seated'|'lying down'|'lying'|'sitting up'|'up'|'leaving';

const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),ahead=new T.Vector3(0,0,-1);
const clamp=T.MathUtils.clamp,ease=(t:number)=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const around=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const nearer=(a:Pt,b:Pt)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const forward=(yaw:number):Pt=>[-Math.sin(yaw),Math.cos(yaw)];
const headingTo=(a:Pt,b:Pt)=>Math.atan2(a[0]-b[0],b[1]-a[1]);

class Pose {
  readonly root=new T.Vector3();
  readonly turns:Float32Array;
  constructor(readonly data:PersonData){this.turns=new Float32Array(data.head.moving.length*4);}
  read(m:Movement,time:number){
    const {frames,duration,loop}=this.data.head.motion[m],q=this.data.turns(m),p=this.data.root(m),{turns}=this,n=turns.length;
    const t=loop?((time/duration)%1+1)%1:clamp(time/duration,0,1),at=t*(frames-1),k=Math.min(frames-2,Math.floor(at)),f=at-k,a=k*n,b=a+n;
    for(let i=0;i<n;i++)turns[i]=(q[a+i]*(1-f)+q[b+i]*f)/32767;
    this.root.fromArray(p,k*3).lerp(spare.fromArray(p,k*3+3),f);
    return this;
  }
  /** Towards another pose. Neighbouring turns of a joint can be averaged number by number. */
  blend(o:Pose,share:number){
    if(share<=0)return this;
    const a=this.turns,b=o.turns;
    for(let i=0;i<a.length;i+=4){
      const w=a[i]*b[i]+a[i+1]*b[i+1]+a[i+2]*b[i+2]+a[i+3]*b[i+3]<0?-share:share;
      for(let k=i;k<i+4;k++)a[k]=a[k]*(1-share)+b[k]*w;
    }
    this.root.lerp(o.root,share);
    return this;
  }
}
const spare=new T.Vector3(),over=new T.Vector3(0,.62,0);

/** Seconds of small movements after the last thing he did. Then he holds still, and the picture can settle. */
const lively=16;
/** Walking and running pace of a person of the recorded height, m/s. */
const paces={walk:1.42,run:2.75};
/** Seconds from the edge of the bed onto the pillow. */
const lying=2.3;

export class Person {
  readonly group=new T.Group();
  /** His head in the world. */
  readonly crown=new T.Vector3();
  /** What the camera turns around: his head, or a point above him while he lies. */
  readonly focus=new T.Vector3();
  act:Act='free';
  heading=0;
  private at={x:0,y:0,h:0};
  private size=1;
  private bones:T.Bone[];
  private parts:Record<string,T.SkinnedMesh>={};
  private rest:{p:T.Vector3;q:T.Quaternion}[];
  /** All joints relative to his feet, in metres of the recorded body. */
  private P:T.Vector3[];
  private Q:T.Quaternion[];
  private local:T.Quaternion[];
  private pose:Pose;
  private other:Pose;
  private third:Pose;
  /** How he was held when the present movement began. */
  private before:{root:T.Vector3;turns:T.Quaternion[]};
  private mixing=0;
  private mixTime=.5;
  private id:Record<string,number>={};
  private flat:Record<'L'|'R',T.Quaternion>;
  private phase=0;
  private clock=0;
  private time=0;
  private speed=0;
  private going=0;
  private running=0;
  private lifts={L:0,R:0};
  private sunk=0;
  private awake=lively;
  private perch?:Perch;
  private route:Pt[]=[];
  /** He sits up only to leave the bed. */
  private leaving=false;
  private turnFrom=0;
  private look={yaw:0,pitch:0};
  private wink=2.4;
  private shadow:T.Object3D;
  private placed=false;

  constructor(readonly data:PersonData,p:Pick<Palette,'shadow'>,maps?:PersonMaps){
    const {bones}=data.head;
    this.rest=bones.map(b=>({p:new T.Vector3(...b.p),q:new T.Quaternion(...b.q)}));
    this.bones=bones.map(({name},i)=>{
      const b=new T.Bone();b.name=name;b.position.copy(this.rest[i].p);b.quaternion.copy(this.rest[i].q);
      return b;
    });
    bones.forEach(({parent},i)=>(parent<0?this.group:this.bones[parent]).add(this.bones[i]));
    this.P=bones.map(()=>new T.Vector3());this.Q=bones.map(()=>new T.Quaternion());this.local=this.rest.map(r=>r.q.clone());
    for(const name of ['Spine','Spine1','Spine2','Neck','Head','LEye','REye','LEyeBlinkTop','REyeBlinkTop',...['L','R'].flatMap(s=>['Thigh','Calf','Foot','Toe0','Clavicle','UpperArm','Forearm','Hand'].map(n=>`${s}_${n}`))])this.id[name]=data.bone(name);
    this.pose=new Pose(data);this.other=new Pose(data);this.third=new Pose(data);this.before={root:new T.Vector3(),turns:this.local.map(q=>q.clone())};
    this.group.updateMatrixWorld(true);
    const skeleton=new T.Skeleton(this.bones),looks=finishes(maps);
    for(const {part,g} of data.geometries()){
      const m=new T.SkinnedMesh(g,looks[part]);
      m.name=`Person · ${part}`;m.frustumCulled=false;m.castShadow=m.receiveShadow=true;
      m.bind(skeleton,new T.Matrix4());
      // The path tracer and the photographs need him as he stands, without his skeleton.
      m.userData.bake=()=>this.cast(m);
      this.parts[part]=m;this.group.add(m);
    }
    const ground=new Batch();ground.disc(0,0,.008,.62,.56,p.shadow);
    this.shadow=ground.finish('Contact shadow');this.group.add(this.shadow);
    this.solve();
    this.flat={L:this.Q[this.id.L_Foot].clone(),R:this.Q[this.id.R_Foot].clone()};
    this.group.name='Walking visitor';
    this.group.traverse(o=>{o.userData.walker=true;});
    this.group.visible=false;live(this.group);
  }
  /** He is on his way into or out of a seat, and does not listen to the keys. */
  get busy(){return this.act!=='free'&&this.act!=='seated'&&this.act!=='lying';}
  get lying(){return this.act==='lying'||this.act==='lying down';}
  /** Metres per second at his own height. Nobody of 1.20 m walks like someone of 1.90 m. */
  pace(run:boolean){return paces[run?'run':'walk']*Math.sqrt(this.size);}
  place(x:number,y:number,h:number,cm:number){
    this.size=cm/100/this.data.head.height;
    if(!this.placed||Math.hypot(x-this.at.x,y-this.at.y)>1.2||Math.abs(h-this.at.h)>.6)this.at={x,y,h};
    this.at.x=x;this.at.y=y;this.placed=true;
  }
  /** Look in this direction, as far as the neck allows. */
  gaze(yaw:number,pitch:number){
    const turn=around(yaw-this.heading);
    this.look.yaw=Math.abs(turn)>2.3?0:clamp(turn,-1.05,1.05);this.look.pitch=clamp(pitch,-.55,.5);
  }
  wake(){this.awake=lively;}
  /** He takes a step, sits down or gets up. Breathing does not count. */
  get moving(){return this.busy||this.going>.001||this.mixing>0;}
  /** Stand here at once, whatever he was doing. */
  appear(x:number,y:number,h:number,heading:number,cm:number){
    this.leave();this.size=cm/100/this.data.head.height;this.at={x,y,h};this.placed=true;this.heading=heading;
    this.going=this.speed=this.running=this.sunk=0;this.lifts={L:0,R:0};this.wake();
  }
  sit(perch:Perch){
    this.perch=perch;this.route=[...perch.path];
    this.begin('going',.3);
  }
  /** Lie down on the bed he sits on. */
  recline(){if(this.act==='seated'&&this.perch?.bunk)this.begin('lying down',.45);}
  raise(){if(this.act==='lying')this.begin('sitting up',.45);}
  rise(){
    if(!this.perch||this.act==='free')return;
    if(this.lying||this.act==='sitting up'){this.leaving=true;if(this.lying)this.begin('sitting up',.45);return;}
    if(this.act==='going'){this.route=[];this.finish();return;}
    this.begin('up',.3);
  }
  /** The cushion or the bed has moved with him on it. */
  shift(perch:Perch){this.perch=perch;}
  /** Skip to the end of what he is doing. */
  settle(){
    const {perch,act}=this;
    if(!perch)return;
    if(act==='going'||act==='down'||act==='sitting up')this.act='seated';
    else if(act==='lying down')this.act='lying';
    else if(act==='up'||act==='leaving')this.finish();
    this.mixing=0;this.time=0;
    if(this.act==='seated')this.rootAt(perch.hip,perch.yaw,perch.floor);
    if(this.act==='lying')this.rootAt(perch.bunk!.hip,perch.bunk!.yaw,perch.floor);
  }
  leave(){this.perch=undefined;this.act='free';this.mixing=0;this.route=[];this.leaving=false;}
  private rootAt([x,y]:Pt,yaw:number,h:number){this.at={x,y,h};this.heading=yaw;}
  private finish(){
    const {perch}=this;
    if(perch&&this.act!=='going'){const [x,y]=perch.path[0];this.at={x,y,h:perch.floor};}
    this.begin('free',.35);this.perch=undefined;this.leaving=false;
  }
  private begin(act:Act,over:number){
    this.before.root.copy(this.P[0]);this.before.turns.forEach((q,i)=>q.copy(this.local[i]));this.mixing=this.mixTime=over;
    this.act=act;this.time=0;this.turnFrom=this.heading;this.wake();
  }

  /**
   * One step in time. `travel` is how far he really got, `toward` where he was told to go.
   * Returns false once he holds still.
   */
  advance(dt:number,travel:number,toward:number|undefined,ground:(x:number,y:number,h:number)=>number,floor:number){
    const {motion}=this.data.head,{size}=this;
    this.awake=Math.max(0,this.awake-dt);
    if(travel>1e-4||this.busy)this.wake();
    const stir=ease(this.awake/2);
    this.clock+=dt*stir;this.time+=dt;
    const {pose}=this,root=new T.Vector3(),onFoot=()=>this.act==='free'||this.act==='going'||this.act==='leaving';
    if(this.act==='going'||this.act==='leaving')this.follow(dt);
    else if(this.act==='free'){
      if(toward!==undefined)this.heading+=around(toward-this.heading)*(1-Math.exp(-dt*(this.speed>.3?9:13)));
      this.stride(dt,travel);
      const rise=floor-this.at.h;
      this.at.h=Math.abs(rise)<.002?floor:this.at.h+rise*(1-Math.exp(-dt*11));
    }
    if(onFoot()){
      pose.read('stand',this.clock);
      if(this.going>0){
        this.other.read('walk',this.phase*motion.walk.duration);
        if(this.running>0)this.other.blend(this.third.read('run',(this.phase+(motion.run.shift??0))*motion.run.duration),this.running);
        pose.blend(this.other,this.going);
      }
      root.copy(pose.root);
      this.wear(pose);this.solve(root);this.stand(dt,ground,root);
    }else{
      const seat=this.perch!,hip=(clip:'sit'|'table')=>(seat.top-seat.floor)/size+motion[clip].under!-.012;
      const style=seat.table?'table':'sit',low=hip(style);
      const {act}=this;
      if(act==='down'){
        const span=motion.down.duration,t=Math.min(1,.06+this.time*1.32/span),end=this.data.root('down').slice(-3),start=this.data.root('down')[1];
        pose.read('down',t*span);
        const back=clamp(pose.root.z/end[2],0,1.1),fall=clamp((pose.root.y-start)/(end[1]-start),-.1,1.15);
        const [x,y]=this.approach(seat);
        this.rootAt([x+(seat.hip[0]-x)*back,y+(seat.hip[1]-y)*back],seat.yaw,seat.floor);
        root.set(pose.root.x,start+(low-start)*fall,0);
        this.seated(root);
        if(t>=1)this.begin('seated',1.1);
      }else if(act==='up'){
        const span=motion.up.duration,t=Math.min(1,.04+this.time*1.36/span),end=this.data.root('up').slice(-3),start=this.data.root('up')[1];
        pose.read('up',t*span);
        const out=clamp(pose.root.z/end[2],-.1,1),climb=clamp((pose.root.y-start)/(end[1]-start),-.1,1.1);
        const [x,y]=this.approach(seat);
        this.rootAt([seat.hip[0]+(x-seat.hip[0])*out,seat.hip[1]+(y-seat.hip[1])*out],seat.yaw,seat.floor);
        root.set(pose.root.x,low+(end[1]-low)*climb,0);
        this.seated(root);
        if(t>=1){this.route=[...seat.path].reverse();this.begin('leaving',.3);}
      }else{
        pose.read(style,this.clock);
        root.set(pose.root.x,low,0);
        if(act==='seated')this.rootAt(seat.hip,seat.yaw,seat.floor);
        else this.bed(seat,root,low);
        this.seated(root);
        if(this.time>=lying&&(act==='lying down'||act==='sitting up'))this.begin(act==='lying down'?'lying':this.leaving?'up':'seated',.5);
      }
    }
    if(this.mixing>0){
      // Whatever he did before fades out while the next movement begins.
      this.mixing=Math.max(0,this.mixing-dt);
      const {before,local}=this,old=ease(this.mixing/this.mixTime);
      local.forEach((q,i)=>q.slerp(before.turns[i],old));
      this.solve(this.P[0].clone().lerp(before.root,old));
    }
    if(!this.lying)this.turnHead(dt);
    this.blink(dt);
    this.show();
    return this.awake>0||this.going>.001||this.busy;
  }
  /** Before he sits down he stands this far in front of the cushion, as in the recording. */
  private approach(seat:Perch):Pt{
    if(seat.side)return seat.side;
    const [u,v]=forward(seat.yaw),d=.46*this.size;
    return [seat.hip[0]+u*d,seat.hip[1]+v*d];
  }
  private stride(dt:number,travel:number){
    const {motion}=this.data.head,{size}=this;
    this.speed+=((dt?travel/dt:0)-this.speed)*(1-Math.exp(-dt*14));
    if(travel<=0&&this.speed<.04)this.speed=0;
    const slow=motion.walk.stride/motion.walk.duration*Math.sqrt(size),fast=motion.run.stride/motion.run.duration*Math.sqrt(size);
    const run=clamp((this.speed-slow*1.12)/(fast*.95-slow*1.12),0,1),go=clamp(this.speed/.55,0,1);
    this.running+=(ease(run)-this.running)*(1-Math.exp(-dt*8));
    this.going+=(go-this.going)*(1-Math.exp(-dt*(go>this.going?13:9)));
    if(this.going<.004&&!go)this.going=0;
    this.phase=(this.phase+travel/(size*T.MathUtils.lerp(motion.walk.stride,motion.run.stride,this.running)*T.MathUtils.lerp(.86,1,go)))%1;
  }
  /** Walk along the last steps to the seat, then turn round in front of it. */
  private follow(dt:number){
    const {perch:seat,route}=this,coming=this.act==='going',front=this.approach(seat!);
    const goal=route[0]??(coming?front:undefined);
    this.at.h+=(seat!.floor-this.at.h)*(1-Math.exp(-dt*11));
    if(goal){
      const left=nearer([this.at.x,this.at.y],goal);
      if(left>.03){
        const step=Math.min(left,dt*this.pace(false)*(left<.25?.62:.82)),yaw=headingTo([this.at.x,this.at.y],goal);
        // The last few centimetres are a step backwards, already facing the room.
        const back=!route.length&&left<.32;
        this.at.x+=(goal[0]-this.at.x)*step/left;this.at.y+=(goal[1]-this.at.y)*step/left;
        const want=back?seat!.yaw:yaw;
        this.heading+=around(want-this.heading)*(1-Math.exp(-dt*8));
        this.stride(dt,step);
        return;
      }
      if(route.length){route.shift();return;}
    }
    if(!coming){this.finish();return;}
    const turn=around(seat!.yaw-this.heading);
    if(Math.abs(turn)>.04){
      const step=clamp(turn,-dt*4.2,dt*4.2);
      this.heading+=step;this.stride(dt,Math.abs(step)*.16);
      return;
    }
    this.going=0;this.speed=0;this.begin('down',.3);
  }
  /** From the edge of the bed onto the back, and up again. */
  private bed(seat:Perch,root:T.Vector3,low:number){
    const {bunk}=seat,{pose,other}=this;
    let t=this.act==='lying'?1:ease(this.time/lying);
    if(this.act==='sitting up')t=1-t;
    const flat=(bunk!.top-seat.floor)/this.size+.118;
    other.read('stand',this.clock*.6);
    pose.blend(other,ease(t*1.15));
    const turn=around(bunk!.yaw-seat.yaw);
    this.rootAt([seat.hip[0]+(bunk!.hip[0]-seat.hip[0])*t,seat.hip[1]+(bunk!.hip[1]-seat.hip[1])*t],seat.yaw+turn*ease(t*1.1),seat.floor);
    root.set(root.x*(1-t),T.MathUtils.lerp(low,flat,t)+.05*Math.sin(Math.PI*t),0);
    this.recumbent=t;
  }
  private recumbent=0;

  private wear(pose:Pose){
    const {moving}=this.data.head;
    moving.forEach((b,k)=>this.local[b].fromArray(pose.turns,k*4).normalize());
  }
  private solve(root:T.Vector3=this.rest[0].p){
    const {bones}=this.data.head;
    for(let i=0;i<bones.length;i++){
      const up=bones[i].parent;
      if(up<0){this.P[i].copy(root);this.Q[i].copy(this.local[i]);}
      else{
        this.P[i].copy(this.rest[i].p).applyQuaternion(this.Q[up]).add(this.P[up]);
        this.Q[i].multiplyQuaternions(this.Q[up],this.local[i]);
      }
    }
  }
  /** Turn a joint about an axis of the room. Everything after it follows. */
  private twist(name:string,axis:T.Vector3,angle:number){
    const i=this.id[name],up=this.Q[this.data.head.bones[i].parent],q=new T.Quaternion().setFromAxisAngle(axis,angle);
    this.local[i].premultiply(up).premultiply(q).premultiply(up.clone().invert());
  }
  /** Bend an arm or a leg so that its end reaches the target. The elbow or knee keeps its side. */
  private reach(upper:number,lower:number,end:number,target:T.Vector3,pole:T.Vector3,keep?:T.Quaternion){
    const {P,Q,local}=this,a=P[upper],b=P[lower],c=P[end],one=a.distanceTo(b),two=b.distanceTo(c),want=target.clone().sub(a);
    const far=clamp(want.length(),Math.abs(one-two)*1.02+1e-4,(one+two)*.9985);want.normalize();
    const cos=clamp((one*one+far*far-two*two)/(2*one*far),-1,1),side=pole.clone().addScaledVector(want,-pole.dot(want));
    if(side.lengthSq()<1e-8)return;
    side.normalize();
    const joint=want.clone().multiplyScalar(cos*one).addScaledVector(side,Math.sqrt(1-cos*cos)*one),tip=want.multiplyScalar(far);
    const first=new T.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(),joint.clone().normalize());
    const second=new T.Quaternion().setFromUnitVectors(c.clone().sub(b).applyQuaternion(first).normalize(),tip.sub(joint).normalize());
    const parent=Q[this.data.head.bones[upper].parent],up=first.clone().multiply(Q[upper]),low=second.multiply(first).multiply(Q[lower]);
    local[upper].copy(parent).invert().multiply(up);
    local[lower].copy(up).invert().multiply(low);
    if(keep)local[end].copy(low).invert().multiply(keep);
  }
  /** Both soles on what is really below them: the floor, or two different treads. */
  private stand(dt:number,ground:(x:number,y:number,h:number)=>number,root:T.Vector3){
    const {P,Q,id,size}=this,s=Math.sin(this.heading),c=Math.cos(this.heading),goals:{side:'L'|'R';to:T.Vector3;keep:T.Quaternion}[]=[];
    let drop=0;
    for(const side of ['L','R'] as const){
      const foot=P[id[`${side}_Foot`]],toe=P[id[`${side}_Toe0`]];
      const under=(p:T.Vector3)=>ground(this.at.x+(c*p.x+s*p.z)*size,this.at.y+(s*p.x-c*p.z)*size,this.at.h);
      const want=clamp((Math.max(under(foot),under(toe))-this.at.h)/size,-.34,.34);
      this.lifts[side]+=(want-this.lifts[side])*(1-Math.exp(-dt*17));
      if(Math.abs(this.lifts[side])<.003){this.lifts[side]=want?this.lifts[side]:0;}
      const to=foot.clone();to.y+=this.lifts[side];
      goals.push({side,to,keep:Q[id[`${side}_Foot`]].clone()});
      const hip=P[id[`${side}_Thigh`]],full=(hip.distanceTo(P[id[`${side}_Calf`]])+P[id[`${side}_Calf`]].distanceTo(foot))*.995,level=Math.hypot(to.x-hip.x,to.z-hip.z);
      drop=Math.max(drop,hip.y-to.y-Math.sqrt(Math.max(0,full*full-level*level)));
    }
    this.sunk+=(Math.min(drop,.3)-this.sunk)*(1-Math.exp(-dt*14));
    if(this.sunk<.001&&!this.lifts.L&&!this.lifts.R)return;
    this.solve(root.clone().setY(root.y-this.sunk));
    for(const {side,to,keep} of goals){
      const knee=P[id[`${side}_Calf`]].clone().sub(P[id[`${side}_Thigh`]]).normalize().addScaledVector(ahead,.25);
      this.reach(id[`${side}_Thigh`],id[`${side}_Calf`],id[`${side}_Foot`],to,knee,keep);
    }
    this.solve(root.clone().setY(root.y-this.sunk));
  }
  /** Seat on the cushion, feet on the floor, hands on the thighs or on the table. */
  private seated(root:T.Vector3){
    const {P,Q,id,size,pose}=this,seat=this.perch!,t=this.lying||this.act==='sitting up'?this.recumbent:0;
    const settled=this.act==='down'?ease(this.time/2-.35):this.act==='up'?1-ease(this.time/.7):1,lean=seat.lean*settled*(1-t);
    // The recording has a chair and a floor of its own. Take the soles from there, but the seat from here.
    this.wear(pose);this.solve(pose.root);
    const away=new T.Vector3(root.x-pose.root.x,0,-pose.root.z);
    const thigh={L:0,R:0},hands=(['L','R'] as const).map(side=>{
      const i=id[`${side}_Thigh`],hold=P[id[`${side}_Hand`]].clone().sub(P[i]).applyQuaternion(Q[i].clone().invert());
      thigh[side]=P[id[`${side}_Hand`]].distanceTo(P[i]);
      return {side,hold};
    });
    const soles=(['L','R'] as const).map(side=>({side,to:P[id[`${side}_Foot`]].clone().add(away),keep:Q[id[`${side}_Foot`]].clone()}));
    this.solve(root);
    const upper=P[id.L_Thigh].distanceTo(P[id.L_Calf]),shin=P[id.L_Calf].distanceTo(P[id.L_Foot]),ankle=this.rest[0].p.y-upper-shin+.001;
    const steep=(root.y-ankle-shin)/upper;
    if(lean||t){
      this.twist('Spine1',X,lean*.62);this.solve(root);
      this.twist('Spine2',X,lean*.38);this.solve(root);
      this.twist('Neck',X,-lean*.55);this.solve(root);
    }
    if(t)this.lie(root,t);
    const hold=1-ease(t*3.2);
    if(hold>0)for(const {side,to,keep} of soles){
      const hip=P[id[`${side}_Thigh`]];
      let sole=keep,goal=to;
      if(steep>.52){
        // Too high for his feet: they rest on the rail of the stool, or hang.
        const rail=seat.rail;
        goal=rail?new T.Vector3(to.x*.7+Math.sign(hip.x)*.03,rail.height/size+ankle*.96,-rail.ahead/size):new T.Vector3(hip.x*1.15,hip.y-.03-shin*.985,-upper*.93);
        goal.lerp(to,this.act==='down'?1-settled:this.act==='up'?1-settled:0);
        sole=rail?this.flat[side].clone():new T.Quaternion().setFromAxisAngle(X,-.32).multiply(this.flat[side]);
      }
      goal=P[id[`${side}_Foot`]].clone().lerp(goal,hold);
      const knee=P[id[`${side}_Calf`]].clone().sub(hip).normalize().addScaledVector(Y,.35).addScaledVector(ahead,.2);
      this.reach(id[`${side}_Thigh`],id[`${side}_Calf`],id[`${side}_Foot`],goal,knee,sole);
    }
    this.solve(root);
    const rested=(this.act==='seated'?1:settled)*(1-ease(t*2.5));
    if(rested>0)for(const {side,hold} of hands){
      const i=id[`${side}_Thigh`],hand=id[`${side}_Hand`],to=hold.clone().applyQuaternion(Q[i]).add(P[i]);
      if(seat.table&&thigh[side]>.12){
        const edge=seat.table.ahead/size;
        to.set(P[hand].x,seat.table.height/size+.035,-Math.max(edge+.085,-P[hand].z));
        if(edge>.52)continue;
      }
      const from=P[hand].clone(),elbow=P[id[`${side}_Forearm`]].clone().sub(P[id[`${side}_UpperArm`]]).normalize().addScaledVector(Y,-.3);
      this.reach(id[`${side}_UpperArm`],id[`${side}_Forearm`],hand,from.lerp(to,rested),elbow,Q[hand].clone());
    }
    this.solve(root);
  }
  /** Tip the whole body onto its back, ease the legs apart and lay one hand on the chest. */
  private lie(root:T.Vector3,t:number){
    const {P,Q,id,local}=this,{raise,pillow}=this.perch!.bunk!,down=ease(t*1.05);
    local[0].premultiply(new T.Quaternion().setFromAxisAngle(X,Math.PI/2*down));this.solve(root);
    if(raise){this.twist('Spine1',X,-raise*.6*down);this.solve(root);this.twist('Spine2',X,-raise*.4*down);this.solve(root);}
    this.twist('Neck',X,-(.10+pillow)*down);this.solve(root);
    // Knees come up on the way, so that the legs clear the edge of the bed.
    const fold=.62*Math.sin(Math.PI*clamp(t,0,1))+.05*down;
    for(const side of ['L','R'] as const){
      const out=side==='L'?-1:1;
      this.twist(`${side}_Thigh`,X,fold);this.solve(root);
      this.twist(`${side}_Thigh`,Y,-out*.085*down);this.solve(root);
      this.twist(`${side}_Calf`,X,-fold*1.7);this.solve(root);
      this.twist(`${side}_Foot`,X,.42*down);this.solve(root);
      this.twist(`${side}_Foot`,new T.Vector3(0,0,1),-out*.30*down);this.solve(root);
    }
    const chest=P[id.Spine1].clone().lerp(P[id.Spine2],.25),to=new T.Vector3(chest.x+.035,chest.y+.155,chest.z),hand=P[id.R_Hand].clone().lerp(to,down);
    const turned=new T.Quaternion().setFromAxisAngle(Y,1.0*down).multiply(Q[id.R_Hand]);
    this.reach(id.R_UpperArm,id.R_Forearm,id.R_Hand,hand,new T.Vector3(1,-.25,0),turned);
    // The other arm lies on the mattress beside him.
    const seat=this.perch!,beside=P[id.L_Hand].clone(),level=(seat.bunk!.top-seat.floor)/this.size+.05;
    beside.lerp(new T.Vector3(beside.x-.07,Math.max(level,beside.y),beside.z),down);
    this.reach(id.L_UpperArm,id.L_Forearm,id.L_Hand,beside,new T.Vector3(-1,.12,0),Q[id.L_Hand].clone());
    this.solve(root);
  }
  private seen={yaw:0,pitch:0};
  private turnHead(dt:number){
    const {seen,look}=this,k=1-Math.exp(-dt*5),still=this.awake>0?1:0,share=this.act==='free'?1-.45*this.going:this.act==='seated'?1:.2;
    seen.yaw+=(look.yaw*share-seen.yaw)*k*still;seen.pitch+=(look.pitch*share*.7-seen.pitch)*k*still;
    if(Math.abs(seen.yaw)+Math.abs(seen.pitch)<.002)return;
    const root=this.P[0].clone();
    for(const [name,part] of [['Spine2',.16],['Neck',.34],['Head',.5]] as const){
      this.twist(name,Y,seen.yaw*part);this.solve(root);
      if(name!=='Spine2'){this.twist(name,X.clone().applyAxisAngle(Y,seen.yaw),seen.pitch*part);this.solve(root);}
    }
  }
  private lids=0;
  private blink(dt:number){
    this.wink-=dt*(this.awake>0?1:0);
    // Asleep, or awake with a short blink every few seconds.
    let lid=this.wink<.17?Math.sin(Math.PI*clamp(this.wink/.17,0,1)):0;
    if(this.wink<=0)this.wink=2.1+3.6*Math.abs(Math.sin(this.clock*7.3));
    if(this.act==='lying')lid=Math.max(lid,ease(this.time/2.5)*.55);
    this.lids=lid;
  }
  private show(){
    const {bones,local,group,at,size}=this;
    bones.forEach((b,i)=>b.quaternion.copy(local[i]));
    bones[0].position.copy(this.P[0]);
    for(const name of ['LEyeBlinkTop','REyeBlinkTop']){
      const i=this.id[name],up=this.Q[this.id.Head];
      bones[i].position.copy(this.rest[i].p).add(spare.set(0,-.0098*this.lids,.001*this.lids).applyQuaternion(this.headTilt(up)));
    }
    group.position.set(at.x,at.h,-at.y);group.rotation.y=this.heading;group.scale.setScalar(size);
    this.shadow.visible=this.act==='free'||this.act==='going'||this.act==='leaving';
    group.updateMatrixWorld(true);
    this.crown.copy(this.P[this.id.Head]).y+=.10;
    this.crown.applyMatrix4(group.matrixWorld);
    const flat=this.lying||this.act==='sitting up'?this.recumbent:0;
    this.focus.copy(this.crown);
    if(flat)this.focus.lerp(spare.copy(this.P[0]).applyMatrix4(group.matrixWorld).add(over),flat);
  }
  private restHead?:T.Quaternion;
  /** Turns a direction of the upright head into the coordinates its bones are kept in. */
  private headTilt(_:T.Quaternion){
    if(!this.restHead){
      const {bones}=this.data.head,q=this.rest[0].q.clone(),chain:number[]=[];
      for(let i=this.id.Head;i>0;i=bones[i].parent)chain.unshift(i);
      for(const i of chain)q.multiply(this.rest[i].q);
      this.restHead=q.invert();
    }
    return this.restHead;
  }
  /** Where a joint is now, in the world. For the tests and the camera. */
  joint(name:string){return this.bones[this.data.bone(name)].getWorldPosition(new T.Vector3());}
  private cast(m:T.SkinnedMesh){
    const g=new T.BufferGeometry(),{position,uv,normal}=m.geometry.attributes,n=position.count,p=new Float32Array(n*3),q=new Float32Array(n*3),v=new T.Vector3(),w=new T.Vector3();
    const {skinIndex,skinWeight}=m.geometry.attributes,matrix=new T.Matrix4(),all=this.bones.map((b,i)=>matrix.clone().multiplyMatrices(b.matrixWorld,m.skeleton.boneInverses[i])),turns=all.map(a=>new T.Matrix3().setFromMatrix4(a));
    for(let i=0;i<n;i++){
      const at=new T.Vector3(),up=new T.Vector3();
      for(let k=0;k<4;k++){
        const share=skinWeight.getComponent(i,k);
        if(!share)continue;
        const b=skinIndex.getComponent(i,k);
        at.addScaledVector(v.fromBufferAttribute(position,i).applyMatrix4(all[b]),share);
        up.addScaledVector(w.fromBufferAttribute(normal,i).applyMatrix3(turns[b]),share);
      }
      at.toArray(p,i*3);up.normalize().toArray(q,i*3);
    }
    g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(q,3));g.setAttribute('uv',uv.clone());g.setIndex(m.geometry.index!.clone());
    return g;
  }
}
