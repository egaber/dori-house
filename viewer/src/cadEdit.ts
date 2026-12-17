import { interiorHeight,wallRect } from './plan';
import type { Gap,Id,Item,Level,Pt,Rect,Wall } from './plan';
import { addGap,addItem,addSlab,changeNewGap,changeNewItem,changeNewSlab,changeNewWall,levelElements,
  setGapEdit,setItemEdit,setSlabEdit,setStairEdit,setWallEdit } from './structure';
import type { GapRef,ItemRef,ModelEdits,NewGapKind,SlabKind,SlabRef,StairEdit,WallRef } from './structure';
import { homeStairWidth,stairBounds,stairKey } from './stairEdits';
import type { Stair } from './navigation';
import { isFrontGap } from './frontDoor';
import { welcomeWall } from './stairAccess';
import { northEntry } from './homeDesign';
import { catalog,type CatalogId } from './catalog';
import { openingKey,type Variations } from './edits';

export type Kind='wall'|'gap'|'item'|'stair'|'slab'|'set';
export interface Selection { kind:Kind; key:string }
export const cm=(m:number)=>Math.round(m*100);
export const snap=(v:number,step:number)=>step>0?Math.round(v/step)*step:Math.round(v*1000)/1000;
export const box=(r:Rect)=>({x:r.x,y:r.y,width:r.X-r.x,height:r.Y-r.y});

// ---------- Lookups ----------
export const elementsOf=(l:Level)=>levelElements(l);
export const findWall=(l:Level,key:string)=>elementsOf(l).walls.find(r=>r.key===key);
export const findGap=(l:Level,key:string)=>elementsOf(l).gaps.find(r=>r.key===key);
export const findItem=(l:Level,key:string)=>elementsOf(l).items.find(r=>r.key===key);
export const findSlab=(l:Level,key:string)=>elementsOf(l).slabs.find(r=>r.key===key);
// Flights that start on this level, plus the ones arriving from below.
export const levelStairs=(l:Level,stairs:readonly Stair[])=>stairs.filter(s=>s.lower===l.id||s.upper===l.id);
export function stairRect(l:Level,s:Stair):Rect{
  const r=stairBounds(s),[ox,oy]=l.offset;
  return {x:r.x-ox,y:r.y-oy,X:r.X-ox,Y:r.Y-oy};
}

// Elements set by other panels: editing them here would be overridden.
export function managed(l:Level,sel:Selection):string{
  if(sel.kind==='wall'&&findWall(l,sel.key)?.wall===welcomeWall)
    return 'This wall holds the entry wardrobe and bench. Change them in Entry.';
  if(sel.kind==='gap'){
    const r=findGap(l,sel.key);
    if(r&&isFrontGap(r.gap))return 'Change the front door in Entry → Front door.';
    if(r?.wall===welcomeWall)return 'This concealed door belongs to the entry wardrobe. Change it in Entry.';
  }
  if(sel.kind==='item'){
    const r=findItem(l,sel.key);
    if(r&&northEntry(l,r.item))return 'Change the entry wardrobe and bench in Entry.';
  }
  return '';
}

// ---------- Walls ----------
type WallChange=Partial<{line:number;lo:number;hi:number;t:number;height:number|null}>;
export function editWall(doc:ModelEdits,ref:WallRef,change:WallChange):ModelEdits{
  if(ref.added){
    const {height,...rest}=change;
    return changeNewWall(doc,ref.key,{...rest,...(height!==undefined?{height:height??undefined}:{})});
  }
  return setWallEdit(doc,ref.key,{...doc.walls?.[ref.key],...change});
}
export function deleteWall(doc:ModelEdits,ref:WallRef):ModelEdits{
  return ref.added?changeNewWall(doc,ref.key,null):setWallEdit(doc,ref.key,{deleted:true});
}
// Perpendicular walls ending in this wall, and floor edges along it, follow it.
// Values are captured before a drag, because previews edit the live objects.
export type Follower={kind:'wall';ref:WallRef;end:'lo'|'hi';value:number;other:number}|
  {kind:'slab';ref:SlabRef;edge:'x'|'X'|'y'|'Y';value:number;other:number};
const opposite={x:'X',X:'x',y:'Y',Y:'y'} as const;
export function followers(l:Level,ref:WallRef):Follower[]{
  const w=ref.wall,band=w.t/2+.035,{walls,slabs}=elementsOf(l),out:Follower[]=[];
  for(const other of walls){
    const o=other.wall;
    if(o===w||o.axis===w.axis||o.line<w.lo-o.t/2-.035||o.line>w.hi+o.t/2+.035)continue;
    for(const end of ['lo','hi'] as const)if(Math.abs(o[end]-w.line)<=band)
      out.push({kind:'wall',ref:other,end,value:o[end],other:end==='lo'?o.hi:o.lo});
  }
  const across=w.axis==='x'?(['y','Y'] as const):(['x','X'] as const);
  const along=w.axis==='x'?(['x','X'] as const):(['y','Y'] as const);
  for(const s of slabs){
    const r=s.rect;
    if(Math.min(r[along[1]],w.hi)-Math.max(r[along[0]],w.lo)<.05)continue;
    for(const edge of across)if(Math.abs(r[edge]-w.line)<=band+.02)
      out.push({kind:'slab',ref:s,edge,value:r[edge],other:r[opposite[edge]]});
  }
  return out;
}
export function moveWall(doc:ModelEdits,ref:WallRef,from:number,line:number,follow:Follower[]):ModelEdits{
  const delta=line-from;
  let next=editWall(doc,ref,{line});
  for(const f of follow){
    const value=f.value+delta;
    // Never turn a joining wall or a floor inside out.
    if(f.kind==='wall'){
      if(f.end==='lo'?value<f.other-.05:value>f.other+.05)next=editWall(next,f.ref,{[f.end]:value});
    }else if(f.edge==='x'||f.edge==='y'?value<f.other-.05:value>f.other+.05)next=editSlab(next,f.ref,{[f.edge]:value});
  }
  return next;
}
// Magnetic alignment with the centrelines and faces of parallel walls.
export function alignLine(l:Level,ref:WallRef,line:number,tolerance:number){
  let best=line,distance=tolerance;
  for(const other of elementsOf(l).walls){
    const o=other.wall;
    if(o===ref.wall||o.axis!==ref.wall.axis)continue;
    for(const target of [o.line,o.line-o.t/2+ref.wall.t/2,o.line+o.t/2-ref.wall.t/2]){
      const d=Math.abs(target-line);
      if(d<distance){distance=d;best=target;}
    }
  }
  return best;
}
// Snap a point to wall centrelines, faces and ends, then to the grid.
export function snapPoint(l:Level,p:Pt,step:number,tolerance:number,exclude?:Wall):Pt{
  let x=snap(p[0],step),y=snap(p[1],step),dx=tolerance,dy=tolerance;
  if(!step)return [x,y];
  for(const {wall:w} of elementsOf(l).walls){
    if(w===exclude)continue;
    for(const target of [w.line,w.line-w.t/2,w.line+w.t/2]){
      if(w.axis==='y'&&p[1]>=w.lo-tolerance&&p[1]<=w.hi+tolerance&&Math.abs(target-p[0])<dx){dx=Math.abs(target-p[0]);x=target;}
      if(w.axis==='x'&&p[0]>=w.lo-tolerance&&p[0]<=w.hi+tolerance&&Math.abs(target-p[1])<dy){dy=Math.abs(target-p[1]);y=target;}
    }
    for(const end of [w.lo,w.hi]){
      if(w.axis==='x'&&Math.abs(end-p[0])<dx&&Math.abs(w.line-p[1])<w.t/2+tolerance){dx=Math.abs(end-p[0]);x=end;}
      if(w.axis==='y'&&Math.abs(end-p[1])<dy&&Math.abs(w.line-p[0])<w.t/2+tolerance){dy=Math.abs(end-p[1]);y=end;}
    }
  }
  return [x,y];
}
// Axis and span of a straight wall drawn from a to b.
export function drawnWall(a:Pt,b:Pt,t:number){
  const horizontal=Math.abs(b[0]-a[0])>=Math.abs(b[1]-a[1]);
  return horizontal?{axis:'x' as const,line:a[1],lo:Math.min(a[0],b[0]),hi:Math.max(a[0],b[0]),t}:
    {axis:'y' as const,line:a[0],lo:Math.min(a[1],b[1]),hi:Math.max(a[1],b[1]),t};
}

// ---------- Openings ----------
type GapChange=Partial<{at:number;w:number;h:number;sill:number;swing:1|-1;glass:Gap['glass']}>;
export function editGap(doc:ModelEdits,ref:GapRef,change:GapChange):ModelEdits{
  if(ref.added)return changeNewGap(doc,ref.key,change);
  return setGapEdit(doc,ref.key,{...doc.gaps?.[ref.key],...change});
}
export function deleteGap(doc:ModelEdits,ref:GapRef):ModelEdits{
  return ref.added?changeNewGap(doc,ref.key,null):setGapEdit(doc,ref.key,{deleted:true});
}
export const gapKind=(g:Gap):NewGapKind=>g.leaf?'door':g.id?'window':'opening';
export function gapName(g:Gap){
  if(g.leaf==='entrance')return g.id?`Entrance door ${g.id}`:'Entrance door';
  if(g.leaf==='country')return 'Double doors';
  if(g.leaf==='belgian')return 'Glazed office door';
  if(g.leaf==='concealed')return 'Concealed door';
  if(g.leaf)return 'Door';
  if(g.id)return g.slider?`Sliding glass ${g.id}`:`Window ${g.id}`;
  return 'Opening';
}
// Room along the wall for a new opening of width w, as close as possible to near.
export function freeSpot(wall:Wall,w:number,near=(wall.lo+wall.hi)/2){
  const margin=.10,taken=wall.gaps.map(g=>[g.at-margin,g.at+g.w+margin] as const);
  const lo=wall.lo+wall.t,hi=wall.hi-wall.t-w;
  if(hi<lo)return;
  const candidates=[near-w/2,lo,hi,...taken.flatMap(([a,b])=>[a-w,b])].map(v=>Math.max(lo,Math.min(hi,v)));
  candidates.sort((a,b)=>Math.abs(a+w/2-near)-Math.abs(b+w/2-near));
  return candidates.find(at=>taken.every(([a,b])=>at+w<=a||at>=b));
}
export function newOpening(doc:ModelEdits,ref:WallRef,kind:NewGapKind,clear:number,near?:number):[ModelEdits,string]|undefined{
  const top=ref.wall.height??clear;
  const size=kind==='door'?{w:.84,h:Math.min(interiorHeight,top-.05)}:kind==='window'?{w:1.2,h:Math.min(1.4,top-1.0),sill:.9}:
    {w:.9,h:Math.min(interiorHeight,top-.05)};
  if(size.h<.3)return;
  const at=freeSpot(ref.wall,size.w,near);
  if(at===undefined)return;
  return addGap(doc,{wall:ref.key,kind,at:snap(at,.01),...size,...(kind==='door'?{swing:1 as const}:{})});
}
// Overlapping or overhanging openings still build; the editor warns about them.
export function gapWarning(w:Wall){
  const gaps=[...w.gaps].sort((a,b)=>a.at-b.at);
  for(let j=0;j<gaps.length;j++){
    const g=gaps[j];
    if(g.at<w.lo-.001||g.at+g.w>w.hi+.001)return `${gapName(g)} runs past the end of its wall.`;
    if(j&&g.at<gaps[j-1].at+gaps[j-1].w-.001)return `${gapName(gaps[j-1])} and ${gapName(g)} overlap.`;
  }
  return '';
}

// ---------- Items ----------
type ItemChange=Partial<{x:number;y:number;a:number;w:number;d:number;mountCm:number}>;
export function editItem(doc:ModelEdits,ref:ItemRef,change:ItemChange):ModelEdits{
  if(ref.added)return changeNewItem(doc,ref.key,change);
  return setItemEdit(doc,ref.key,{...doc.items?.[ref.key],...change});
}
export function deleteItem(doc:ModelEdits,ref:ItemRef):ModelEdits{
  return ref.added?changeNewItem(doc,ref.key,null):setItemEdit(doc,ref.key,{...doc.items?.[ref.key],deleted:true});
}
export function restoreItem(doc:ModelEdits,key:string):ModelEdits{
  const {deleted:_,...rest}=doc.items?.[key]??{};
  return setItemEdit(doc,key,rest);
}
// Assemblies that the house builds around one source keep a single copy.
const single=new Set<Item['k']>(['island','kitchen','fridge','entryCloset','shoeBench','outdoorKitchen','media','dining']);
export const canCopy=(i:Item)=>!single.has(i.k)&&!(i.k==='closet'&&i.style===1);
export function addCatalogItem(doc:ModelEdits,level:Id,from:CatalogId,[x,y]:Pt,bounds?:Rect){
  const {w,d}=catalog[from].piece;
  const size=bounds?{x:(bounds.x+bounds.X)/2,y:(bounds.y+bounds.Y)/2,w:bounds.X-bounds.x,d:bounds.Y-bounds.y}:{x,y,w,d};
  return addItem(doc,{level,from,a:0,...size});
}
export function copyItem(doc:ModelEdits,l:Level,ref:ItemRef):[ModelEdits,string]{
  const original=ref.added?doc.newItems?.find(n=>n.id===ref.key):undefined;
  const i=ref.item,shift=Math.max(.3,Math.min(i.w,i.d)*.5);
  const x=i.x+(i.k==='outlet'&&i.a%180?0:shift),y=i.y-(i.k==='outlet'&&!(i.a%180)?0:shift);
  return addItem(doc,{level:l.id,from:original?.from??ref.key,x,y,a:i.a,w:i.w,d:i.d,
    ...(original?.mountCm!==undefined?{mountCm:original.mountCm}:{})});
}
export const itemNames:Partial<Record<Item['k'],string>>={
  sofa:'Sofa',lounge:'Lounge chair',entryArmchair:'Armchair',armchair:'Armchair',coffee:'Coffee table',hamper:'Basket',
  bed:'Bed',nightstand:'Nightstand',desk:'Desk & chair',closet:'Wardrobe',entryCloset:'Entry storage & bench',dining:'Dining set',
  rug:'Rug',media:'TV unit',wallTv:'Wall TV',vanity:'Vanity',shower:'Shower',toilet:'Toilet',plant:'Plant',art:'Artwork',
  shelf:'Shelving',lamp:'Floor lamp',shoeBench:'Shoe bench',patioSeat:'Garden seat',patioTable:'Garden table',
  outdoorKitchen:'Outdoor kitchen',kitchen:'Kitchen run',island:'Kitchen island',fridge:'Fridge & tall units',
};
export const itemName=(i:Item)=>'mountCm' in i?catalog[i.k].name:i.k==='media'&&i.style===1?'TV & fireplace wall':itemNames[i.k]??i.k;
// Drop the layout A/B entries of a copied piece or an added window that no longer exists.
export function pruneFurniture(book:Variations,level:Id,piece?:string,windowId?:string):Variations{
  function strip<T>(map:Readonly<Record<string,T>>|undefined,key:string|undefined){
    if(!map||!key||!Object.hasOwn(map,key))return map;
    const next={...map};delete next[key];return next;
  }
  const opening=windowId?openingKey(level,windowId):undefined;
  const A=strip(book.A,piece)!,B=strip(book.B,piece)!;
  const oA=strip(book.openings?.A,opening),oB=strip(book.openings?.B,opening);
  if(A===book.A&&B===book.B&&oA===book.openings?.A&&oB===book.openings?.B)return book;
  const next:Variations={...book,A,B};
  const openings={...(oA&&Object.keys(oA).length?{A:oA}:{}),...(oB&&Object.keys(oB).length?{B:oB}:{})};
  if(Object.keys(openings).length)next.openings=openings;else delete next.openings;
  return next;
}

// ---------- Stairs and floors ----------
export function editStair(doc:ModelEdits,s:Stair,change:StairEdit):ModelEdits{
  const key=stairKey(s)!;
  return setStairEdit(doc,key,{...doc.stairs?.[key],...change},homeStairWidth(key));
}
type SlabChange=Partial<{x:number;y:number;X:number;Y:number;deleted:true}>;
export function editSlab(doc:ModelEdits,ref:SlabRef,change:SlabChange):ModelEdits{
  if(ref.added){
    const {deleted,...rest}=change;
    return changeNewSlab(doc,ref.key,deleted?null:rest);
  }
  return setSlabEdit(doc,ref.key,{...doc.slabs?.[ref.key],...change});
}
export function addFloor(doc:ModelEdits,level:Id,kind:SlabKind,a:Pt,b:Pt){
  return addSlab(doc,{level,kind,x:Math.min(a[0],b[0]),y:Math.min(a[1],b[1]),X:Math.max(a[0],b[0]),Y:Math.max(a[1],b[1])});
}
export const slabNames:Record<SlabKind,string>={floor:'Floor',deck:'Terrace or paving',wet:'Stone floor (wet room)',raw:'Raw concrete floor'};

// ---------- Geometry ----------
export const wallBox=(w:Wall):Rect=>wallRect(w,w.lo,w.hi);
export const gapBox=(w:Wall,g:Gap):Rect=>wallRect(w,g.at,g.at+g.w,Math.max(w.t+.10,.30));
