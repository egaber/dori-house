import { H,footprint,rect,sillOf,win } from './plan';
import { openingEdits,openingKey,type Arrangement } from './edits';
import { editedWall,glazedGap,wallOpenings,wallProblem } from './openings';
import { eastFront,eastGlass } from './cinemaDesign';
import { centralHearth,centralSlider,tvTop,tvTransom,uncoveredGlass,withCentralWall,type CentralDesign } from './centralDesign';
import { kitchenFront,withEastKitchen,withWorktopWindow,type EastKitchenDesign } from './eastKitchen';
import { hasWestWall,westWallFor,type SwitchbackDesign } from './switchback';
import type { FittedKitchen,Gap,Item,Level,Wall } from './plan';
import { defaultSetback,maxSetback,southFront } from './south';
import type { SouthDining } from './south';
import { defaultFrontDoor,doorRanges,doorRoom,fitFrontDoor,isFrontGap,isFrontWall,withFrontDoor,type FrontDoorDesign } from './frontDoor';
import { editableWindowIds,fixedHeight,homeLine,isAddedWall } from './structure';
import type { HeightDesign } from './homeDesign';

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
export function readDesign(params:URLSearchParams,plan=params.get('plan')):GardenDesign{
  const end=params.get('islandEnd'),glazing=params.get('glazing'),stools=params.get('stools')?.split(',').map(Number);
  const dining=params.get('southDining');
  const setback=params.get('southSetback');
  const cm=setback&&/^\d+$/.test(setback)?Number(setback):defaultSetback;
  return {
    islandEnd:end==='oak'||end==='fluted'?end:'waterfall',
    worktop:params.get('worktop')==='marble'?'marble':'quartz',
    southDining:plan==='main'?'entry':dining==='island'?'island':plan==='sketch'&&dining!=='west'?'entry':'west',
    southSetback:cm<=maxSetback?cm:defaultSetback,
    islandFront:params.get('islandFront')==='glass'?'glass':'oak',
    glazing:glazing==='panorama'||plan!=='main'&&(glazing==='gap30'||glazing==='gap10')?glazing:'plan',
    stools:stools?.length===6&&stools.every(n=>Number.isInteger(n)&&n>=0&&n<=maxPull)?stools:tucked,
  };
}
export function writeDesign(params:URLSearchParams,d:GardenDesign,plan=params.get('plan')){
  const defaults=readDesign(new URLSearchParams(),plan);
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
  const hob=fit==='return'?null:garden?{x:hand*(r-.80),y:0,w:.60,d:.50}:small?{x:r-.38,y:.012,w:.32,d:.43}:null;
  return {l,r,workLeft,workRight,sinkX,sinkW:garden||!small?.575:.445,hob};
}

// Work from the dining end toward the hob. The two east-wall kitchens are mirrored.
export function islandLayout(i:Island){
  // The mirrored layout is a property of the source, not the edited rotation.
  const {w,d}=i,hand=(i.sourceAngle??i.a)===-90?-1:1,seatEnd=-w/2,cookEnd=w/2;
  const start=seatEnd+(i.row?.055:.43),deep=i.row?start:seatEnd+1.335,last=cookEnd-.052;
  const face=-d/2+.38,spine=d/2-.38,back=d/2-.038;
  const wineW=.42,wineX=last-.014-wineW/2;
  const displayEnd=wineX-wineW/2-.014;
  const drawers=Math.max(1,Math.round((last-deep)/.62)),pitch=(last-deep)/drawers;
  const hob={x:hand*(cookEnd-.365),y:d*.14,w:.30,d:.50};
  return {hand,seatEnd,cookEnd,start,deep,last,face,spine,back,wineW,wineX,displayEnd,hob,drawers,pitch};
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
    const w=.418,d=.49,sideways=Math.abs(a)===90,u=(sideways?d:w)/2,v=(sideways?w:d)/2;
    return {x,y,a,w,d,bounds:rect(x-u,y-v,x+u,y+v)};
  }
  if(i.fit==='pine')return Array.from({length:6},(_,j)=>seat((j-2.5)*w/6,-d/2-.072,180));
  if(i.row)return [-1,0,1].map((k,j)=>seat(k*.61,-d/2+.085-pulls[j]/100,180));
  const {hand,seatEnd}=islandLayout(i);
  // The two end seats occupy the corners; start the opposing pairs past their legs.
  const inset=(index:number)=>.085-pulls[index]/100;
  const side=(index:number,offset:number,sign:number)=>seat(hand*(seatEnd+offset),sign*(d/2-inset(index)),sign===1?0:180);
  const end=(index:number,sign:number)=>seat(hand*(seatEnd+inset(index)),sign*.25,hand*90);
  return [end(0,1),side(1,.56,1),side(2,1.06,1),side(3,1.06,-1),side(4,.56,-1),end(5,-1)];
}

// The garden facade keeps its glazing options when the plan editor moves it.
export const isGardenWall=(l:Level,w:Wall)=>l.id==='G'&&w.axis==='x'&&!isAddedWall(w)&&homeLine(w)===16.05;
const tallGlass=(g:Gap)=>glazedGap(g)&&sillOf(g)===0;

// Both drops start at the bare ceiling. A shorter wall still limits the opening.
export const glazingTop=(l:Level,drop=0)=>l.id==='G'?(Math.round(l.clear*100)-drop)/100:l.clear;
export function presetHeight(l:Level,w:Wall,g:Gap,drop=0){
  const top=w.height??l.clear;
  if(l.main&&l.id==='A'||!glazedGap(g))return g.h;
  if(fixedHeight(g))return l.id==='G'?Math.min(g.h,Math.max(0,top-sillOf(g))):g.h;
  if(!tallGlass(g)&&!(l.id==='G'&&g.muntins))return g.h;
  return (l.id==='G'?Math.min(top,glazingTop(l,drop)):top)-sillOf(g);
}
function modelWall(l:Level,w:Wall,drop=0,pierCm?:number):Wall{
  if(l.main&&l.id==='A'||!w.gaps.some(glazedGap))return w;
  const gaps=w.gaps.map(g=>{
    const h=presetHeight(l,w,g,drop);
    return tallGlass(g)||h!==g.h?{...g,h}:g;
  });
  if(pierCm!==undefined)for(let j=1;j<gaps.length;j++){
    const a=gaps[j-1],b=gaps[j];
    if(!tallGlass(a)||!tallGlass(b))continue;
    if(l.tvPier&&a.at<l.tvPier.x&&b.at>=l.tvPier.X)continue;
    // Widen both openings equally, keeping the pier centre and outer jambs fixed.
    const extra=Math.max(0,b.at-(a.at+a.w)-pierCm/100)/2;
    a.w+=extra;b.at-=extra;b.w+=extra;
  }
  return {...w,gaps};
}
export type GroundOptions=Partial<CentralDesign&EastKitchenDesign&FrontDoorDesign&SwitchbackDesign&HeightDesign>;
// Apply optional fitted pieces only after resolving the editor's stable furniture indices.
export function withFitOut(l:Level,d:GroundOptions,items:Item[]){
  return withEastKitchen(l,d,withCentralWall(l,d,items));
}
// Fit generated openings before sizing the glass, and layout-specific edits last.
function shaped(l:Level,w:Wall,drop=0){
  const south=southFront(l,w),east=eastFront(l,south);
  const wall=modelWall(l,kitchenFront(l,east),drop);
  if(east===w)return wall;
  // Older fronts merge drawn panes. Use the first edited pane's height, not its jambs or track.
  const source=w.gaps.find(g=>glazedGap(g)&&!east.gaps.includes(g)&&fixedHeight(g));
  if(!source)return wall;
  const id=south===w?eastGlass:south.gaps[0].id,sill=sillOf(source),h=presetHeight(l,w,source);
  return {...wall,gaps:wall.gaps.map(g=>{
    if(g.id!==id)return g;
    const pass=g.pass&&sill===0&&h>=2;
    return {...g,sill,h,pass,slider:pass?g.slider:undefined,...(source.glass?{glass:source.glass}:{})};
  })};
}
export function permanentWalls(l:Level,d:Arrangement&GroundOptions={}){
  return l.walls.filter(w=>w!==westWallFor(l)&&!isGardenWall(l,w)&&!isFrontWall(l,w)).map(w=>editedWall(l,shaped(l,w,d.glazingDrop),d));
}
// Like the garden glazing, the front door wall follows the chosen door, fitted to the plan.
export function frontEntrance(l:Level,door:FrontDoorDesign&Arrangement&GroundOptions=defaultFrontDoor){
  const w=l.walls.find(w=>isFrontWall(l,w));
  if(!w)return;
  const wall=shaped(l,w,door.glazingDrop),room=doorRoom(l,wall,wall.gaps.find(isFrontGap)!),design=fitFrontDoor(door,room.limit);
  const fitted=withFrontDoor(wall,design);
  return {...fitted,wall:editedWall(l,fitted.wall,door),...room,design};
}
export function frontWalls(l:Level,door?:FrontDoorDesign&Arrangement&GroundOptions){
  const entrance=frontEntrance(l,door);
  return entrance?[entrance.wall]:[];
}
function gardenGlazing(l:Level,glazing:Glazing,worktopWindow?:number,drop=0){
  const walls=l.walls.filter(w=>isGardenWall(l,w));
  if(glazing!=='panorama')return walls.map(w=>{
    const front=modelWall(l,w,drop,glazing==='plan'?undefined:pierWidths[glazing]);
    if(l.eastKitchen)return withWorktopWindow(front,worktopWindow);
    if(!l.central)return front;
    return {...front,gaps:front.gaps.map(g=>g.id==='G02'?{...g,pass:false}:
      g.id==='G03'&&sillOf(g)===0&&g.h>=2?{...g,pass:true,slider:centralSlider(g.at)}:g)};
  });
  if(!walls.length)return [];
  const {lo,line,t}=walls[0],hi=walls[walls.length-1].hi;
  const glass=win('Panorama',lo+t,hi-lo-2*t,glazingTop(l,drop),0,true);
  return [H(line,lo,hi,t,[{...glass,slider:l.main?centralSlider(7.90):l.central?centralSlider():{lo:4.62,hi:7.35}}])];
}
const gardenPier=(l:Level,centralTv?:boolean)=>l.tvPier??(l.central&&centralTv?footprint(centralHearth):undefined);
export function gardenFront(l:Level,glazing:Glazing,worktopWindow?:number,design:GroundOptions&Arrangement={}){
  const front=gardenGlazing(l,glazing,worktopWindow,design.glazingDrop);
  // Set the outer jambs first. A narrow-pier preset must never widen a window back into the TV wall.
  const pier=gardenPier(l,design.centralTv);
  return front.map(w=>{
    if(!pier)return editedWall(l,w,design);
    const wall=editedWall(l,{...w,gaps:w.gaps.flatMap(g=>uncoveredGlass(g,pier))},design);
    const sill=tvTop(l,design.tvHeight),head=Math.min(w.height??l.clear,glazingTop(l,design.glazingDrop));
    if(l.main||sill>=head||pier.x<w.lo||pier.X>w.hi)return wall;
    const glass=win(tvTransom,pier.x,pier.X-pier.x,head-sill,sill);
    return {...wall,gaps:[...wall.gaps,glass].sort((a,b)=>a.at-b.at)};
  });
}
export function gardenGapCm(l:Level){
  for(const w of gardenFront(l,'plan')){
    for(let j=1;j<w.gaps.length;j++){
      const a=w.gaps[j-1],b=w.gaps[j];
      if(tallGlass(a)&&tallGlass(b)&&!(l.tvPier&&a.at<l.tvPier.x&&b.at>=l.tvPier.X))return Math.round((b.at-a.at-a.w)*100);
    }
  }
}
export function visibleWalls(l:Level,glazing:Glazing,design:GroundOptions&Arrangement={}){
  const west=hasWestWall(l)&&!design.openWest?[westWallFor(l)]:[];
  return [...permanentWalls(l,design),...west,...frontWalls(l,{...defaultFrontDoor,...design}),
    ...gardenFront(l,glazing,design.worktopWindow,design)];
}
type WindowDesign=GroundOptions&Arrangement&{glazing:Glazing};
function presetWalls(l:Level,d:WindowDesign){
  // The transom is controlled by TV height, not an independent editable opening.
  return visibleWalls(l,d.glazing,{...d,furniture:undefined,tvHeight:undefined});
}
export function openingsFor(l:Level,d:WindowDesign){
  return presetWalls(l,d).flatMap(w=>wallOpenings(l,w,d));
}
export function knownOpeningKeys(levels:Iterable<Level>){
  const keys=new Set<string>();
  for(const l of levels){
    // Include dormant facade variants and windows temporarily covered by the entry door.
    const walls=l.walls.filter(w=>!isGardenWall(l,w)).map(w=>shaped(l,w));
    for(const mode of ['plan','panorama'] as const){
      walls.push(...gardenFront(l,mode));
      if(l.central)walls.push(...gardenFront(l,mode,undefined,{centralTv:true}));
    }
    for(const w of walls)for(const g of w.gaps)if(glazedGap(g))keys.add(openingKey(l.id,g.id));
    // Openings moved or removed in the plan editor keep their Windows edits.
    for(const id of editableWindowIds(l.id))keys.add(openingKey(l.id,id));
  }
  return keys;
}
export function openingProblem(l:Level,d:WindowDesign){
  const pending=new Set(Object.keys(openingEdits(d)).filter(key=>key.startsWith(l.id+':')));
  if(!pending.size)return '';
  function check(w:Wall,centralTv=false){
    const keys=w.gaps.filter(glazedGap).map(g=>openingKey(l.id,g.id)).filter(key=>pending.has(key));
    if(!keys.length)return '';
    const blocked=isGardenWall(l,w)?gardenPier(l,centralTv):undefined;
    const error=wallProblem(l,w,d,blocked);
    if(!error)for(const key of keys)pending.delete(key);
    return error;
  }
  for(const w of presetWalls(l,d)){
    const error=check(w,d.centralTv);
    if(error)return error;
  }
  if(!pending.size)return '';
  // A wide door can hide a window; Panorama and the TV wall replace whole
  // openings. A dormant edit must fit at least one preset that exposes it.
  for(const w of frontWalls(l,{...defaultFrontDoor,doorWidth:doorRanges.doorWidth[0]})){
    const error=check(w);
    if(error)return error;
  }
  for(const centralTv of l.central?[false,true]:[false]){
    for(const mode of ['plan','gap30','gap10','panorama'] as const){
      if(!pending.size)return '';
      for(const w of gardenFront(l,mode,d.worktopWindow,{centralTv}))check(w,centralTv);
    }
  }
  return pending.size?`No matching wall fits the edits for ${[...pending].join(', ')}.`:'';
}
