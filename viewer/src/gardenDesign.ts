import { H,rect,sillOf,win } from './plan';
import { eastFront } from './cinemaDesign';
import { centralSlider,withCentralWall,type CentralDesign } from './centralDesign';
import { kitchenFront,withEastKitchen,withWorktopWindow,type EastKitchenDesign } from './eastKitchen';
import { hasWestWall,westPartition,type SwitchbackDesign } from './switchback';
import type { FittedKitchen,Gap,Item,Level,Wall } from './plan';
import { defaultSetback,maxSetback,southFront } from './south';
import type { SouthDining } from './south';
import { defaultFrontDoor,doorRoom,fitFrontDoor,isFrontGap,isFrontWall,withFrontDoor,type FrontDoorDesign } from './frontDoor';

export type Island=Extract<FittedKitchen,{k:'island'}>;
export type KitchenRun=Extract<FittedKitchen,{k:'kitchen'}>;
export const maxPull=34;
export const tucked:readonly number[]=[0,0,0,0,0,0];
export const pierWidths={gap30:30,gap10:10} as const;
export type Glazing='plan'|keyof typeof pierWidths|'panorama';
export interface GardenDesign {
  islandEnd:'waterfall'|'oak'|'fluted';
  worktop:'quartz'|'marble';
  islandFront:'oak'|'glass';
  glazing:Glazing;
  southDining:SouthDining;
  southSetback:number;
  stools:readonly number[];
}
export function readDesign(params:URLSearchParams):GardenDesign{
  const end=params.get('islandEnd'),glazing=params.get('glazing'),stools=params.get('stools')?.split(',').map(Number);
  const setback=params.get('southSetback');
  const cm=setback&&/^\d+$/.test(setback)?Number(setback):defaultSetback;
  return {
    islandEnd:end==='oak'||end==='fluted'?end:'waterfall',
    worktop:params.get('worktop')==='marble'?'marble':'quartz',
    southDining:params.get('southDining')==='island'?'island':'west',
    southSetback:cm<=maxSetback?cm:defaultSetback,
    islandFront:params.get('islandFront')==='glass'?'glass':'oak',
    glazing:glazing==='panorama'||glazing==='gap30'||glazing==='gap10'?glazing:'plan',
    stools:stools?.length===6&&stools.every(n=>Number.isInteger(n)&&n>=0&&n<=maxPull)?stools:tucked,
  };
}
export function writeDesign(params:URLSearchParams,d:GardenDesign){
  const defaults=readDesign(new URLSearchParams());
  for(const key of ['islandEnd','worktop','islandFront','glazing','southDining'] as const){
    if(d[key]===defaults[key])params.delete(key);else params.set(key,d[key]);
  }
  if(d.stools.some(Boolean))params.set('stools',d.stools.join(','));
  else params.delete('stools');
  if(d.southSetback!==defaults.southSetback)params.set('southSetback',String(d.southSetback));
  else params.delete('southSetback');
}

export const isGardenIsland=(i:Item):i is Island&{fit:'oak'}=>i.k==='island'&&i.fit==='oak';
export const isGardenRun=(l:Level,i:Item)=>l.id==='G'&&i.k==='kitchen'&&i.fit!=='sink-niche';

export function hobZones({x,y,w,d}:{x:number;y:number;w:number;d:number}){
  const cols=w>.45?2:1,rad=d>.45?.091:cols===1?.066:.079;
  return Array.from({length:cols*2},(_,j)=>({
    x:x+(Math.floor(j/2)-(cols-1)/2)*w*.50,y:y+(j%2?1:-1)*d*.233,rad,
  }));
}

export const tallBay=.60;
export function wallFit(i:KitchenRun,garden:boolean){
  const {w,fit}=i,l=-w/2,r=w/2,tall=fit==='appliance-wall',small=fit==='window-run';
  const bank=fit==='sink-niche'?2*tallBay:0;
  const workLeft=tall?l+.675+1.19:l+bank,workRight=r-bank,hand=i.a===-90?-1:1;
  const sinkX=tall?workLeft+(r-workLeft)*.34:small?(garden?hand:1)*(l+w*.34):0;
  const hob=garden?{x:hand*(r-.80),y:0,w:.60,d:.50}:small?{x:r-.38,y:.012,w:.32,d:.43}:null;
  return {l,r,workLeft,workRight,sinkX,sinkW:garden||!small?.575:.445,hob};
}

// Work from the dining end toward the hob. The two east-wall kitchens are mirrored.
export function islandLayout(i:Island){
  const {w,d}=i,hand=i.a===-90?-1:1,seatEnd=-w/2,cookEnd=w/2;
  const start=seatEnd+.43,deep=seatEnd+1.335,last=cookEnd-.052;
  const face=-d/2+.38,spine=d/2-.38,back=d/2-.038;
  const wineW=.42,wineX=last-.014-wineW/2;
  const displayEnd=wineX-wineW/2-.014;
  const hob={x:hand*(cookEnd-.365),y:d*.14,w:.30,d:.50};
  return {hand,seatEnd,cookEnd,start,deep,last,face,spine,back,wineW,wineX,displayEnd,hob};
}
export function frontBody(i:Island){
  const back=i.d/2-.026,front=-i.d/2+Math.min(.30,i.d*.275);
  const w=i.w-.060,wineW=.42,wineX=-w/2+wineW/2+.022;
  const hob={x:-i.w*.235,y:i.d*.124,w:.60,d:.43};
  return {front,back,cy:(front+back)/2,depth:back-front,w,wineW,wineX,left:wineX+wineW/2+.009,right:w/2-.016,hob};
}
export function islandSeats(i:Island,pulls:readonly number[]=tucked){
  const {w,d}=i;
  function seat(x:number,y:number,a:number){
    const sideways=Math.abs(a)===90,u=sideways?.245:.209,v=sideways?.209:.245;
    return {x,y,a,bounds:rect(x-u,y-v,x+u,y+v)};
  }
  if(i.fit==='pine')return Array.from({length:6},(_,j)=>seat((j-2.5)*w/6,-d/2-.072,180));
  const {hand,seatEnd}=islandLayout(i);
  // The two end seats occupy the corners; start the opposing pairs past their legs.
  const inset=(index:number)=>.085-pulls[index]/100;
  const side=(index:number,offset:number,sign:number)=>seat(hand*(seatEnd+offset),sign*(d/2-inset(index)),sign===1?0:180);
  const end=(index:number,sign:number)=>seat(hand*(seatEnd+inset(index)),sign*.25,hand*90);
  return [end(0,1),side(1,.56,1),side(2,1.06,1),side(3,1.06,-1),side(4,.56,-1),end(5,-1)];
}

export const isGardenWall=(l:Level,w:Wall)=>l.id==='G'&&w.axis==='x'&&w.line===16.05;
const tallGlass=(g:Gap)=>!!g.id&&!g.leaf&&sillOf(g)===0;

// Keep the PDF register intact. Only floor-level glazing meets the local ceiling.
function modelWall(l:Level,w:Wall,pierCm?:number):Wall{
  if(!w.gaps.some(tallGlass))return w;
  const gaps=w.gaps.map(g=>tallGlass(g)?{...g,h:l.clear}:g);
  if(pierCm!==undefined)for(let j=1;j<gaps.length;j++){
    const a=gaps[j-1],b=gaps[j];
    if(!tallGlass(a)||!tallGlass(b))continue;
    // Widen both openings equally, keeping the pier centre and outer jambs fixed.
    const extra=Math.max(0,b.at-(a.at+a.w)-pierCm/100)/2;
    a.w+=extra;b.at-=extra;b.w+=extra;
  }
  return {...w,gaps};
}
export type GroundOptions=Partial<CentralDesign&EastKitchenDesign&FrontDoorDesign&SwitchbackDesign>;
// Apply optional fitted pieces only after resolving the editor's stable furniture indices.
export function withFitOut(l:Level,d:GroundOptions,items:Item[]){
  return withEastKitchen(l,d,withCentralWall(l,d,items));
}
const shaped=(l:Level,w:Wall)=>kitchenFront(l,eastFront(l,southFront(l,modelWall(l,w))));
export function permanentWalls(l:Level){
  return l.walls.filter(w=>w!==westPartition&&!isGardenWall(l,w)&&!isFrontWall(l,w)).map(w=>shaped(l,w));
}
// Like the garden glazing, the front door wall follows the chosen door, fitted to the plan.
export function frontEntrance(l:Level,door:FrontDoorDesign=defaultFrontDoor){
  const w=l.walls.find(w=>isFrontWall(l,w));
  if(!w)return;
  const wall=shaped(l,w),room=doorRoom(l,wall,wall.gaps.find(isFrontGap)!),design=fitFrontDoor(door,room.limit);
  return {...withFrontDoor(wall,design),...room,design};
}
export function frontWalls(l:Level,door?:FrontDoorDesign){
  const entrance=frontEntrance(l,door);
  return entrance?[entrance.wall]:[];
}
export function gardenFront(l:Level,glazing:Glazing,worktopWindow?:number){
  const walls=l.walls.filter(w=>isGardenWall(l,w));
  if(glazing!=='panorama')return walls.map(w=>{
    const front=modelWall(l,w,glazing==='plan'?undefined:pierWidths[glazing]);
    if(l.eastKitchen)return withWorktopWindow(front,worktopWindow);
    if(!l.central)return front;
    return {...front,gaps:front.gaps.map(g=>g.id==='G02'?{...g,pass:false}:
      g.id==='G03'?{...g,pass:true,slider:centralSlider(g.at)}:g)};
  });
  if(!walls.length)return [];
  const {lo,line,t}=walls[0],hi=walls[walls.length-1].hi;
  const glass=win('Panorama',lo+t,hi-lo-2*t,l.clear,0,true);
  return [H(line,lo,hi,t,[{...glass,slider:l.central?centralSlider():{lo:4.62,hi:7.35}}])];
}
export function gardenGapCm(l:Level){
  for(const w of gardenFront(l,'plan')){
    for(let j=1;j<w.gaps.length;j++){
      const a=w.gaps[j-1],b=w.gaps[j];
      if(tallGlass(a)&&tallGlass(b))return Math.round((b.at-a.at-a.w)*100);
    }
  }
}
export function visibleWalls(l:Level,glazing:Glazing,design?:FrontDoorDesign&GroundOptions){
  const west=hasWestWall(l)&&!design?.openWest?[westPartition]:[];
  return [...permanentWalls(l),...west,...frontWalls(l,design),...gardenFront(l,glazing,design?.worktopWindow)];
}
