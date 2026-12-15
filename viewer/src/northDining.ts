import { placedRect,rect } from './plan';
import type { Pt,Rect } from './plan';
import { readLiving,type LivingDesign } from './living';
import { entryDining } from './centralDesign';

// A round oak pedestal table for the north house, moved freely by the owner.
export const northTableDiameter=1.20;
export const northTableHeight=.76;
export const chairSize={w:.46,d:.52,seat:.46,back:.84};
export type NorthSeats=4|6;
export interface NorthDiningDesign { northTable:Pt; northSeats:NorthSeats; northDiagonal:boolean; northTurn?:number }
export const northDiningKeys=['northTable','northSeats','northDiagonal'] as const;
// Plan-local defaults, including the entry bay in the central lounge study.
export const northDefaults:Record<string,Pt>={
  placement:[5.15,14.05],central:entryDining,kitchen:[2.05,14.20],living:[2.56,15.00],north:[2.31,14.94],east:[2.31,14.94],
};
// On the three west-lounge sheets the fixed glass is normally occupied by the dining set.
const westDining:Pt=[2.27,10.59];
export function defaultNorthDining(plan?:string|null,sofa:LivingDesign['northSofa']='plan'):NorthDiningDesign{
  const west=plan==='kitchen'||plan==='east'||plan==='north';
  const northTable=west&&sofa!=='plan'?westDining:northDefaults[plan??'placement']??northDefaults.placement;
  return {northTable,northSeats:4,northDiagonal:false};
}

const round=(v:number)=>Math.round(v*100)/100;
export function readNorthDining(params:URLSearchParams,plan?:string|null):NorthDiningDesign{
  const d=defaultNorthDining(plan,readLiving(params).northSofa),at=params.get('northTable')?.match(/^(-?\d{1,2}(?:\.\d{1,2})?),(-?\d{1,2}(?:\.\d{1,2})?)$/);
  if(at)d.northTable=[round(+at[1]),round(+at[2])];
  if(params.get('northSeats')==='6')d.northSeats=6;
  d.northDiagonal=params.get('northChairs')==='diagonal';
  return d;
}
export function writeNorthDining(params:URLSearchParams,d:NorthDiningDesign&Partial<LivingDesign>,plan?:string|null){
  const base=defaultNorthDining(plan,d.northSofa),[x,y]=d.northTable;
  if(x===base.northTable[0]&&y===base.northTable[1])params.delete('northTable');
  else params.set('northTable',`${x.toFixed(2)},${y.toFixed(2)}`);
  if(d.northSeats===6)params.set('northSeats','6');else params.delete('northSeats');
  if(d.northDiagonal)params.set('northChairs','diagonal');else params.delete('northChairs');
}

// The seats tuck half under the top. Six chairs sit a little farther out so
// their front corners clear each other beneath the pedestal top.
export const seatRadius=(seats:NorthSeats)=>seats===6?.70:.62;
export interface Chair { x:number; y:number; a:number; w:number; d:number }
export function northChairs(seats:NorthSeats,diagonal:boolean,turn=0):Chair[]{
  const start=(diagonal?180/seats:0)+turn,r=seatRadius(seats);
  return Array.from({length:seats},(_,j)=>{
    const phi=start+90+j*360/seats,rad=phi*Math.PI/180;
    // Local front faces negative plan Y; turn each chair to face the centre.
    return {x:Math.cos(rad)*r,y:Math.sin(rad)*r,a:phi-90,w:chairSize.w,d:chairSize.d};
  });
}
// Three overlapping rectangles approximate the round top for walking and placement.
export function tableRects([x,y]:Pt):Rect[]{
  const r=northTableDiameter/2,s=.34,c=.49;
  return [rect(x-r,y-s,x+r,y+s),rect(x-s,y-r,x+s,y+r),rect(x-c,y-c,x+c,y+c)];
}
export function chairRects(d:NorthDiningDesign):Rect[]{
  const [x,y]=d.northTable;
  return northChairs(d.northSeats,d.northDiagonal,d.northTurn).map(c=>placedRect({...c,k:'armchair',style:0,x:c.x+x,y:c.y+y},
    rect(-c.w/2,-c.d/2,c.w/2,c.d/2)));
}
export const diningRects=(d:NorthDiningDesign)=>[...tableRects(d.northTable),...chairRects(d)];
// The north house: garden-side kitchen, dining and living, north of the divider to the front house.
export const northHouse=rect(0,9.25,11.97,16.16);
