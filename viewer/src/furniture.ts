import { item,placedPoint } from './plan';
import type { Item,Level,Pt } from './plan';
import { cinemaSeating } from './cinemaDesign';
import { defaultLiving,withLiving,type LivingDesign } from './living';
import { defaultSetback,diningChairs,diningLocations,tableDiameter,withSetback,type SouthDining } from './south';
import { northChairs,northTableDiameter,type NorthDiningDesign } from './northDining';

// Offsets from the current presets, not from the last drag. Original has no offsets.
export type Offset=readonly [eastCm:number,northCm:number,turn:number];
export type Moves=Readonly<Record<string,Offset>>;
export type Slot='A'|'B';
export interface Variations { active:Slot|'original'; A:Moves; B:Moves }
export const emptyVariations=():Variations=>({active:'A',A:{},B:{}});
export interface Arrangement { furniture?:Variations }
export type Poses=Arrangement&Partial<LivingDesign>&{southSetback?:number;southDining?:SouthDining};
export type Setup=Poses&NorthDiningDesign;
export interface Piece { key:string; label:string; source:Item; home:Item; item:Item }
export type Wing='North'|'South'|'Garden';
export function groundWing({x,y}:{x:number;y:number}):Wing{
  if(y<0)return 'Garden';
  return y<6.92||(x<6.44&&y<9.32)?'South':'North';
}
const empty:Moves={};
export const moves=({furniture:f}:Arrangement)=>!f||f.active==='original'?empty:f[f.active];
export const southSet='G-southDining',northSet='G-northDining';
const names:Partial<Record<Item['k'],string>>={
  sofa:'Sofa',entryArmchair:'Armchair',armchair:'Armchair',lounge:'Lounge chair',coffee:'Coffee table',
  desk:'Desk & chair',bed:'Bed',nightstand:'Nightstand',rug:'Rug',dining:'Dining set',hamper:'Basket',
  patioSeat:'Garden chair',patioTable:'Garden table',plant:'Plant',lamp:'Floor lamp',
};
export const movable=(i:Item)=>!!names[i.k]&&!(i.k==='sofa'&&cinemaSeating.includes(i));
// The source centre survives reordered items, the office/bridge switch and all seating presets.
export const pieceKey=(l:Level,i:Item)=>`${l.id}-${i.k}-${Math.round(i.x*1000)}-${Math.round(i.y*1000)}`;
export const turnAngle=(a:number)=>((a%360)+540)%360-180;
export function shifted(i:Item,delta?:Offset):Item{
  return delta?{...i,x:i.x+delta[0]/100,y:i.y+delta[1]/100,a:i.a+delta[2]}:i;
}
export function pieceBox(i:Item){
  const a=i.a*Math.PI/180;
  return {x:i.x,y:i.y,u:i.w/2,v:i.d/2,c:Math.cos(a),s:Math.sin(a)};
}
export function withFurniture(l:Level,d:Poses){
  const edits=moves(d);
  return withLiving(l,{...defaultLiving,...d}).map((i,j)=>
    shifted(withSetback(i,d.southSetback??defaultSetback),edits[pieceKey(l,l.items[j])]));
}
export function southTable(d:Poses){
  return shifted(item('dining',...diningLocations[d.southDining??'west'],tableDiameter,tableDiameter),moves(d)[southSet]);
}
export function northDiningAt(d:NorthDiningDesign&Arrangement):NorthDiningDesign{
  const edit=moves(d)[northSet];
  if(!edit)return d;
  const [x,y]=d.northTable;
  return {northSeats:d.northSeats,northDiagonal:d.northDiagonal,northTable:[x+edit[0]/100,y+edit[1]/100],northTurn:edit[2]};
}
export function piecesFor(l:Level,d:Setup):Piece[]{
  const edits=moves(d),base=withFurniture(l,{...d,furniture:undefined});
  const counts=new Map<string,number>();
  const pieces:Piece[]=[];
  function add(key:string,source:Item,home:Item,name:string){
    const n=(counts.get(name)??0)+1;
    counts.set(name,n);
    pieces.push({key,source,home,item:shifted(home,edits[key]),label:n===1?name:`${name} ${n}`});
  }
  l.items.forEach((i,j)=>{
    if(!movable(i))return;
    const name=i.k==='patioSeat'&&i.w>1?'Garden sofa':names[i.k]!;
    const prefix=l.id==='G'&&i.y>=0?`${groundWing(i)} `:'';
    add(pieceKey(l,i),i,base[j],prefix+name);
  });
  if(l.id==='G'){
    const south=southTable({southDining:d.southDining});
    const north=item('dining',...d.northTable,northTableDiameter,northTableDiameter);
    add(southSet,south,south,'South dining set');
    add(northSet,north,north,'North dining set');
  }
  return pieces;
}

// Local coordinates for the children of a desk or table. The same pivot moves the
// drawn symbols, seat footprints and 3D assembly.
export function seatParts(i:Item,key?:string,d?:NorthDiningDesign):Item[]{
  if(i.k==='desk')return [item('armchair',0,-i.d*.56,.46,.45,180)];
  if(i.k!=='dining')return [];
  if(key===southSet)return diningChairs;
  if(key===northSet&&d)return northChairs(d.northSeats,d.northDiagonal).map(c=>item('armchair',c.x,c.y,c.w,c.d,c.a));
  const parts:Item[]=[];
  for(const side of [-1,1]){
    const y=side*(i.d/2+.22),a=side===1?0:180;
    if(i.style)parts.push(item('armchair',0,y,.46,.45,a),item('armchair',side*(i.w/2+.19),0,.46,.45,-side*90));
    else for(const j of [-.5,.5])parts.push(item('armchair',j*i.w*.45,y,.46,.45,a));
  }
  return parts;
}
export function partsOf(i:Item,key?:string,d?:NorthDiningDesign){
  return [i,...seatParts(i,key,d).map(c=>{
    const [x,y]=placedPoint(i,c.x,c.y);
    return {...c,x,y,a:c.a+i.a};
  })];
}
export function offsetTo(home:Item,[x,y]:Pt,a:number):Offset{
  return [Math.round((x-home.x)*100),Math.round((y-home.y)*100),turnAngle(Math.round(a-home.a))];
}
export function changePose(current:Moves,key:string,delta:Offset):Moves{
  const prev=current[key]??[0,0,0];
  if(prev.every((n,k)=>n===delta[k]))return current;
  const next={...current};
  if(delta.some(Boolean))next[key]=delta;
  else delete next[key];
  return next;
}
export function replaceMoves(book:Variations,next:Moves):Variations{
  return book.active==='original'||next===book[book.active]?book:{...book,[book.active]:next};
}

export class FurnitureHistory {
  private past:Record<Slot,Moves[]>={A:[],B:[]};
  private future:Record<Slot,Moves[]>={A:[],B:[]};
  record(book:Variations,next:Moves){
    const slot=book.active;
    if(slot==='original'||next===book[slot])return book;
    const stack=this.past[slot];stack.push(book[slot]);
    if(stack.length>100)stack.shift();
    this.future[slot]=[];
    return replaceMoves(book,next);
  }
  peek(slot:Variations['active'],redo=false){
    return slot==='original'?undefined:(redo?this.future:this.past)[slot].at(-1);
  }
  step(book:Variations,redo=false){
    const slot=book.active;
    if(slot==='original')return book;
    const next=(redo?this.future:this.past)[slot].pop();
    if(!next)return book;
    (redo?this.past:this.future)[slot].push(book[slot]);
    return replaceMoves(book,next);
  }
}

export function encodeFurniture(book:Variations,plan:string){
  const pack=(slot:Moves)=>Object.entries(slot).map(([k,v])=>[k,...v].join(':')).join(',');
  const a=pack(book.A),b=pack(book.B);
  return a||b||book.active!=='A'?['1',plan,book.active,a,b].join('~'):'';
}
export function decodeFurniture(raw:string,plan:string,known:Set<string>):Variations|null{
  if(!raw)return emptyVariations();
  const [version,sheet,active,a,b,...rest]=raw.split('~');
  if(version!=='1'||plan!==sheet||rest.length||b===undefined)return null;
  if(active!=='A'&&active!=='B'&&active!=='original')return null;
  const book:Variations={active,A:{},B:{}};
  for(const slot of ['A','B'] as const){
    const entries=slot==='A'?a:b;
    if(!entries)continue;
    const edits:Record<string,Offset>={};
    for(const row of entries.split(',')){
      const [key,...values]=row.split(':');
      if(!known.has(key)||Object.hasOwn(edits,key)||values.length!==3||values.some(v=>!/^[-]?\d{1,4}$/.test(v)))return null;
      const [x,y,turn]=values.map(Number);
      if(Math.abs(x)>2000||Math.abs(y)>3600||Math.abs(turn)>180)return null;
      edits[key]=[x,y,turn];
    }
    book[slot]=edits;
  }
  return book;
}
