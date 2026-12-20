import { footprint,groundClearCm,inside,wallRect } from './plan';
import type { Gap,Item,Level,Rect,Wall } from './plan';

// The north house front door, G11 on the east wall. G08 and the basement door keep their paneled leaves.
export const doorStyles=[
  ['paneled','Paneled','Charred oak with two framed panels and a long brass pull'],
  ['rustic','Rustic','Country plank door with a six-light window and iron strap hinges'],
  ['modern','Modern','Flush slab with inlaid steel lines and a full-height pull'],
  ['glazed','Glazed','Slim frame with satin glass lights and a brass lever'],
] as const;
export type DoorStyle=typeof doorStyles[number][0];
export type DoorLeaf='single'|'half';
export const doorFinishes={
  charred:['Charred oak','#3d3934'],oak:['Natural oak','#b78f5f'],walnut:['Walnut','#6f5340'],
  black:['Black','#26282a'],white:['White','#f2f0ea'],sage:['Sage green','#8c9a84'],
  petrol:['Petrol blue','#2f505a'],oxblood:['Oxblood red','#6c2c27'],
} as const;
export type DoorFinish=keyof typeof doorFinishes;
export type DoorColor=DoorFinish|`#${string}`;
export const woodFinishes:readonly DoorFinish[]=['charred','oak','walnut'];
export const doorRanges={doorWidth:[80,130],doorHalf:[30,70],doorHeight:[200,300]} as const;
export type DoorMeasure=keyof typeof doorRanges;
export interface FrontDoorDesign extends Record<DoorMeasure,number> {
  doorStyle:DoorStyle;
  doorLeaf:DoorLeaf;
  doorColor:DoorColor;
}
export const defaultFrontDoor:FrontDoorDesign={doorStyle:'paneled',doorLeaf:'single',doorColor:'charred',doorWidth:100,doorHalf:45,doorHeight:280};
export const frontDoorKeys=Object.keys(defaultFrontDoor) as (keyof FrontDoorDesign)[];
// Keys that move the jambs, and so the wall, its windows and the walking limits.
export const doorOpeningKeys=['doorLeaf','doorWidth','doorHalf','doorHeight'] as const;

export const doorHex=(c:DoorColor)=>c.startsWith('#')?c:doorFinishes[c as DoorFinish][1];
export function readDoorColor(value:string|null):DoorColor|undefined{
  if(value&&Object.hasOwn(doorFinishes,value))return value as DoorFinish;
  const rgb=value?.match(/^#?([0-9a-f]{6})$/i);
  return rgb?`#${rgb[1].toLowerCase()}`:undefined;
}
export function readFrontDoor(params:URLSearchParams):FrontDoorDesign{
  const d={...defaultFrontDoor},style=params.get('doorStyle');
  if(doorStyles.some(([id])=>id===style))d.doorStyle=style as DoorStyle;
  if(params.get('doorLeaf')==='half')d.doorLeaf='half';
  d.doorColor=readDoorColor(params.get('doorColor'))??d.doorColor;
  for(const key of Object.keys(doorRanges) as DoorMeasure[]){
    const value=params.get(key),[min,max]=doorRanges[key];
    if(value&&/^\d+$/.test(value)&&+value>=min&&+value<=max)d[key]=+value;
  }
  return d;
}
export function writeFrontDoor(params:URLSearchParams,d:FrontDoorDesign){
  for(const key of frontDoorKeys){
    if(d[key]===defaultFrontDoor[key])params.delete(key);
    else params.set(key,String(d[key]).replace(/^#/,''));
  }
}

export const isFrontGap=(g:Gap)=>g.leaf==='entrance'&&g.id==='G11';
export const isFrontWall=(l:Level,w:Wall)=>l.id==='G'&&w.gaps.some(isFrontGap);
export function porchSide(w:Wall,g:Gap){
  const south=w.axis==='x'&&isFrontGap(g);
  return {sign:south?-1:1,lamp:south?g.at+g.w+.17:g.at-.17};
}
export const openingWidth=(d:Pick<FrontDoorDesign,'doorLeaf'|'doorWidth'|'doorHalf'>)=>(d.doorWidth+(d.doorLeaf==='half'?d.doorHalf:0))/100;
// The hinge jamb stays put as the opening grows. As on the sheets, a door in the
// north corner hangs from the corner side; elsewhere it hangs beside the closets.
export const doorAnchor=(w:Wall,g:Gap):'lo'|'hi'=>w.hi-(g.at+g.w)<.5?'hi':'lo';
export const doorPier=.20,minWindow=.30;
export interface WindowChange {id:string;from:number;to:number}

// Fitted units against the room face stop the opening 5 cm short of them; cross
// walls and the wall ends stop it 10 cm short. The drawn opening always fits.
const fixedUnits:Partial<Record<Item['k'],string>>={kitchen:'kitchen counter',fridge:'fridge',media:'TV wall',wallTv:'TV',
  closet:'wardrobe',entryCloset:'entry closets',shelf:'shelves',vanity:'vanity',shower:'shower',toilet:'WC'};
export const unitReturn=.05,wallReturn=.10;
export const maxOpening=doorRanges.doorWidth[1]+doorRanges.doorHalf[1],pairMin=doorRanges.doorWidth[0]+doorRanges.doorHalf[0];
export function doorRoom(l:Level,w:Wall,source:Gap){
  const anchor=doorAnchor(w,source),grow=anchor==='lo'?1:-1,jamb=anchor==='lo'?source.at:source.at+source.w;
  const vertical=w.axis==='y',mid=source.at+source.w/2;
  const probe=(s:number):[number,number]=>vertical?[w.line+s*(w.t/2+.1),mid]:[mid,w.line+s*(w.t/2+.1)];
  const side=l.floor.some(r=>inside(r,...probe(-1)))?-1:1,face=w.line+side*w.t/2;
  let edge=grow>0?w.hi-wallReturn:w.lo+wallReturn,stop='wall';
  function block(r:Rect,clear:number,name:string){
    const [lo,hi]=vertical?[r.x,r.X]:[r.y,r.Y],[a,b]=vertical?[r.y,r.Y]:[r.x,r.X];
    if(side<0?hi<face-.03||lo>=face:lo>face+.03||hi<=face)return;
    if(grow>0&&b>jamb+.001&&a-clear<edge){edge=a-clear;stop=name;}
    if(grow<0&&a<jamb-.001&&b+clear>edge){edge=b+clear;stop=name;}
  }
  for(const i of l.items){const name=fixedUnits[i.k];if(name)block(footprint(i),unitReturn,name);}
  for(const v of l.walls)if(v.axis!==w.axis)block(wallRect(v,v.lo,v.hi),wallReturn,'wall');
  const limit=Math.max(Math.round(source.w*100),Math.min(maxOpening,Math.floor(grow*(edge-jamb)*100+1e-6)));
  return {limit,stop:limit<maxOpening?stop:undefined};
}
// Keep the chosen sizes where they fit; otherwise narrow the door, then drop the half leaf.
export function fitFrontDoor(d:FrontDoorDesign,limit:number):FrontDoorDesign{
  const [wMin,wMax]=doorRanges.doorWidth,[hMin,hMax]=doorRanges.doorHalf;
  // Keep 300 cm readable in older links, but fit the actual leaf under the slab.
  const doorHeight=Math.min(d.doorHeight,groundClearCm);
  if(d.doorLeaf==='half'&&limit>=pairMin){
    const doorHalf=Math.max(hMin,Math.min(d.doorHalf,hMax,limit-wMin));
    return {...d,doorHeight,doorHalf,doorWidth:Math.max(wMin,Math.min(d.doorWidth,wMax,limit-doorHalf))};
  }
  return {...d,doorHeight,doorLeaf:'single',doorWidth:Math.max(wMin,Math.min(d.doorWidth,wMax,limit))};
}

// Resize G11 about its hinge jamb. A neighbouring window keeps a 20 cm pier:
// it narrows from the door side, and is omitted if under 30 cm would remain.
export function withFrontDoor(w:Wall,d:FrontDoorDesign){
  const source=w.gaps.find(isFrontGap);
  if(!source)return {wall:w,gap:undefined,anchor:'lo' as const,windows:[] as WindowChange[]};
  const anchor=doorAnchor(w,source),width=openingWidth(d),h=d.doorHeight/100;
  const same=Math.abs(width-source.w)<1e-9&&Math.abs(h-source.h)<1e-9;
  const gap:Gap=same?source:{...source,at:anchor==='lo'?source.at:source.at+source.w-width,w:width,h};
  const lo=gap.at-doorPier,hi=gap.at+gap.w+doorPier,windows:WindowChange[]=[];
  const gaps=w.gaps.flatMap(g=>{
    if(g===source)return [gap];
    if(g.at+g.w<=lo||g.at>=hi)return [g];
    const [start,end]=g.at>=gap.at?[hi,g.at+g.w]:[g.at,lo],kept=end-start>=minWindow;
    windows.push({id:g.id??'',from:g.w,to:kept?end-start:0});
    return kept?[{...g,at:start,w:end-start}]:[];
  });
  return {wall:same&&!windows.length?w:{...w,gaps},gap,anchor,windows};
}

// Leaves inside the 4.5 cm jambs, measured along the wall. The main leaf is
// hung from the anchored jamb; a half leaf is hung from the other jamb.
export const doorJamb=.045;
export function doorLeaves(gap:Gap,anchor:'lo'|'hi',d:Pick<FrontDoorDesign,'doorLeaf'|'doorWidth'>){
  const hand:1|-1=anchor==='lo'?1:-1,half=d.doorLeaf==='half',span=half?d.doorWidth/100:gap.w;
  const near=anchor==='lo'?gap.at:gap.at+gap.w,far=anchor==='lo'?gap.at+gap.w:gap.at;
  const meet=near+hand*span,hinge=near+hand*doorJamb;
  const main={hinge,hand,width:half?span-doorJamb-.0015:gap.w-2*doorJamb,center:near+hand*span/2,span};
  const spare=half?{hinge:far-hand*doorJamb,hand:-hand as 1|-1,width:Math.abs(far-meet)-doorJamb-.0015}:undefined;
  return {main,half:spare,meet,height:gap.h-.052};
}
// The bolted half leaf is solid when walking; the main leaf opens on approach.
export function halfLeafBounds(w:Wall,gap:Gap,anchor:'lo'|'hi',d:Pick<FrontDoorDesign,'doorLeaf'|'doorWidth'>){
  const half=doorLeaves(gap,anchor,d).half;
  if(!half)return;
  const a=Math.min(half.hinge,half.hinge+half.hand*half.width),b=Math.max(half.hinge,half.hinge+half.hand*half.width),t=.035;
  return w.axis==='x'?{x:a,y:w.line-t,X:b,Y:w.line+t}:{x:w.line-t,y:a,X:w.line+t,Y:b};
}

// Inside, face the door from the entry hall, or from the kitchen-living corner.
export const insideDoorView='Front door · inside';
export const doorViews=['Entrance door',insideDoorView];
export function insideView(w:Wall,g:Gap){
  const c=g.at+g.w/2,face=w.line-w.t/2,hall=doorAnchor(w,g)==='lo';
  if(w.axis==='x'&&isFrontGap(g))return {pos:[10.57,w.line+2.86] as [number,number],look:[c,w.line] as [number,number],hFov:74,vFov:69};
  // Keep the hall viewpoint clear of fully pulled island stools on the north-entry plan.
  return {pos:(hall?[face-2.45,c-.05]:[face-1.15,c-1.62]) as [number,number],look:[w.line,c] as [number,number],hFov:hall?72:84,vFov:hall?64:70};
}
