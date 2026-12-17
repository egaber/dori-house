import { item,placedPoint } from './plan';
import type { Item,Level,Pt } from './plan';
import { cinemaSeating } from './cinemaDesign';
import { withEastKitchen,type EastKitchenDesign } from './eastKitchen';
import { islandSeats,type GardenDesign } from './gardenDesign';
import { defaultLiving,withLiving,type LivingDesign } from './living';
import { defaultSetback,diningChairs,diningLocations,tableDiameter,withSetback,type SouthDining } from './south';
import { northChairs,northTableSize,type NorthDiningDesign } from './northDining';
import { sketch } from './options';
import { party,bay } from './sketchStudy';

import { isDeleted,moves,scaleOf,type Arrangement,type Offset } from './edits';
import { homeKey } from './structure';
export * from './edits';
export type Poses=Arrangement&Partial<LivingDesign>&{southSetback?:number;southDining?:SouthDining};
export type Setup=Poses&NorthDiningDesign&Partial<EastKitchenDesign&Pick<GardenDesign,'stools'>>;
export type SeatDesign=Partial<NorthDiningDesign&Pick<GardenDesign,'stools'>>;
export interface Piece { key:string; label:string; source:Item; home:Item; item:Item }
export type Wing='North'|'South'|'Garden';
export function groundWing({x,y}:{x:number;y:number}):Wing{
  if(y<0)return 'Garden';
  if(sketch)return x<bay.east&&y<(x<party.turn?party.main:party.lower)?'South':'North';
  return y<6.92||(x<6.44&&y<9.32)?'South':'North';
}
export const southSet='G-southDining',northSet='G-northDining';
const names:Partial<Record<Item['k'],string>>={
  sofa:'Sofa',entryArmchair:'Armchair',armchair:'Armchair',lounge:'Lounge chair',coffee:'Coffee table',
  desk:'Desk & chair',bed:'Bed',nightstand:'Nightstand',rug:'Rug',dining:'Dining set',hamper:'Basket',
  patioSeat:'Garden chair',patioTable:'Garden table',plant:'Plant',lamp:'Floor lamp',
  outdoorKitchen:'Outdoor kitchen',closet:'Wardrobe',shelf:'Shelving',media:'TV unit',island:'Kitchen island & stools',
};
// Style 1 wardrobes complete concealed passages; style 1 media units are fireplace walls.
export const movable=(i:Item)=>!!names[i.k]&&!(i.style===1&&(i.k==='closet'||i.k==='media'))&&
  !(i.k==='sofa'&&cinemaSeating.includes(i));
// The source centre survives reordered items, the office/bridge switch, all seating presets
// and plan editor moves (which keep the drawn position as the key).
export const pieceKey=(l:Level,i:Item)=>homeKey(i)??`${l.id}-${i.k}-${Math.round(i.x*1000)}-${Math.round(i.y*1000)}`;
export const turnAngle=(a:number)=>((a%360)+540)%360-180;
export function shifted(i:Item,delta?:Offset):Item{
  if(!delta)return i;
  // A piece removed in the plan editor stays removed in every layout.
  const pose={x:i.x+delta[0]/100,y:i.y+delta[1]/100,a:i.a+delta[2],editScale:scaleOf(delta),deleted:isDeleted(delta)||!!i.deleted};
  return i.k==='island'?{...i,...pose,sourceAngle:i.sourceAngle??i.a}:{...i,...pose};
}
export function pieceBox(i:Item){
  const a=i.a*Math.PI/180,half=(i.editScale??1)/2;
  return {x:i.x,y:i.y,u:i.w*half,v:i.d*half,c:Math.cos(a),s:Math.sin(a)};
}
export function withFurniture(l:Level,d:Poses){
  const edits=moves(d);
  // Keep one slot per source, including deleted items, until after variant resolution.
  return withLiving(l,{...defaultLiving,...d}).map((i,j)=>{
    const source=l.items[j];
    return movable(source)?shifted(withSetback(i,d.southSetback??defaultSetback),edits[pieceKey(l,source)]):i;
  });
}
export function southTable(d:Poses){
  return shifted(item('dining',...diningLocations[d.southDining??(sketch?'entry':'west')],tableDiameter,tableDiameter),moves(d)[southSet]);
}
export function northDiningAt(d:NorthDiningDesign&Arrangement):NorthDiningDesign{
  const edit=moves(d)[northSet];
  if(!edit)return d;
  const [x,y]=d.northTable;
  return {northSeats:d.northSeats,northDiagonal:d.northDiagonal,northTable:[x+edit[0]/100,y+edit[1]/100],
    northTurn:(d.northTurn??0)+edit[2],northScale:scaleOf(edit),northDeleted:isDeleted(edit)};
}
export function piecesFor(l:Level,d:Setup):Piece[]{
  const edits=moves(d),base=withEastKitchen(l,d,withFurniture(l,{...d,furniture:undefined}));
  const counts=new Map<string,number>();
  const pieces:Piece[]=[];
  function add(key:string,source:Item,home:Item,name:string){
    const n=(counts.get(name)??0)+1;
    counts.set(name,n);
    pieces.push({key,source,home,item:shifted(home,edits[key]),label:n===1?name:`${name} ${n}`});
  }
  l.items.forEach((i,j)=>{
    // Pieces removed in the plan editor are not part of any layout.
    if(!movable(i)||i.deleted)return;
    const name=i.k==='patioSeat'&&i.w>1?'Garden sofa':names[i.k]!;
    const prefix=l.id==='G'&&i.y>=0?`${groundWing(i)} `:'';
    add(pieceKey(l,i),i,base[j],prefix+name);
  });
  if(l.id==='G'){
    const south=southTable({southDining:d.southDining});
    const size=northTableSize(d.northSeats),north=item('dining',...d.northTable,size.w,size.d,d.northTurn);
    add(southSet,south,south,'South dining set');
    add(northSet,north,north,'North dining set');
  }
  return pieces;
}

// Local coordinates for the children of a desk, table or island. The same pivot moves the
// drawn symbols, seat footprints and 3D assembly.
export function seatParts(i:Item,key?:string,d?:SeatDesign):Item[]{
  if(i.k==='island')return islandSeats(i,d?.stools).map(c=>item('armchair',c.x,c.y,c.w,c.d,c.a));
  if(i.k==='desk')return [item('armchair',0,-i.d*.56,.46,.45,180)];
  if(i.k!=='dining')return [];
  if(key===southSet)return diningChairs;
  if(key===northSet&&d?.northSeats)return northChairs(d.northSeats,!!d.northDiagonal).map(c=>item('armchair',c.x,c.y,c.w,c.d,c.a));
  const parts:Item[]=[];
  for(const side of [-1,1]){
    const y=side*(i.d/2+.22),a=side===1?0:180;
    if(i.style)parts.push(item('armchair',0,y,.46,.45,a),item('armchair',side*(i.w/2+.19),0,.46,.45,-side*90));
    else for(const j of [-.5,.5])parts.push(item('armchair',j*i.w*.45,y,.46,.45,a));
  }
  return parts;
}
export function partsOf(i:Item,key?:string,d?:SeatDesign):Item[]{
  if(i.deleted)return [];
  return [i,...seatParts(i,key,d).map(c=>{
    const [x,y]=placedPoint(i,c.x,c.y);
    return {...c,x,y,a:c.a+i.a,editScale:i.editScale};
  })];
}
export function offsetTo(home:Item,[x,y]:Pt,a:number):Offset{
  return [Math.round((x-home.x)*100),Math.round((y-home.y)*100),turnAngle(Math.round(a-home.a))];
}
