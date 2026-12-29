import { byId, levels, layouts, officeFront, bridgeDeck, bridgeGuard } from './levels';
import { cinemaSeat } from './cinemaDesign';
import { inside, rect, footprint,placedRect,placedPoint, wallParts, wallRect, doorSpan, site, externalWell, rearWell, wardrobeHeight, wallTvCenter, screenHeight,showerScreen } from './plan';
import { withEntry } from './entry';
import { openingEdits } from './edits';
import type { LivingDesign } from './living';
import { movable,moves,northDiningAt,pieceBox,pieceKey,shifted,southTable,withFurniture,type Arrangement } from './furniture';
import { defaultEntry,defaultHeights,eyeHeight,mainEntry,northEntry } from './homeDesign';
import { defaultPergola,pergolaLayout,type PergolaDesign } from './pergolaDesign';
import type { EntryDesign } from './homeDesign';
import { frontEntrance,gardenFront,isGardenIsland,permanentWalls,islandSeats,withFitOut,type GroundOptions } from './gardenDesign';
import { defaultFrontDoor,halfLeafBounds,type FrontDoorDesign } from './frontDoor';
import type { GardenDesign } from './gardenDesign';
import { initialDesign,initialOffice,mainPlan,selectedPlan,switchbackPlan as switchback } from './options';
import { centralCrossing } from './centralDesign';
import type { OfficeLayout } from './options';
import { pools,southLawns,mainWells } from './plan';
import { apron,binBay,defaultSetback,diningBounds,driveGate,drivePaving,gardenGate,patioSeatTop,patioSofa,shoeBench,southBeds,southWalls } from './south';
import { carRect,defaultParking,type Parking } from './parking';
import { chairRects,defaultNorthDining,northTableHeight,tableRects } from './northDining';
import type { NorthDiningDesign } from './northDining';
import type { Id, Pt, Rect, Level, Wall, Part, Item } from './plan';
import type { Point3 } from './batch';
import { basementAccess as access,gardenReturnWall,mainRuns } from './stairAccess';
import { approach,landing } from './sketchStudy';
import { flightLines,railBottom,railTop } from './stairRails';
import { across,acrossRect,acrossRail,basementTop,basementWell,core,coreWell,corePath,crossCore,flightWidth,groundGuard,innerGuard,spine,switchbackSteps,westGuard,westWallFor,westRimFor } from './switchback';
import { currentEdits,onStructure,pristineWalls } from './structure';
import { applyStairEdits,offsetPath,recordStairArgs,registerStairs,stairRecesses,stairRun,type StairArgs,type StairSchedule } from './stairEdits';
import { yardPlan,yardSolids,type YardId } from './yardPlans';
import { defaultGarden,frontTrees,rearTrees,type GardenChoice } from './gardenChoices';
import { treeKind } from './trees';

export const EYE = eyeHeight(defaultHeights.personHeight), RADIUS = .17;
export interface Step { r: Rect; h: number; n: number; v: Pt; incoming?:Pt; triangle?:[Pt,Pt,Pt] }
export interface Stair { lower: Id; upper: Id; path: Pt[]; w: number; steps: Step[]; holes: Rect[]; exterior: boolean; railSide:1|-1; guards?:{line:Point3[];side:1|-1}[]; cheek?:{x:number;lo:number;hi:number;across?:boolean} }
const span = (a: Pt,b: Pt,w: number): Rect =>
  a[1]===b[1] ? rect(Math.min(a[0],b[0]),a[1]-w/2,Math.max(a[0],b[0]),a[1]+w/2) :
    rect(a[0]-w/2,Math.min(a[1],b[1]),a[0]+w/2,Math.max(a[1],b[1]));
function stair(lower: Id, upper: Id, path: Pt[], w: number, railSide:1|-1, exterior=false,topCount?:number,schedule?:StairSchedule): Stair {
  const steps: Step[]=[], runs:{a:Pt;b:Pt;v:Pt;len:number;count:number}[]=[];
  const low=byId[lower].ffl, rise=byId[upper].ffl-low;
  // Main counts the level turns as walking surfaces and finishes with a riser onto the slab.
  const n=schedule?schedule.counts.reduce((sum,count)=>sum+count+1,0):Math.round(rise/.173);
  for(let k=1;k<path.length;k++)runs.push({...stairRun(path,k,w,schedule),count:0});
  if(topCount!==undefined&&(runs.length!==2||!Number.isInteger(topCount)||topCount<3||topCount>=n))throw new Error('Invalid turning-flight tread count.');
  const total=runs.reduce((a,r)=>a+r.len,0); let used=0,cum=0;
  for(const [k,r] of runs.entries()){
    cum+=r.len;r.count=schedule?.counts[k]??(topCount===undefined?Math.round(cum/total*n)-used:k===0?n-topCount:topCount-2);
    for(let j=0;j<r.count;j++){
      const p:Pt=[r.a[0]+r.v[0]*r.len*j/r.count,r.a[1]+r.v[1]*r.len*j/r.count];
      const q:Pt=[r.a[0]+r.v[0]*r.len*(j+1)/r.count,r.a[1]+r.v[1]*r.len*(j+1)/r.count];
      steps.push({r:span(p,q,w),h:low+rise*(++used)/n,n:used,v:r.v});
    }
    if(k<runs.length-1){
      const [x,y]=path[k+1];
      const square=rect(x-w/2,y-w/2,x+w/2,y+w/2);
      if(schedule){
        // Both extended turns are approached from the west. Do not stretch the middle treads.
        if(k===runs.length-2)square.x=r.b[0];
        steps.push({r:square,h:low+rise*(++used)/n,n:used,v:[0,0],incoming:r.v});
      }else if(topCount===undefined)steps.push({r:square,h:low+rise*used/n,n:used,v:[0,0]});
      else{
        // Two winder treads occupy the existing corner instead of compressing
        // all five treads into the part of the opening beyond the room wall.
        const out=runs[k+1].v,corner=(a:number,b:number):Pt=>[x+(a*r.v[0]+b*out[0])*w/2,y+(a*r.v[1]+b*out[1])*w/2];
        const inner=corner(-1,1),outer=corner(1,-1);
        for(const triangle of [[inner,corner(-1,-1),outer],[inner,outer,corner(1,1)]] satisfies [Pt,Pt,Pt][])
          steps.push({r:square,triangle,h:low+rise*(++used)/n,n:used,v:[0,0]});
      }
    }
  }
  // Open the slab wherever a climber needs headroom; also trim the vertical ceiling below it.
  const holes=steps.filter(s=>s.h+2.10>byId[upper].ffl-.24).map(s=>s.r);
  const s:Stair={lower,upper,path,w,steps,holes,exterior,railSide};
  if(schedule){
    const turns=steps.filter(t=>!t.v[0]&&!t.v[1]),line:Point3[]=[];
    for(const [k,[x,y]] of offsetPath(path,railSide*(w/2+.02)).entries()){
      const h=k===0?low:k===path.length-1?byId[upper].ffl:turns[k-1].h;
      if(k===turns.length&&schedule.lastTurnExtra)line.push([turns[k-1].r.x,y,h]);
      // Meet the centre of the landing guard, 2 cm beyond the lip.
      const edge=k===0?steps[0]:k===path.length-1?steps.at(-1):undefined;
      const over=k===0?-.02:.02;
      line.push(edge?[x+edge.v[0]*over,y+edge.v[1]*over,h]:[x,y,h]);
    }
    s.guards=[{line,side:railSide}];
  }
  return recordStairArgs(s,{lower,upper,path:path.map(p=>[...p] as Pt),w,railSide,exterior,topCount,schedule});
}
// Stairs stay anchored to the drawn walls, even when the plan editor moves a wall.
function face(id:Id,axis:Wall['axis'],line:number,side:1|-1){
  const l=byId[id],w=pristineWalls(id).find(v=>v.axis===axis&&v.line===line);
  if(!w)throw new Error(`Missing ${id} stair reference wall at ${line}`);
  return l.offset[axis==='x'?1:0]+w.line+side*w.t/2;
}
const sketch=byId.G.sketch,westPartition=westWallFor(byId.G),westRim=westRimFor(byId.G);
const gardenLip=bridgeDeck.y;
// The two corner sheets place the entry farther along the side well.
const sideDoor=byId.G.walls.filter(w=>w.axis==='y').flatMap(w=>w.gaps).find(g=>g.id==='G11');
const outerLanding=sideDoor&&sideDoor.at>12.52?sideDoor.at-.32:17.23;

const buildFlight=(a:StairArgs)=>stair(a.lower,a.upper,a.path,a.w,a.railSide,a.exterior,a.topCount,a.schedule);
function mainFlights(){
  const basementFlight=buildFlight(mainRuns.gardenBase),frontBase=buildFlight(mainRuns.frontBase);
  const gardenUp=buildFlight(mainRuns.gardenUp),frontUp=buildFlight(mainRuns.frontUp);
  const roofStair=buildFlight(mainRuns.gardenRoof),upperFront=buildFlight(mainRuns.frontRoof);
  // Bind the drawn wells to individual flight edges, not the overall stair bounds.
  // The two first-floor cross rails span independently editable pairs of flights.
  const fittings:(()=>void)[]=[];
  function fit(measure:()=>Rect){
    const r=measure();
    fittings.push(()=>Object.assign(r,measure()));
    return r;
  }
  const start=(s:Stair)=>s.steps[0].r,end=(s:Stair)=>s.steps.at(-1)!.r;
  const east=(s:Stair)=>s.steps.find(t=>t.v[0]===1)!.r;
  const southWell=(s:Stair,west:()=>number)=>[
    fit(()=>rect(west(),east(s).y,end(s).X,east(s).Y)),
    fit(()=>rect(end(s).x,end(s).y,end(s).X,east(s).y)),
  ];
  // Open the slab after the third basement tread, including the void beside the garden return.
  basementFlight.holes=[
    fit(()=>rect(basementFlight.steps[3].r.x,start(basementFlight).y,end(basementFlight).X,start(basementFlight).Y)),
    fit(()=>rect(4.32,start(basementFlight).Y,end(basementFlight).X,end(basementFlight).Y)),
  ];
  frontBase.holes=southWell(frontBase,()=>frontBase.steps[3].r.x);
  // Relieve the slab under the 10 cm suite partition above tread seven.
  const gardenWell=fit(()=>rect(4.32,start(gardenUp).y,end(gardenUp).X,gardenLip));
  gardenUp.holes=[gardenWell,fit(()=>rect(Math.min(4.22,gardenUp.steps[6].r.x),start(gardenUp).y,4.32,start(gardenUp).Y))];
  frontUp.holes=southWell(frontUp,()=>2.70);
  const roofWell=fit(()=>rect(start(roofStair).x,east(roofStair).y,end(roofStair).X,end(roofStair).Y));
  roofStair.holes=[roofWell];
  upperFront.holes=southWell(upperFront,()=>start(upperFront).x);
  const landingGuards:Record<Id,Rect[]>={
    B:[],
    G:[fit(()=>rect(4.28,start(basementFlight).Y,4.32,end(basementFlight).Y+.04)),
      fit(()=>rect(4.28,end(basementFlight).Y,end(basementFlight).x,end(basementFlight).Y+.04)),
      fit(()=>rect(end(frontBase).x-.04,end(frontBase).y-.04,end(frontBase).x,7.62))],
    F:[fit(()=>rect(start(roofStair).X,gardenLip,end(gardenUp).x,gardenLip+.04)),
      fit(()=>rect(end(gardenUp).X,10.02,end(gardenUp).X+.04,gardenLip)),
      fit(()=>rect(start(upperFront).X,start(frontUp).y-.04,end(frontUp).x,start(frontUp).y)),
      fit(()=>rect(end(frontUp).x-.04,end(frontUp).y-.04,end(frontUp).x,start(frontUp).y))],
    A:[fit(()=>rect(roofWell.x,roofWell.Y,end(roofStair).x,roofWell.Y+.04)),
      fit(()=>rect(end(upperFront).X,end(upperFront).y,end(upperFront).X+.04,6.87))],
  };
  return {gardenWell,roofWell,basementFlight,basementCore:undefined,gardenUp,roofStair,westFlight:[],landingGuards,
    stairs:[basementFlight,frontBase,gardenUp,frontUp,roofStair,upperFront],refit:()=>fittings.forEach(update=>update())};
}

// The four comparison sheets stack one switchback ("ח") core from the basement
// to the attic instead of the L-stair and its open basement return.
function coreStair(lower:Id,upper:Id):Stair{
  const low=byId[lower].ffl,high=byId[upper].ffl,well=lower==='B'?basementWell:coreWell;
  const steps=switchbackSteps(low,high-low,well.Y,lower==='B'?16:undefined);
  const guards:NonNullable<Stair['guards']>=[{line:innerGuard(steps,low,high),side:-1}];
  if(sketch){
    if(lower!=='B')guards.push({line:westGuard(steps,high),side:1});
    const endOfBath=6.64;
    if(lower==='G')guards.push({line:groundGuard(steps,core.south+endOfBath-crossCore.west),side:1});
    return {lower,upper,path:corePath(well.Y).map(across),w:flightWidth,exterior:false,railSide:1,
      holes:[acrossRect(well)],steps:steps.map(t=>({...t,r:acrossRect(t.r),v:[t.v[1],-t.v[0]]})),
      guards:guards.map(g=>({...g,line:acrossRail(g.line)})),
      cheek:lower==='G'?{x:crossCore.south,lo:endOfBath,hi:acrossRect(basementWell).X,across:true}:undefined};
  }
  if(lower==='G')guards.push({line:groundGuard(steps,access.lip),side:1});
  return {lower,upper,path:corePath(well.Y),w:flightWidth,steps,holes:[well],exterior:false,railSide:1,guards,
    cheek:lower==='G'?{x:core.east,lo:access.lip,hi:basementTop}:undefined};
}
function placementFlights(){
  const gardenBay=face('G','x',9.32,1),gardenReturn=gardenReturnWall.line-gardenReturnWall.t/2;
  const frontBay=face('G','x',9.32,-1),frontReturn=face('G','y',6.54,-1);
  const rearX=gardenReturn-.90/2,rearY=gardenBay+.90/2;
  const atticRearY=face('A','x',6.69,1)+.90/2,atticFrontY=face('A','x',6.69,-1)-.90/2;
  const atticWest=face('A','y',4.22,1)+.90/2,atticEast=face('A','y',7.12,-1)-.90/2;
  const upperFrontX=face('A','y',6.45,-1)-.90/2,firstFrontX=face('F','y',6.43,-1)-.90/2;
  const balconyX=face('F','y',2.56,1)+.90/2,outsideX=face('B','y',11.80,1)+1.08/2;
  const gardenWell=rect(atticWest-.45,gardenBay,gardenReturn,gardenLip);
  const roofWell=rect(atticWest-.45,atticRearY-.45,atticEast+.45,12.47);
  const frontWell=rect(balconyX-.45,frontBay-.90,firstFrontX+.45,frontBay);
  const basementFlight=stair('B','G',[[2.60,rearY],[rearX,rearY],[rearX,access.lip]],access.width,1,false,access.count);
  const placementUp=stair('G','F',[[3.23,rearY],[rearX,rearY],[rearX,gardenLip]],.90,1);
  const frontUp=stair('G','F',[[1.40,frontBay-.45],[firstFrontX,frontBay-.45],[firstFrontX,6.52]],.90,-1);
  const roofUp=stair('F','A',[[atticWest,gardenLip],[atticWest,atticRearY],[atticEast,atticRearY],[atticEast,roofWell.Y]],.90,1);
  const upperFront=stair('F','A',[[balconyX,7.77],[balconyX,atticFrontY],[upperFrontX,atticFrontY],[upperFrontX,6.37]],.90,-1);
  placementUp.holes=[gardenWell];
  roofUp.holes=[roofWell];
  frontUp.holes=[frontWell,rect(firstFrontX-.45,6.52,frontWell.X,frontWell.y)];
  upperFront.holes=upperFront.steps.map(t=>t.r);
  const basementCore=switchback?coreStair('B','G'):undefined;
  const gardenUp=switchback?coreStair('G','F'):placementUp;
  function turnRail():Point3[]{
    const h=gardenUp.steps.find(t=>!t.v[0]&&!t.v[1])!.h,x=crossCore.west+.03;
    return [[x,crossCore.south+.03,h],[x,crossCore.north-.04,h]];
  }
  const westFlight=sketch?turnRail():switchback?westGuard(gardenUp.steps,byId.F.ffl):[];
  const roofStair=switchback?coreStair('F','A'):roofUp;
  const stairs=[
    basementCore??basementFlight,
    stair('B','G',[[1.40,frontBay-.91/2],[frontReturn-.91/2,frontBay-.91/2],[frontReturn-.91/2,6.51]],.91,-1),
    stair('B','G',[[outsideX,11.43],[outsideX,outerLanding]],1.08,-1,true),
    gardenUp,frontUp,roofStair,upperFront,
  ];
  const frontGuard=rect(balconyX+.45,frontWell.y-.04,firstFrontX-.45,frontWell.y);
  const crossEdge=(end:number)=>rect(crossCore.west,crossCore.north,crossCore.west+end-core.south,crossCore.north+.04);
  const spineEnd=(top:number,hi:number)=>acrossRect(rect(spine.lo,top,hi,top+.04));
  const landingGuards:Record<Id,Rect[]>=sketch?{
    B:[],G:[crossEdge(basementTop),spineEnd(basementTop,spine.hi)],
    F:[frontGuard,crossEdge(core.north),spineEnd(core.north,spine.hi)],
    A:[crossEdge(core.north),spineEnd(core.north,core.east)],
  }:switchback?{
    G:[rect(spine.lo,basementTop,spine.hi,basementTop+.04)],B:[],
    F:[frontGuard,rect(spine.lo,core.north,spine.hi,core.north+.04)],
    A:[rect(spine.lo,core.north,core.east,core.north+.04)],
  }:{
    G:[],B:[],
    F:[rect(atticWest+.45,gardenLip,rearX-.45,gardenLip+.04),rect(gardenReturn,9.97,gardenReturn+.04,gardenLip),frontGuard],
    A:[rect(roofWell.x,roofWell.Y,atticEast-.45,roofWell.Y+.04)],
  };
  return {gardenWell,roofWell,basementFlight,basementCore,gardenUp,roofStair,westFlight,landingGuards,stairs,refit:undefined};
}
const flights=mainPlan?mainFlights():placementFlights();
export const {gardenWell,roofWell,basementFlight,basementCore,gardenUp,roofStair,westFlight,landingGuards,stairs}=flights;
export let windowTreads:Step[]=[];
// The plan editor can move, narrow, widen or remove a flight with its well and guards.
registerStairs(stairs,landingGuards,buildFlight,
  switchback?[{stair:gardenUp,lines:[westFlight],rects:[westRim]}]:[]);
function editStairs(){
  applyStairEdits(currentEdits().stairs,flights.refit);
  if(!mainPlan)windowTreads=basementFlight.steps.filter(t=>t.triangle||t.v[1]===1);
}
editStairs();
// The unequal 27 / 27.5 cm runs overlap at the front return. Use a slim
// folded lining on the upper flight to keep 2.10 m clear below the nosings.
export const soffit=(s:Stair,t:Step)=>t.h-(s.steps[0].h-byId[s.lower].ffl)-(byId[s.lower].main&&s.upper==='A'&&s.railSide===-1?.08:.17);
export function onTread(t:Step,x:number,y:number){
  if(!inside(t.r,x,y))return false;
  if(!t.triangle)return true;
  const [a,b,c]=t.triangle,cross=(p:Pt,q:Pt)=>(q[0]-p[0])*(y-p[1])-(q[1]-p[1])*(x-p[0]);
  const sides=[cross(a,b),cross(b,c),cross(c,a)];
  return Math.min(...sides)>=-1e-8||Math.max(...sides)<=1e-8;
}
const intersects=(a:Rect,b:Rect)=>Math.min(a.X,b.X)-Math.max(a.x,b.x)>.0001&&Math.min(a.Y,b.Y)-Math.max(a.y,b.y)>.0001;
export function enclosureParts(l:Level,w:Wall):Part[]{
  const parts=wallParts(w,l.clear);
  if(l.id!=='B')return parts;
  // The dashed continuation is above the basement WC. Keep the enclosure below
  // the stair soffit instead of letting a full-height partition cross the flight.
  const axis=w.axis,hi=axis==='x'?'X':'Y';
  return parts.flatMap(p=>{
    const crossing=stairs.filter(s=>s.lower==='B'&&!s.exterior).flatMap(s=>s.steps.filter(t=>intersects(t.r,p.bounds)).map(t=>({r:t.r,top:soffit(s,t)-l.ffl})));
    if(!crossing.length)return [p];
    const bounds=p.bounds,cut=[...new Set([bounds[axis],bounds[hi],...crossing.flatMap(c=>[Math.max(c.r[axis],bounds[axis]),Math.min(c.r[hi],bounds[hi])])])].sort((a,b)=>a-b);
    return cut.slice(1).flatMap((b,i)=>{
      const a=cut[i],mid=(a+b)/2,top=Math.min(p.top,...crossing.filter(c=>mid>c.r[axis]&&mid<c.r[hi]).map(c=>c.top));
      return b-a>.0001&&top>p.bottom+.001?[{...p,top,bounds:{...bounds,[axis]:a,[hi]:b}}]:[];
    });
  });
}
export const shift = (r:Rect,x:number,y:number) => rect(r.x+x,r.y+y,r.X+x,r.Y+y);
function local(l:Level,r:Rect){return shift(r,-l.offset[0],-l.offset[1]);}
export const floorHoles=(l:Level)=>stairs.filter(s=>s.upper===l.id).flatMap(s=>s.holes.map(r=>local(l,r))).concat(l.openBelow??[]);
export const ceilingHoles=(l:Level,drop=0)=>stairs.filter(s=>s.lower===l.id).flatMap(s=>s.holes.map(r=>local(l,r))).concat(l.openAbove??[],stairRecesses(l,drop));
export type Finish = 'oakFloor'|'stairOak'|'limestone'|'concrete'|'pavers'|'roofPaving'|'grass'|'grate'|'roof';
export interface Tile { r: Rect; finish: Finish }
type Region = {r: Rect; finish: Finish|null};

// Orthogonal constructive geometry with last-region precedence. Coalesce each scanline.
export function tiles(regions: Region[]): Tile[] {
  const xs=[...new Set(regions.flatMap(s=>[s.r.x,s.r.X]).map(n=>Number(n.toFixed(5))))].sort((a,b)=>a-b);
  const ys=[...new Set(regions.flatMap(s=>[s.r.y,s.r.Y]).map(n=>Number(n.toFixed(5))))].sort((a,b)=>a-b);
  const out:Tile[]=[];
  for(let k=1;k<ys.length;k++){
    let active:Tile|undefined; const y=(ys[k-1]+ys[k])/2;
    for(let j=1;j<xs.length;j++){
      const x=(xs[j-1]+xs[j])/2;let f:Finish|null=null;
      for(const s of regions) if(inside(s.r,x,y))f=s.finish;
      if(f && active && active.finish===f){active.r.X=xs[j];continue;}
      active=undefined;
      if(f){active={r:rect(xs[j-1],ys[k-1],xs[j],ys[k]),finish:f};out.push(active);}
    }
  }
  return out;
}
export function floorTiles(l:Level,ceiling=false,drop=0):Tile[] {
  if(ceiling&&l.id==='A')return []; // Two pitched planes, no horizontal lid.
  const rs:Region[]=[];
  const put=(rects:Rect[],finish:Finish|null)=>rs.push(...rects.map(r=>({r,finish})));
  if(!ceiling) {
    put(l.deck,l.id==='B'?'concrete':l.id==='A'?'roofPaving':'pavers');
    if(l.id==='G'){
      put(southLawns,'grass');
      if(!l.main)put([rect(11.97,6.92,15,16.16)],'grass');
      put([...drivePaving,apron],'pavers');
      if(l.sketch)put([approach,landing],'pavers');
      if(l.main)put(mainWells,'grate');
      else{
        put([externalWell],null);put([rearWell],'grate');put([l.central?centralCrossing:rect(4.46,16.16,7.50,17.42)],'pavers');
        put([rect(11.90,7.15,13.21,10.72)],'grate');put([rect(11.90,10.72,13.21,12.52)],'pavers');
        put([rect(11.90,outerLanding,13.21,17.62)],'pavers');
      }
      put(pools,null);
    }
  }
  put(l.floor,ceiling?'roof':'oakFloor');
  if(!ceiling){put(l.raw,'concrete');put(l.wet,'limestone');}
  if(!ceiling&&l.openBelow)put([bridgeDeck],'stairOak');
  if(ceiling && l.id==='F')put(l.raw,null);
  put(ceiling?ceilingHoles(l,drop):floorHoles(l),null);
  return tiles(rs);
}
export const ceilingSupport=(l:Level)=>l.id==='A'?l.floor:floorTiles(l,true).map(t=>t.r);
export let floors=new Map<Id,Tile[]>(levels.map(l=>[l.id,floorTiles(l)]));
interface Collider {r:Rect; low:number; high:number; turned?:ReturnType<typeof pieceBox>}
function guardColliders(line:Point3[]){
  const bands:Collider[]=[];
  for(let i=1;i<line.length;i++){
    const [x,y,z]=line[i-1],[X,Y,Z]=line[i],n=Math.max(1,Math.ceil((Z-z)/.18));
    // Short bands leave the space beneath the rising rail walkable.
    for(let j=0;j<n;j++){
      const a=j/n,c=(j+1)/n,dx=X-x,dy=Y-y;
      const r=rect(x+Math.min(a*dx,c*dx)-.015,y+Math.min(a*dy,c*dy)-.015,
        x+Math.max(a*dx,c*dx)+.015,y+Math.max(a*dy,c*dy)+.015);
      bands.push({r,low:z+a*(Z-z)+railBottom,high:z+c*(Z-z)+railTop});
    }
  }
  return bands;
}
let colliders=stairs.flatMap(s=>flightLines(s).flatMap(guardColliders));
let westBands=guardColliders(westFlight);
function furnitureColliders(l:Level,items:Item[],entry:EntryDesign=defaultEntry){
  const result:Collider[]=[];
  const add=(r:Rect,b:number,h:number)=>result.push({r:shift(r,...l.offset), low:l.ffl+b,high:l.ffl+h});
  for(const {item:i,bench,unit,cubbies} of withEntry(l,entry,items)){
    if(i.deleted||'mountCm' in i||i.k==='rug'||i.k==='art')continue;
    if(i.k==='wallTv'){
      const half=screenHeight(i.w)/2;
      add(footprint(i),wallTvCenter-half,wallTvCenter+half);
      continue;
    }
    if(i.k==='entryCloset'){
      for(const s of bench!.parts)add(placedRect(unit,s.r),s.low,s.high);
      continue;
    }
    if(cubbies){add(footprint(i),0,cubbies.h);continue;}
    const scale=i.editScale??1;
    const height=i.k==='kitchen'?(i.fit==='window-run'?1.31:i.fit==='return'?.92:l.clear):
      ({bed:.65,nightstand:.55,desk:.78,closet:wardrobeHeight(l.clear),fridge:l.clear-.025,island:.94,dining:.76,sofa:.86,lounge:.84,entryArmchair:.90,armchair:.84,hamper:.55,coffee:.37,media:.66,vanity:.88,shower:1.75,toilet:.56,plant:1.35,shelf:1.0,lamp:1.5,
        shoeBench:shoeBench.seatTop,patioSeat:.79,patioTable:.36,outdoorKitchen:.91})[i.k]*scale;
    // Shower footprints are wet floors, not solid blocks. Only the screen is solid.
    const r=footprint(i);
    if(i.k==='shower'){
      const {length,center}=showerScreen(i.d,i.style);
      add(placedRect(i,rect(-i.w/2,center-length/2,-i.w/2+.025,center+length/2)),0,height);
    }
    else if(movable(i)&&i.a%90){
      const turned=pieceBox(i);
      turned.x+=l.offset[0];turned.y+=l.offset[1];
      result.push({r:shift(r,...l.offset),low:l.ffl,high:l.ffl+height,turned});
    }else add(r,0,height);
    const chair=(u:number,v:number,w=.37*scale)=>{
      const [x,y]=placedPoint(i,u,v);
      add(rect(x-w/2,y-w/2,x+w/2,y+w/2),0,.87*scale);
    };
    if(i.k==='island'&&!isGardenIsland(i))for(const seat of islandSeats(i))add(placedRect(i,seat.bounds),0,.88*scale);
    if(i.k==='desk')chair(0,-i.d*.56);
    if(i.k==='dining')for(const s of [-1,1]){
      if(i.style){chair(0,s*(i.d/2+.22));chair(s*(i.w/2+.19),0);}
      else for(const j of [-.5,.5])chair(j*i.w*.45,s*(i.d/2+.22));
    }
  }
  return result;
}
function levelColliders(l:Level){
  const result=furnitureColliders(l,l.items.filter(i=>!movable(i)&&!northEntry(l,i)&&!isGardenIsland(i)));
  const add=(r:Rect,b:number,h:number)=>result.push({r:shift(r,...l.offset),low:l.ffl+b,high:l.ffl+h});
  for(const r of landingGuards[l.id])add(local(l,r),0,1.04);
  if(l.openBelow)add(bridgeGuard,0,railTop);
  if(l.id==='G'){
    for(const r of southWalls)add(r,0,2.1);
    for(const r of southBeds)add(r,0,1.8);
    if(l.main)add(binBay,0,1.2);
    else{
      add(driveGate,0,2.1);
      add(rect(gardenGate.X,gardenGate.Y,driveGate.x,gardenGate.Y+.28),0,2.2);
    }
  }
  return result;
}
for(const l of levels)if(l.id!=='F')colliders.push(...levelColliders(l));
const circulationFor=()=>({
  office:{floors,first:levelColliders(byId.F)},
  bridge:{floors:new Map(floors).set('F',floorTiles(layouts.bridge.F)),first:levelColliders(layouts.bridge.F)},
});
let circulation=circulationFor();
let wallLimits=new WeakMap<Level,{edits:ReturnType<typeof openingEdits>;drop:number;bounds:Collider[]}>();
function enclosureLimits(l:Level,d:Arrangement&GroundOptions){
  const edits=openingEdits(d),last=wallLimits.get(l),drop=l.id==='G'?d.glazingDrop??0:0;
  if(last?.edits===edits&&last.drop===drop)return last.bounds;
  const bounds=permanentWalls(l,d).flatMap(w=>enclosureParts(l,w).map(p=>({
    r:shift(p.bounds,...l.offset),low:l.ffl+p.bottom,high:l.ffl+p.top,
  })));
  wallLimits.set(l,{edits,drop,bounds});
  return bounds;
}
const touch=(r:Rect,x:number,y:number,rad:number)=>Math.hypot(x-Math.max(r.x,Math.min(x,r.X)),y-Math.max(r.y,Math.min(y,r.Y)))<rad;
type WalkDesign=Pick<GardenDesign,'stools'|'glazing'>&Partial<Pick<GardenDesign,'southDining'|'southSetback'>&EntryDesign&PergolaDesign&NorthDiningDesign&LivingDesign>&GroundOptions&Arrangement&Partial<GardenChoice>&{office?:OfficeLayout;parking?:Parking};
// The chosen rear pool is cut out of the same paved yard for every layout.
let yardFloors=new WeakMap<Tile[],Map<YardId,Tile[]>>();
function gardenFloor(ground:Tile[],id:YardId){
  let layouts=yardFloors.get(ground);
  if(!layouts){layouts=new Map();yardFloors.set(ground,layouts);}
  let floor=layouts.get(id);
  if(!floor){
    const {pool}=yardPlan(id);
    floor=pool?tiles([...ground,{r:pool.water,finish:null}]):ground;
    layouts.set(id,floor);
  }
  return floor;
}
const northDefault=defaultNorthDining(selectedPlan.id);
// Plan editor changes mark the walking data stale; rebuild it on first use.
let stale=false;
export function ensureNavigation(){
  if(!stale)return;
  stale=false;
  floors=new Map<Id,Tile[]>(levels.map(l=>[l.id,floorTiles(l)]));
  colliders=stairs.flatMap(s=>flightLines(s).flatMap(guardColliders));
  westBands=guardColliders(westFlight);
  for(const l of levels)if(l.id!=='F')colliders.push(...levelColliders(l));
  circulation=circulationFor();
  wallLimits=new WeakMap();
  officeSpan=officeDoor();
  closedOffice=shift(wallRect(officeFront,officeSpan.lo,officeSpan.hi,.042),...byId.F.offset);
  defaultLimits=walkLimits(initialDesign);
  benchSpots=defaultLimits.benches;
}
onStructure(()=>{editStairs();stale=true;});
export function walkLimits({stools,glazing,southDining=sketch||mainPlan?'entry':'west',southSetback=defaultSetback,office=initialOffice,
  northTable,northSeats=northDefault.northSeats,northDiagonal=northDefault.northDiagonal,...choices}:WalkDesign){
  ensureNavigation();
  northTable??=defaultNorthDining(selectedPlan.id,choices.northSofa).northTable;
  const l=byId.G,settings={...choices,southSetback,southDining};
  const limits=Object.values(layouts[office]).flatMap(room=>
    furnitureColliders(room,withFurniture(room,settings).filter((i,j)=>movable(room.items[j])&&!isGardenIsland(i))));
  const entry={...defaultEntry,...choices};
  const units=withFitOut(l,choices,withFurniture(l,settings).filter(i=>!i.deleted&&(northEntry(l,i)||isGardenIsland(i))));
  limits.push(...furnitureColliders(l,units,entry));
  if(switchback){
    if(choices.openWest)limits.push(...westBands,{r:westRim,low:l.ffl,high:l.ffl+railTop});
    else limits.push({r:wallRect(westPartition,westPartition.lo,westPartition.hi),low:l.ffl,high:l.ffl+l.clear});
  }
  if(choices.pergola){
    const {posts,clear}=pergolaLayout({...defaultPergola,...choices});
    for(const r of posts)limits.push({r,low:l.ffl,high:l.ffl+clear});
  }
  const table=southTable(settings);
  for(const r of diningBounds(southDining,table))limits.push({r,low:l.ffl,high:l.ffl+.83*(table.editScale??1)});
  const north=northDiningAt({northTurn:northDefault.northTurn,...choices,northTable,northSeats,northDiagonal});
  for(const r of tableRects(north.northTable,north))limits.push({r,low:l.ffl,high:l.ffl+northTableHeight*(north.northScale??1)});
  for(const r of chairRects(north))limits.push({r,low:l.ffl,high:l.ffl+.87*(north.northScale??1)});
  for(const level of Object.values(layouts[office]))limits.push(...enclosureLimits(level,choices));
  for(const w of gardenFront(l,glazing,choices.worktopWindow,choices))for(const s of wallParts(w,l.clear))
    limits.push({r:s.bounds,low:l.ffl+s.bottom,high:l.ffl+s.top});
  const door={...defaultFrontDoor,...choices},front=frontEntrance(l,door);
  if(front?.gap){
    for(const s of wallParts(front.wall,l.clear))limits.push({r:s.bounds,low:l.ffl+s.bottom,high:l.ffl+s.top});
    const half=halfLeafBounds(front.wall,front.gap,front.anchor,front.design);
    if(half)limits.push({r:half,low:l.ffl,high:l.ffl+front.gap.h});
  }
  for(const i of units.filter(isGardenIsland))for(const s of islandSeats(i,stools))
    limits.push({r:placedRect(i,s.bounds),low:l.ffl,high:l.ffl+.88*(i.editScale??1)});
  if(l.main)for(const [index,car] of (choices.parking??defaultParking).entries()){
    if(!car.removed)limits.push({r:carRect(index,car),low:l.ffl,high:l.ffl+car.model.height});
  }
  const {yard,trees}={...defaultGarden,...choices},paths={...circulation[office]};
  for(const {r,h} of yardSolids(yardPlan(yard),rearTrees(yard,trees)))limits.push({r,low:l.ffl,high:l.ffl+h});
  for(const {x,y,kind} of frontTrees(trees)){const m=treeKind(kind).stem;limits.push({r:rect(x-m,y-m,x+m,y+m),low:l.ffl,high:l.ffl+1.8});}
  paths.floors=new Map(paths.floors).set('G',gardenFloor(paths.floors.get('G')!,yard));
  return {...paths,garden:limits,benches:seatsFor(entry),stature:(choices.personHeight??defaultHeights.personHeight)/100};
}
export type WalkLimits=ReturnType<typeof walkLimits>;
let defaultLimits=walkLimits(initialDesign);
const limitsNow=()=>{ensureNavigation();return defaultLimits;};
export function clearAt(x:number,y:number,h:number,limits=limitsNow()) {
  const blocked=(c:Collider)=>{
    if(h+.21>=c.high||h+limits.stature<=c.low||!touch(c.r,x,y,RADIUS))return false;
    if(!c.turned)return true;
    // Walk past the empty corners of an angled piece's bounding rectangle.
    const b=c.turned,dx=x-b.x,dy=y-b.y;
    return Math.hypot(Math.max(0,Math.abs(dx*b.c+dy*b.s)-b.u),Math.max(0,Math.abs(dy*b.c-dx*b.s)-b.v))<RADIUS;
  };
  return !colliders.some(blocked)&&!limits.first.some(blocked)&&!limits.garden.some(blocked);
}
export const standing=(l:Level,x:number,y:number,limits=limitsNow())=>limits.floors.get(l.id)!.some(s=>inside(s.r,x-l.offset[0],y-l.offset[1]))&&clearAt(x,y,l.ffl,limits);
export interface Pose {x:number;y:number;h:number;id:Id}
// The office door can be removed in the plan editor; then the whole front closes.
const officeDoor=()=>officeFront.gaps[0]?doorSpan(officeFront.gaps[0]):{lo:officeFront.lo,hi:officeFront.hi};
let officeSpan=officeDoor();
export let closedOffice=shift(wallRect(officeFront,officeSpan.lo,officeSpan.hi,.042),...byId.F.offset);
export const atOffice=(p:Pose)=>p.id==='F'&&Math.abs(p.h-byId.F.ffl)<.02&&p.y>=gardenLip&&
  p.x>=officeFront.lo+byId.F.offset[0]&&p.x<=officeFront.hi+byId.F.offset[0];
export const onOfficeThreshold=(p:Pose)=>touch(closedOffice,p.x,p.y,RADIUS);
export function tryStep(p:Pose,x:number,y:number,barrier?:Rect,limits=limitsNow()):Pose|undefined{
  if(barrier&&touch(barrier,x,y,RADIUS))return;
  let best=-Infinity, id=p.id;
  const consider=(h:number,i:Id)=>{if(h<=p.h+.235 && h>=p.h-.25 && h>best){best=h;id=i;}};
  for(const l of levels){
    if(Math.abs(p.h-l.ffl)<.251 && limits.floors.get(l.id)!.some(t=>inside(t.r,x-l.offset[0],y-l.offset[1]))) consider(l.ffl,l.id);
  }
  let head=Infinity;
  for(const s of stairs){
    if(p.h<byId[s.lower].ffl-.26 || p.h>byId[s.upper].ffl+.26)continue;
    for(const t of s.steps)if(onTread(t,x,y)){
      consider(t.h,t.h>(byId[s.lower].ffl+byId[s.upper].ffl)/2?s.upper:s.lower);
      if(t.h>p.h+.235)head=Math.min(head,soffit(s,t));
    }
  }
  if(!Number.isFinite(best)||head-best<limits.stature||!clearAt(x,y,best,limits))return;
  return {x,y,h:best,id};
}
/** The floor or tread under one foot, near the height the walker is at. */
export function footing(x:number,y:number,h:number,limits=limitsNow()){
  let best=-Infinity;
  const consider=(v:number)=>{if(v<=h+.38&&v>=h-.38&&v>best)best=v;};
  for(const l of levels)if(Math.abs(h-l.ffl)<.38&&limits.floors.get(l.id)!.some(t=>inside(t.r,x-l.offset[0],y-l.offset[1])))consider(l.ffl);
  for(const s of stairs){
    if(h<byId[s.lower].ffl-.4||h>byId[s.upper].ffl+.4)continue;
    for(const t of s.steps)if(onTread(t,x,y))consider(t.h);
  }
  return Number.isFinite(best)?best:h;
}
export function move(p:Pose,dx:number,dy:number,barrier?:Rect,limits=limitsNow()):Pose {
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.055));
  for(let k=0;k<n;k++){
    p=tryStep(p,p.x+dx/n,p.y+dy/n,barrier,limits)??tryStep(p,p.x+dx/n,p.y,barrier,limits)??tryStep(p,p.x,p.y+dy/n,barrier,limits)??p;
  }
  return p;
}
export interface BenchSpot {id:Id;north:boolean;outside:boolean;seat:Pt;stand:Pt;eye:number;yaw:number}
function seatsFor(entry:EntryDesign&Arrangement):BenchSpot[]{
  const seats=levels.flatMap(l=>withEntry(l,entry,l.items.filter(i=>i.k==='entryCloset'||i===shoeBench.unit||i===patioSofa)).flatMap(({unit,bench:b})=>{
    const outside=unit===patioSofa,i=outside?shifted(unit,moves(entry)[pieceKey(l,unit)]):unit;
    if(i.deleted||!b&&!outside&&i!==shoeBench.unit)return [];
    // Use the outside cushion so that the garden table is clear of the visitor's feet.
    const u=b?b.seat.x+b.opening*(b.reverse?.33:.66):outside?-(i.w-.15)/3:shoeBench.seatX;
    const scale=i.editScale??1,top=b?.seatTop??(outside?patioSeatTop*scale:shoeBench.seatTop);
    const world=(v:number):Pt=>{const [x,y]=placedPoint(i,u,v);return [x+l.offset[0],y+l.offset[1]];};
    const seat=world(-i.d*.085),stand=world(-i.d/2-.32/scale);
    return [{id:l.id,north:mainEntry(l,i),outside,seat,stand,eye:top+.76,yaw:Math.atan2(seat[0]-stand[0],stand[1]-seat[1])}];
  }));
  if(byId.G.cinema)seats.push(cinemaSeat);
  return seats;
}
export let benchSpots=defaultLimits.benches;
export function reachableBench(p:Pose,yaw:number,reach:number,limits=limitsNow()){
  if(Math.abs(p.h-byId[p.id].ffl)>.02)return;
  for(const b of limits.benches){
    if(b.id!==p.id)continue;
    const dx=b.stand[0]-p.x,dy=b.stand[1]-p.y;
    if(Math.hypot(dx,dy)>reach)continue;
    const vx=b.seat[0]-p.x,vy=b.seat[1]-p.y;
    if(-Math.sin(yaw)*vx+Math.cos(yaw)*vy<.48*Math.hypot(vx,vy))continue;
    const q=move(p,dx,dy,undefined,limits);
    if(Math.abs(q.h-p.h)<.02&&Math.hypot(q.x-b.stand[0],q.y-b.stand[1])<.015)return b;
  }
}
