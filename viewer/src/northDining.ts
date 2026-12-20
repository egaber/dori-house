import { placedRect,rect } from './plan';
import type { Pt,Rect } from './plan';
import { readLiving,type LivingDesign } from './living';
import { entryDining,northTvDining } from './centralDesign';

// The sketch and Main use the rectangular eight-place table.
export const northTableDiameter=1.20;
export const northTableHeight=.76;
export const chairSize={w:.46,d:.52,seat:.46,back:.84};
export type NorthSeats=4|6|8;
export const northTableSize=(seats:NorthSeats)=>seats===8?{w:2.06,d:.90}:{w:northTableDiameter,d:northTableDiameter};
export interface NorthDiningDesign {
  northTable:Pt; northSeats:NorthSeats; northDiagonal:boolean;
  northTurn?:number; northScale?:number; northDeleted?:boolean;
}
export const northDiningKeys=['northTable','northSeats','northDiagonal'] as const;
// Plan-local defaults, including the entry bay in the central lounge study.
export const northDefaults:Record<string,Pt>={
  main:[10.25,14.20],
  placement:[5.15,14.05],central:entryDining,'north-tv':northTvDining,kitchen:[2.05,14.20],living:[2.56,15.00],north:[2.31,14.94],east:[2.31,14.94],sketch:[2.42,14.48],
};
// On the three west-lounge sheets the fixed glass is normally occupied by the dining set.
const westDining:Pt=[2.27,10.59];
export function defaultNorthDining(plan?:string|null,sofa:LivingDesign['northSofa']='plan'):NorthDiningDesign{
  const west=plan==='kitchen'||plan==='east'||plan==='north';
  const northTable=west&&sofa!=='plan'?westDining:northDefaults[plan??'placement']??northDefaults.placement;
  if(plan==='main')return {northTable,northSeats:8,northDiagonal:false,northTurn:90};
  return {northTable,northSeats:plan==='sketch'?8:plan==='north-tv'?6:4,northDiagonal:false};
}

const round=(v:number)=>Math.round(v*100)/100;
export function readNorthDining(params:URLSearchParams,plan?:string|null):NorthDiningDesign{
  const d=defaultNorthDining(plan,readLiving(params).northSofa),at=params.get('northTable')?.match(/^(-?\d{1,2}(?:\.\d{1,2})?),(-?\d{1,2}(?:\.\d{1,2})?)$/);
  if(at)d.northTable=[round(+at[1]),round(+at[2])];
  if(d.northSeats===8)return d;
  const seats=params.get('northSeats');
  if(seats==='4'||seats==='6')d.northSeats=seats==='4'?4:6;
  d.northDiagonal=params.get('northChairs')==='diagonal';
  return d;
}
export function writeNorthDining(params:URLSearchParams,d:NorthDiningDesign&Partial<LivingDesign>,plan?:string|null){
  const base=defaultNorthDining(plan,d.northSofa),[x,y]=d.northTable;
  if(x===base.northTable[0]&&y===base.northTable[1])params.delete('northTable');
  else params.set('northTable',`${x.toFixed(2)},${y.toFixed(2)}`);
  if(d.northSeats!==base.northSeats)params.set('northSeats',String(d.northSeats));else params.delete('northSeats');
  if(d.northDiagonal)params.set('northChairs','diagonal');else params.delete('northChairs');
}

// The seats tuck half under the top. Six chairs sit a little farther out so
// their front corners clear each other beneath the pedestal top.
export const seatRadius=(seats:NorthSeats)=>seats===6?.70:.62;
export interface Chair { x:number; y:number; a:number; w:number; d:number }
export function northChairs(seats:NorthSeats,diagonal:boolean,turn=0):Chair[]{
  if(seats===8){
    const {w,d}=northTableSize(seats),rad=turn*Math.PI/180;
    const chair=(x:number,y:number,a:number):Chair=>({x:x*Math.cos(rad)-y*Math.sin(rad),y:x*Math.sin(rad)+y*Math.cos(rad),
      a:a+turn,w:chairSize.w,d:chairSize.d});
    return [-1,1].flatMap(sign=>[...[-.65,0,.65].map(x=>chair(x,sign*(d/2+.06),sign===1?0:180)),
      chair(sign*(w/2+.06),0,-sign*90)]);
  }
  const start=(diagonal?180/seats:0)+turn,r=seatRadius(seats);
  return Array.from({length:seats},(_,j)=>{
    const phi=start+90+j*360/seats,rad=phi*Math.PI/180;
    // Local front faces negative plan Y; turn each chair to face the centre.
    return {x:Math.cos(rad)*r,y:Math.sin(rad)*r,a:phi-90,w:chairSize.w,d:chairSize.d};
  });
}
// Three overlapping rectangles approximate the round top for walking and placement.
export function tableRects([x,y]:Pt,design?:NorthDiningDesign):Rect[]{
  if(design?.northDeleted)return [];
  const scale=design?.northScale??1;
  if(design?.northSeats===8){
    const {w,d}=northTableSize(8);
    return [placedRect({x,y,w,d,a:design.northTurn??0,editScale:scale,k:'dining',style:0},rect(-w/2,-d/2,w/2,d/2))];
  }
  const r=northTableDiameter*scale/2,s=.34*scale,c=.49*scale;
  return [rect(x-r,y-s,x+r,y+s),rect(x-s,y-r,x+s,y+r),rect(x-c,y-c,x+c,y+c)];
}
export function chairRects(d:NorthDiningDesign):Rect[]{
  if(d.northDeleted)return [];
  const [x,y]=d.northTable,scale=d.northScale??1;
  return northChairs(d.northSeats,d.northDiagonal,d.northTurn).map(c=>placedRect({...c,k:'armchair',style:0,x:x+c.x*scale,y:y+c.y*scale,editScale:scale},
    rect(-c.w/2,-c.d/2,c.w/2,c.d/2)));
}
export const diningRects=(d:NorthDiningDesign)=>[...tableRects(d.northTable,d),...chairRects(d)];
// The north house: garden-side kitchen, dining and living, north of the divider to the front house.
export const northHouse=rect(0,9.25,11.97,16.16);
