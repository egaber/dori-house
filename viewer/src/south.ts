import { fitted,item,placedRect,rect,stop,win } from './plan';
import type { Item,Level,Pt,Wall } from './plan';

export const southHearth=item('media',.38,2.63,2.32,.32,90,1);
export const southLiving=stop('Front living',[5.56,4.76],[1.42,2.12],-.175,86,62);
export const southKitchen=stop('Front kitchen',[1.93,2.66],[3.71,7.18],-.045,78,64);
export const southStops=[
  stop('South dining',[5.48,2.59],[1.17,2.68],-.20,82,63),
  stop('South TV & fire',[3.36,southHearth.y],[southHearth.x,southHearth.y],-.105,70,63),
  stop('South sink & fridge',[2.64,4.85],[3.92,7.47],.006,98,71),
  stop('South entrance',[8.78,4.38],[4.55,3.80],-.12,83),
  stop('South glazing',[5.24,3.61],[3.44,-2.28],-.16,88),
  stop('South pool',[7.96,-4.29],[2.36,-1.87],-.14,88),
];

// These pieces are common to all sheets. Keep the two stair approaches clear
// at either end of the sink run and face the recessed fridge toward the island.
export const southFurniture:Item[]=[
  item('rug',3.23,2.63,3.39,2.20,90),item('sofa',4.10,2.63,2.64,.94,-90),
  item('entryArmchair',2.97,1.03,.78,.78,-163),item('entryArmchair',2.97,3.92,.78,.78,-17),
  item('coffee',2.68,2.63,1.10,.84,90),southHearth,
  fitted({k:'island',fit:'pine'},2.87,6.13,3.56,.99,0),
  fitted({k:'kitchen',fit:'sink-niche'},3.32,7.97,4.12,.60,0),
  fitted({k:'fridge',fit:'recess'},6.51,6.075,.81,.60,-90),
  item('entryCloset',6.81,5.38,1.30,.54,0,1),
];

export const diningLocations={west:[1.42,1.16],island:[1.42,4.16]} satisfies Record<string,Pt>;
export type SouthDining=keyof typeof diningLocations;
export const tableDiameter=.96;
const atSeat=tableDiameter/2+.11;
export const diningChairs=[45,135,225,315].map(a=>{
  const side=a*Math.PI/180;
  return item('armchair',-Math.sin(side)*atSeat,Math.cos(side)*atSeat,.43,.44,a);
});
export function diningBounds(choice:SouthDining){
  const [x,y]=diningLocations[choice],radius=tableDiameter/2;
  return [rect(x-radius,y-radius,x+radius,y+radius),...diningChairs.map(i=>
    placedRect({...i,x:i.x+x,y:i.y+y},rect(-i.w/2,-i.d/2,i.w/2,i.d/2)))];
}

// Leave the source gaps on Level.walls for the PDF register. Both south
// openings slide toward the fixed panes, away from the circulation aisles.
export function southFront(l:Level,w:Wall):Wall{
  const id=w.gaps[0]?.id;
  if(l.id!=='G'||(id!=='G04'&&id!=='G06'&&id!=='G07'))return w;
  const lo=w.lo+(id==='G04'?w.t:0),hi=w.hi-w.t,slides=w.axis==='x';
  const glass=win(id,lo,hi-lo,l.clear,0,slides);
  if(slides)glass.slider={lo:id==='G04'?4.54:7.76,hi:hi-.04};
  return {...w,gaps:[glass]};
}
