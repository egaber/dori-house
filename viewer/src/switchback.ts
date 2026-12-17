import { H,V,rect,stop } from './plan';
import type { Level,Pt,Rect } from './plan';
import type { Point3 } from './batch';
import type { Step } from './navigation';
import { stairSide } from './stairAccess';

// The kitchen, living, north and east sheets replace the placement L-stair with
// one stacked "ח" (switchback) core: two 90 cm flights either side of a 23 cm
// open slot, turning on a full-width half landing against the 20 cm divider.
// The 2.04 x 3.38 m shaft follows the sheets and rises B-G-01-02 in one stack.
export const core={west:4.80,east:6.84,south:9.42,north:12.80};
export const flightWidth=(core.east-core.west-.23)/2;
export const landingEdge=core.south+flightWidth;
export const spine={lo:core.west+flightWidth,hi:core.east-flightWidth};
export const coreWell=rect(core.west,core.south,core.east,core.north);
// The basement sheets dimension both lower flights 2.88 m from the divider, landing
// included, with seven treads each. They stop 0.50 m short of the shaft's north
// wall: the basement lounge runs into the shaft, and the ground floor keeps that
// strip as the top landing of the descent.
export const basementTop=core.south+2.88;
export const basementWell=rect(core.west,core.south,core.east,basementTop);
const westX=core.west+flightWidth/2,eastX=core.east-flightWidth/2,turnY=core.south+flightWidth/2;
// Up the east flight toward the divider, across the landing, then back up the west flight.
export const corePath=(top=core.north):Pt[]=>[[eastX,top],[eastX,turnY],[westX,turnY],[westX,top]];

export function switchbackSteps(low:number,rise:number,top=core.north,n=Math.round(rise/.173)):Step[]{
  const first=Math.ceil((n-2)/2),second=n-2-first,run=top-landingEdge;
  const h=(k:number)=>low+rise*k/n,steps:Step[]=[];
  for(let k=1;k<=first;k++)
    steps.push({r:rect(spine.hi,top-k*run/first,core.east,top-(k-1)*run/first),h:h(k),n:k,v:[0,-1]});
  steps.push({r:rect(core.west,core.south,core.east,landingEdge),h:h(first+1),n:first+1,v:[0,0]});
  for(let j=1;j<=second;j++)
    steps.push({r:rect(core.west,landingEdge+(j-1)*run/second,spine.lo,landingEdge+j*run/second),h:h(first+1+j),n:first+1+j,v:[0,1]});
  return steps;
}

// The ground flight is open on its east side beyond the welcome closet. Follow
// the pitch line 2 cm outside the treads like the other flights, and leave the
// first step open at the side.
export function groundGuard(steps:Step[],closet:number):Point3[]{
  const east=steps.filter(t=>t.v[1]===-1),riser=east[1].h-east[0].h;
  const low=east[0].h-riser,d=east[0].r.Y-east[0].r.y,x=core.east+.02;
  const at=(y:number):Point3=>[x,y,low+riser*(core.north-y)/d];
  return [at(core.north-2*d+.055),at(closet+.02)];
}

// The inside rail follows both pitches, returning across the slot at the half landing.
export function innerGuard(steps:Step[],low:number,high:number):Point3[]{
  const top=steps[0].r.Y+.02,turn=steps.find(t=>t.v[1]===0)!.h;
  const x=spine.lo+.02,X=spine.hi-.02;
  return [[X,top,low],[X,landingEdge,turn],[x,landingEdge,turn],[x,top,high]];
}
export function westGuard(steps:Step[],high:number):Point3[]{
  const x=core.west+.04,turn=steps.find(t=>t.v[1]===0)!.h;
  return [[x,core.south+.025,turn],[x,landingEdge,turn],[x,core.north+.02,high]];
}
// A shaft side between x and X; the face toward the flights takes the stair finish.
export const shaftWall=(x:number,X:number,y:number,Y:number,facing:1|-1)=>stairSide(V((x+X)/2,y,Y,X-x),facing);
export interface SwitchbackDesign { openWest:boolean }
export const westPartition=shaftWall(core.west-.10,core.west,core.south,core.north,1);
export const westRim=rect(core.west-.04,core.south,core.west,basementTop+.02);
export const westStairView=stop('West stair wall',[1.24,11.08],[5.48,11.23],-.061,80,60);
// One rigid quarter turn for all three flights, their slab cuts and guards.
// The short basement flight still stops 50 cm before the stair above it.
export const crossCore={west:4.27,east:7.65,south:10.83,north:12.87};
export const across=([x,y]:Pt):Pt=>[crossCore.west+(y-core.south),crossCore.north-(x-core.west)];
export function acrossRect(r:Rect){
  const [x,y]=across([r.X,r.y]),[X,Y]=across([r.x,r.Y]);
  return rect(x,y,X,Y);
}
export const acrossRail=(line:Point3[]):Point3[]=>line.map(([x,y,z])=>[...across([x,y]),z]);
export const crossWest=shaftWall(crossCore.west-.10,crossCore.west,crossCore.south,crossCore.north,1);
const crossRim=rect(crossCore.west-.04,crossCore.south,crossCore.west,crossCore.north);
export const westWallFor=(l:Level)=>l.sketch?crossWest:westPartition;
export const westRimFor=(l:Level)=>l.sketch?crossRim:westRim;
export const hasWestWall=(l:Level)=>l.id==='G'&&l.walls.includes(westWallFor(l));
export const westOpen=(l:Level,d?:Partial<SwitchbackDesign>)=>!!d?.openWest&&hasWestWall(l);
// In the basement a plaster panel at the end of the upper flight closes the store beneath it.
export const understairPanel=(x:number)=>H(basementTop+.05,x,spine.lo,.10);
export const coreDivider=stairSide(H(9.32,.22,7.26,.20),1,core.west,core.east);
