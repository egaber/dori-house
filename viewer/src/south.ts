import { fitted,item,placedPoint,placedRect,rect,site,stop,win } from './plan';
import type { Item,Level,Pt,Wall } from './plan';

export const southHearth=item('media',.38,2.63,2.32,.32,90,1);
export const southLiving=stop('Front living',[5.56,4.76],[1.42,2.12],-.175,86,62);
export const southKitchen=stop('Front kitchen',[1.93,2.66],[3.71,7.18],-.045,78,64);
export const southEntry=stop('Front entry bench',[7.45,3.85],[6.76,5.50],-.35,77,72);
export const poolLounge=stop('Outdoor lounge',[1.74,-2.78],[3.17,-1.00],-.40,89,72);
export const southStops=[
  stop('South dining',[5.48,2.59],[1.17,2.68],-.20,82,63),
  stop('South TV & fire',[2.03,southHearth.y],[southHearth.x,southHearth.y],-.23,97,76),
  stop('South sink & fridge',[2.64,4.85],[3.92,7.47],.006,98,71),
  stop('South entrance',[8.78,4.38],[4.55,3.80],-.12,83),
  stop('South glazing',[5.47,3.61],[3.44,-2.28],-.16,88),
  stop('South pool',[7.96,-4.29],[2.36,-1.87],-.14,88),
  stop('Pool garden',[6.92,-1.32],[2.92,-5.03],-.21,84,65),
  poolLounge,
  stop('Outdoor kitchen',[5.37,-1.90],[7.41,-1.14],-.35,82,65),
  stop('South gates',[9.39,-.85],[10.35,-5.82],-.10,86),
  stop('North approach',[13.63,-.22],[13.94,8.30],-.07,73),
];

const {front,plotWidth,southPool}=site,inner=front+.15;
export const gardenGate=rect(7.88,front,9.16,inner),driveGate=rect(10.84,front,14.08,inner);
export const southWalls=[
  rect(0,front,gardenGate.x,inner),rect(gardenGate.X,front,driveGate.x,inner),rect(driveGate.X,front,plotWidth,inner),
  rect(0,inner,.15,0),rect(plotWidth-.15,inner,plotWidth,6.92),
];
// Leave the coping clear and a pocket for the gate to slide behind the entrance planter.
export const poolBed=rect(.15,inner,7.57,southPool.y-.17);
export const southBeds=[
  poolBed,rect(.15,poolBed.Y,.28,-3.13),rect(.15,-3.13,.40,-.02),
  rect(9.43,inner+.28,10.59,-4.76),rect(14.36,inner,plotWidth-.15,6.92),
];
export const drivePaving=[rect(driveGate.x,front,driveGate.X,inner+.57),
  ...[driveGate.x+.44,driveGate.X-1.08].map(x=>rect(x,inner+.57,x+.64,-.43))];

export const shoeBench={
  unit:item('shoeBench',6.81,5.50,1.30,.30),seatX:-.17,seatW:.91,seatTop:.45,potX:.47,
};
// Face the garden, with the cooking end nearest the house. The west side
// has a separate 1.20 m work apron, outside the line of the stepping stones.
export const outdoorKitchen=item('outdoorKitchen',7.45,-1.20,2.04,.62,-90);
export const outdoorFit={sinkX:.66,sinkW:.42,hob:{x:-.66,y:0,w:.32,d:.44}};
export const apron=placedRect(outdoorKitchen,rect(-outdoorKitchen.w/2,-outdoorKitchen.d/2-1.20,outdoorKitchen.w/2,outdoorKitchen.d/2));
export const patioTable=item('patioTable',2.80,-1.80,.82,.46);
export const patioSofa=item('patioSeat',2.755,-.75,2.10,.78);
export const patioSeatTop=.45;
export const patioItems=[
  patioSofa,item('patioSeat',4.12,-1.635,.78,.74,-72),patioTable,outdoorKitchen,
];

// Back is east, away from the TV. At full travel the aisle is 6.03 - 5.02 m.
export const maxSetback=45;
export const defaultSetback=maxSetback;
export const southSeating:Item[]=[
  item('rug',3.23,2.63,3.39,2.20,90),item('sofa',4.10,2.63,2.64,.94,-90),
  item('entryArmchair',2.97,1.03,.78,.78,-163),item('entryArmchair',2.97,3.92,.78,.78,-17),
  item('coffee',2.68,2.63,1.10,.84,90),
];
export const withSetback=(i:Item,cm:number):Item=>cm&&southSeating.includes(i)?{...i,x:i.x+cm/100}:i;

// These pieces are common to all sheets. Keep the two stair approaches clear
// at either end of the sink run and face the recessed fridge toward the island.
export const southFurniture:Item[]=[
  ...southSeating,southHearth,
  fitted({k:'island',fit:'pine'},2.87,6.13,3.56,.99,0),
  fitted({k:'kitchen',fit:'sink-niche'},3.32,7.97,4.12,.60,0),
  fitted({k:'fridge',fit:'recess'},6.51,6.075,.81,.60,-90),
  shoeBench.unit,...patioItems,
];

export const diningLocations={west:[1.42,1.16],island:[1.42,4.16],entry:[7.14,4.92]} satisfies Record<string,Pt>;
export type SouthDining=keyof typeof diningLocations;
export const tableDiameter=.96;
// The seat centres tuck 4 cm inside the stone edge, leaving the curved backs outside.
const atSeat=tableDiameter/2-.04;
export const diningChairs=[45,135,225,315].map(a=>{
  const side=a*Math.PI/180;
  return item('armchair',-Math.sin(side)*atSeat,Math.cos(side)*atSeat,.43,.44,a);
});
export function diningBounds(choice:SouthDining,table=item('dining',...diningLocations[choice],tableDiameter,tableDiameter)){
  if(table.deleted)return [];
  const {x,y,a,editScale}=table,radius=tableDiameter*(editScale??1)/2;
  return [rect(x-radius,y-radius,x+radius,y+radius),...diningChairs.map(i=>{
    const [x,y]=placedPoint(table,i.x,i.y);
    return placedRect({...i,x,y,a:i.a+a,editScale},rect(-i.w/2,-i.d/2,i.w/2,i.d/2));
  })];
}

// Leave the source gaps on Level.walls for the PDF register. Both south
// openings slide toward the fixed panes, away from the circulation aisles.
export function southFront(l:Level,w:Wall):Wall{
  const id=w.gaps[0]?.id;
  if(l.id!=='G'||(id!=='G04'&&id!=='G06'&&id!=='G07'))return w;
  const lo=w.lo+(id==='G04'?w.t:0),hi=w.hi-w.t,slides=w.axis==='x';
  const glass=win(id,lo,hi-lo,l.clear,0,slides);
  if(slides)glass.slider={lo:id==='G04'?4.54:l.sketch?8.08:7.76,hi:hi-.04};
  return {...w,gaps:[glass]};
}
