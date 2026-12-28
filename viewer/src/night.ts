import * as T from 'three';
import { glow } from './glow';
import { Batch } from './batch';
import { random } from './materials';
import type { Palette } from './materials';
import { inside,placedPoint,pools,site,trees } from './plan';
import { mainPlan } from './plans';
import { driveGate,gardenGate,outdoorKitchen,patioTable,poolBed } from './south';
import { frontEntrance } from './gardenDesign';
import { defaultFrontDoor,isFrontGap,porchSide,type FrontDoorDesign } from './frontDoor';
import { defaultYard,yardPlan,type YardPlan } from './yardPlans';
import type { Gap,Id,Level,Pt,Rect,Wall } from './plan';
import type { Pose } from './navigation';
import type { Mode } from './engine';

function nightSky(width:number){
  const height=width/2,data=new Uint16Array(width*height*4);
  const horizon=new T.Color(0x495b83),zenith=new T.Color(0x08132e),rng=random(437);
  const half=T.DataUtils.toHalfFloat;
  for(let y=0;y<height;y++){
    const elevation=y/height*2-1;
    const color=zenith.clone().lerp(horizon,Math.exp(-Math.abs(elevation)*5));
    for(let x=0;x<width;x++){
      const star=elevation>.08&&rng()<.002 ? .16+rng()*.45 : 0;
      const i=(y*width+x)*4;
      data[i]=half(color.r+star);data[i+1]=half(color.g+star);data[i+2]=half(color.b+star);data[i+3]=half(1);
    }
  }
  const sky=new T.DataTexture(data,width,height,T.RGBAFormat,T.HalfFloatType);
  sky.mapping=T.EquirectangularReflectionMapping;sky.colorSpace=T.LinearSRGBColorSpace;
  sky.minFilter=sky.magFilter=T.LinearFilter;sky.needsUpdate=true;
  return sky;
}

const amber=0xffbc76,ice=0x64e0ff;
const lensesIn=(pools:Rect[])=>pools.flatMap(pool=>{
  const wide=pool.X-pool.x>=pool.Y-pool.y,lo=wide?pool.x:pool.y,hi=wide?pool.X:pool.Y;
  return (wide?[pool.y,pool.Y]:[pool.x,pool.X]).flatMap(line=>[lo+.76,(lo+hi)/2,hi-.76].map((at):Pt=>wide?[at,line]:[line,at]));
});
const spotlit=(x:number,y:number,h:number)=>({x,y,h,u:x+(x<site.plotWidth/2?.35:-.35),v:y-.15});
/** Path markers, recessed deck lights, pool lenses and lit trees for one garden layout. */
export function gardenLights(yard:YardPlan|undefined=mainPlan?yardPlan(defaultYard):undefined){
  const wet=yard?[...pools,...(yard.pool?[yard.pool.water]:[])]:pools;
  const lit=yard?.trees.filter(t=>t.crown!=='screen').map(t=>[t.x,t.y,t.h] as const)??[];
  const path:Pt[]=yard?[
    ...yard.lights,[14.98,11.06],[14.98,8.6],
    [15,4.76],[14.96,6.32],[8.72,-.43],[8.72,-2.38],[8.72,-4.35],[.58,-2.61],
  ]:[
    // Garden walk, planting beds, side path and front approach.
    [8.52,20.74],[8.52,23.56],[8.52,26.38],[11.53,22.15],[11.53,25.8],
    [.46,18.58],[.46,22.9],[.46,25.44],
    ...[1.6,4.48,7.36,10.24,13.12].map((x):Pt=>[x,27.65]),
    ...[7.84,11.06,14.28,17.5,20.72,23.94,26.52].map((y):Pt=>[14.76,y]),
    [14.19,4.66],[14.19,-.66],[14.19,-3.83],[10.27,-4.49],[7.66,-4.76],[.58,-2.61],
  ];
  // Keep to the open aisles between the dining table, the sofa and the terrace edge.
  const terrace:Pt[]=yard?[[2.66,17.78],[5.62,17.78],[11.2,17.78],[5.62,20.86],[9.4,20.86],[11.2,20.86]]:
    [.9,3.44,5.98,8.52,11.06].map(x=>[x,17.9]);
  const uplights=[
    ...[...trees,...lit].map(([x,y,h])=>spotlit(x,y,h)),
    ...(mainPlan?[]:[1.26,3.7,6.14]).map(x=>({x,y:poolBed.y+.065,h:4.75,u:x,v:poolBed.Y-.074})),
  ];
  // The two largest crowns take real spotlights. The other lamps glow on the ground only,
  // which leaves the fixed number of shader lights for the rooms.
  const rear=yard?[...yard.trees].filter(t=>t.crown!=='screen').sort((a,b)=>b.r-a.r).slice(0,2).map(t=>spotlit(t.x,t.y,t.h)):[];
  const spots=yard?[...uplights.filter(t=>t.y<10),...rear]:uplights;
  return {path,terrace,pools:wet,lenses:lensesIn(wet),trees:[...trees.map(([x,y]):Pt=>[x,y]),...lit.map(([x,y]):Pt=>[x,y])],uplights,spots};
}
type GardenLights=ReturnType<typeof gardenLights>;
export const pathLights=gardenLights().path;

// The ground batches already have metre-scale plan UVs. Bake the local spill once
// rather than adding a fragment-shader light for every marker on the plot.
export function gardenIrradiance(table=patioTable,kitchen=outdoorKitchen,lights=gardenLights()){
  const resolution=16,width=21*resolution,height=40*resolution;
  const data=new Uint8Array(width*height*4);
  function spill(x:number,y:number,radius:number,power:number,tint=amber){
    const c=new T.Color(tint),cx=(x+3)*resolution,cy=(y+9)*resolution,r=radius*resolution;
    for(let j=Math.floor(cy-r);j<=cy+r;j++)for(let i=Math.floor(cx-r);i<=cx+r;i++){
      const d=((i+.5-cx)**2+(j+.5-cy)**2)/(r*r);
      if(d>=1)continue;
      // The coping separates the submerged lenses from the dry planting bed.
      if(lights.pools.some(pool=>inside(pool,(i+.5)/resolution-3,(j+.5)/resolution-9))!==(tint===ice))continue;
      const gain=255*power*(1-d)**3/(1+6*d),k=4*(j*width+i);
      data[k]=Math.min(255,data[k]+gain*c.r);
      data[k+1]=Math.min(255,data[k+1]+gain*c.g);
      data[k+2]=Math.min(255,data[k+2]+gain*c.b);
      data[k+3]=255;
    }
  }
  for(const [x,y] of lights.path)spill(x,y,2.18,.93);
  for(const [x,y] of lights.terrace)spill(x,y,1.35,.42);
  for(const [x,y] of lights.trees)spill(x,y,2.05,.82);
  if(!table.deleted)spill(table.x,table.y,1.48*(table.editScale??1),.52);
  if(!kitchen.deleted)spill(...placedPoint(kitchen,0,-kitchen.d/2),1.56*(kitchen.editScale??1),.74);
  for(const [x,y] of lights.lenses)spill(x,y,2.25,1.5,ice);
  const map=new T.DataTexture(data,width,height);
  map.repeat.set(resolution/width,resolution/height);map.offset.set(3*resolution/width,9*resolution/height);
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}

function lampGlass(){
  return {
    warm:new T.MeshStandardMaterial({name:'Garden opal',emissive:amber,emissiveIntensity:3.6}),
    cool:new T.MeshStandardMaterial({name:'Pool lens',emissive:0x87ecff,emissiveIntensity:3}),
  };
}
function gardenLamps(p:Palette,{warm,cool}:ReturnType<typeof lampGlass>,{path,terrace,pools:wet,lenses,uplights}:GardenLights){
  const b=new Batch();
  for(const [x,y] of path){
    b.cyl(x,y,.01,.085,.088,.026,p.coal);
    b.cyl(x,y,.036,.048,.053,.405,p.coal);
    b.cyl(x,y,.441,.065,.055,.025,p.bronze);
    b.cyl(x,y,.466,.055,.055,.125,warm);
    b.cyl(x,y,.591,.063,.093,.036,p.coal);
    b.picture(x,y,.32,.42,.42,p.halo);
    b.at(x,y,.32,90,()=>b.picture(0,0,0,.42,.42,p.halo));
  }
  for(const [x,y] of terrace){
    b.cyl(x,y,.01,.076,.076,.009,p.bronze);
    b.cyl(x,y,.019,.052,.052,.004,warm);
    b.disc(x,y,.025,.62,.62,p.halo);
  }
  for(const [x,y] of lenses){
    const across=wet.some(r=>Math.abs(y-r.y)<.001||Math.abs(y-r.Y)<.001);
    b.box(x,y,-.049,across?.26:.024,across?.024:.26,.049,cool,.006);
  }
  for(const {u,v} of uplights){
    const base=inside(poolBed,u,v)?.076:.064;
    b.cyl(u,v,base,.085,.073,.047,p.coal);
    b.cyl(u,v,base+.047,.062,.062,.006,warm);
  }
  return b.finish('Path lanterns, olive uplights and recessed deck and pool lights');
}

// Soft reflected light in each wing stays anchored when viewed from another floor or the garden.
const bounce:Record<Id,Pt[]>={
  B:[[1.62,13.24],[8.77,9.44]],
  G:[[2.85,13.36],[9.42,13.8],[3.2,2.5],[7.51,4.27]],
  F:[[2.1,13.86],[5.9,15.1],[10.8,14.5],[1.8,2.2]],
  A:[[7.3,2.7],[2.3,9],[8.9,8.6]],
};
export function nightLighting(p:Palette,levels:Level[],skyWidth:number,door:FrontDoorDesign=defaultFrontDoor,yard?:YardPlan,ground3d:T.MeshStandardMaterial[]=[]){
  const sky=nightSky(skyWidth),group=new T.Group();
  let lights=gardenLights(yard),spill=gardenIrradiance(patioTable,outdoorKitchen,lights),current=patioTable,counter=outdoorKitchen;
  const glass=lampGlass();
  let garden=gardenLamps(p,glass,lights);
  group.add(garden);
  const sources:{id:Id;porch:boolean;position:T.Vector3;intensity?:number}[]=levels.flatMap(l=>bounce[l.id].map(([x,y])=>({
    id:l.id,porch:false,position:new T.Vector3(x+l.offset[0],l.ffl+l.clear-.94,-y-l.offset[1]),
  })));
  const ground=levels.find(l=>l.id==='G')!;
  const lantern=new T.Vector3(patioTable.x-patioTable.w*.25,ground.ffl+.56,-patioTable.y);
  const prep=new T.Vector3(outdoorKitchen.x-.46,ground.ffl+1.37,-outdoorKitchen.y);
  sources.push(
    {id:'G',porch:true,position:lantern,intensity:.48},
    {id:'G',porch:true,position:prep,intensity:.85},
  );
  if(!ground.main)for(const gate of [gardenGate,driveGate]){
    sources.push({id:'G',porch:true,position:new T.Vector3((gate.x+gate.X)/2,2.05,-gate.Y-.62)});
  }
  const porchLamp=(w:Wall,g:Gap)=>{
    const {sign,lamp:at}=porchSide(w,g),face=w.line+sign*(w.t/2+.24);
    return new T.Vector3(w.axis==='x'?at:face,ground.ffl+2.16,w.axis==='x'?-face:-at);
  };
  for(const w of ground.walls)for(const g of w.gaps)if(g.leaf==='entrance'&&!isFrontGap(g))
    sources.push({id:'G',porch:true,position:porchLamp(w,g)});
  // The front door lamp follows the jamb on its side when the door is resized.
  const front=frontEntrance(ground,door),frontLamp=front?.gap&&{id:'G' as Id,porch:true,position:porchLamp(front.wall,front.gap)};
  if(frontLamp)sources.push(frontLamp);
  function frontDoor(d:FrontDoorDesign){
    const next=frontEntrance(ground,d);
    if(frontLamp&&next?.gap)frontLamp.position.copy(porchLamp(next.wall,next.gap));
  }

  // Keep the shader's light counts constant across time of day, floors and views.
  const fills=Array.from({length:8},()=>new T.PointLight(0xffcc94,0,3.85));
  group.add(...fills);
  const receivers=[p.grass,p.pavers,p.water,...ground3d];
  for(const m of receivers)m.lightMap=spill;
  glow.glowMap.value=spill;
  const same=(a:typeof patioTable,b:typeof patioTable)=>a.x===b.x&&a.y===b.y&&a.a===b.a&&a.editScale===b.editScale&&a.deleted===b.deleted;
  function placeLantern(table:typeof patioTable,kitchen=outdoorKitchen){
    if(same(current,table)&&same(counter,kitchen))return;
    const [x,y]=placedPoint(table,-table.w*.25,0);
    lantern.set(x,ground.ffl+.56*(table.editScale??1),-y);
    const [u,v]=placedPoint(kitchen,0,-.46);
    prep.set(u,ground.ffl+1.37*(kitchen.editScale??1),-v);
    current=table;counter=kitchen;
    respill();
  }
  function respill(){
    spill.dispose();spill=gardenIrradiance(current,counter,lights);glow.glowMap.value=spill;
    for(const m of receivers)m.lightMap=spill;
  }
  const lenses=()=>lights.lenses;
  /** Follow a new garden layout with the lanterns, pool lenses and their light on the ground. */
  function layout(next:YardPlan){
    const visible=garden.visible;
    lights=gardenLights(next);
    garden.removeFromParent();
    garden.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
    garden=gardenLamps(p,glass,lights);garden.visible=visible;group.add(garden);
    respill();
  }
  function update(enabled:boolean,mode:Mode,pose:Pose,eyeHeight:number){
    garden.visible=enabled&&mode!=='cutaway';
    for(const m of receivers)m.lightMapIntensity=garden.visible?6:0;
    glow.glowPower.value=garden.visible?6:0;
    p.water.emissive.set(garden.visible?0x075372:0x000000);

    const eye=new T.Vector3(pose.x,pose.h+eyeHeight,-pose.y);
    const nearby=enabled?sources.filter(s=>{
      if(s.position===lantern&&current.deleted||s.position===prep&&counter.deleted)return false;
      if(mode==='house')return (s.id==='G'||s.id==='F')&&!s.porch;
      if(mode==='cutaway')return s.id===pose.id&&!s.porch;
      return s.id!=='B'||pose.id==='B';
    }).sort((a,b)=>a.position.distanceToSquared(eye)-b.position.distanceToSquared(eye)):[];
    fills.forEach((lamp,i)=>{
      const s=nearby[i];
      if(!s){lamp.intensity=0;return;}
      lamp.position.copy(s.position);lamp.color.set(s.porch?amber:0xffcc94);
      lamp.intensity=s.intensity??(s.porch?1.45:1.8);lamp.distance=s.porch?3.3:3.85;
    });
    if(!garden.visible||mode==='walk'&&pose.id==='B')return [];
    return mode==='house'?lights.spots:lights.spots.filter(t=>(t.y>10)===(pose.y>10));
  }
  return {group,sky,update,placeLantern,layout,lenses,frontDoor,dispose(){sky.dispose();spill.dispose();}};
}
