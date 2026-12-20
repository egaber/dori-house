import { footprint,inside,placedRect,rect,wallParts } from './plan';
import type { Item,Level,Pt,Rect } from './plan';
import { withEntry } from './entry';
import { westOpen,westRimFor } from './switchback';
import { defaultFrontDoor } from './frontDoor';
import type { LivingDesign } from './living';
import { southTable,withFurniture,type Arrangement } from './furniture';
import { defaultEntry } from './homeDesign';
import type { EntryDesign } from './homeDesign';
import { islandSeats,isGardenIsland,visibleWalls,withFitOut,type GroundOptions } from './gardenDesign';
import type { GardenDesign } from './gardenDesign';
import { EYE,stairs } from './navigation';
import { diningBounds } from './south';
import { diningRects,northHouse,northTableDiameter,northTableHeight,tableRects } from './northDining';
import type { NorthDiningDesign } from './northDining';

export interface Obstacle { r:Rect; name:string }
type SpaceDesign=Pick<GardenDesign,'glazing'|'stools'>&Partial<Pick<GardenDesign,'southDining'|'southSetback'>>&Partial<EntryDesign&LivingDesign>&Arrangement&GroundOptions;
const names:Partial<Record<Item['k'],string>>={
  sofa:'sofa',lounge:'chair',entryArmchair:'armchair',armchair:'armchair',coffee:'coffee table',bed:'bed',nightstand:'nightstand',desk:'desk',
  closet:'wardrobe',entryCloset:'entry closet',dining:'table',media:'TV unit',vanity:'vanity',shower:'shower',toilet:'WC',plant:'plant',
  shelf:'shelf',lamp:'floor lamp',kitchen:'kitchen',island:'island',fridge:'fridge',shoeBench:'bench',
};
// Everything a seated table could run into: walls and glass, furniture, stools, stairs and floor openings.
export function diningObstacles(l:Level,design:SpaceDesign):Obstacle[]{
  const out:Obstacle[]=[];
  for(const w of visibleWalls(l,design.glazing,{...defaultFrontDoor,...design}))for(const p of wallParts(w,l.clear))
    if(p.bottom<northTableHeight&&p.top>.05)out.push({r:p.bounds,name:p.type==='glass'?'glass':'wall'});
  if(westOpen(l,design))out.push({r:westRimFor(l),name:'stair'});
  const items=withFitOut(l,design,withFurniture(l,design));
  for(const {item:i} of withEntry(l,{...defaultEntry,...design},items)){
    if(i.deleted)continue;
    const name=names[i.k];if(!name)continue;
    out.push({r:footprint(i),name});
    if(i.k==='island')for(const s of islandSeats(i,isGardenIsland(i)?design.stools:undefined))out.push({r:placedRect(i,s.bounds),name:'stool'});
  }
  for(const r of diningBounds(design.southDining??'west',southTable(design)))out.push({r,name:'table'});
  for(const s of stairs){
    if(s.lower===l.id)for(const t of s.steps)out.push({r:t.r,name:'stair'});
    if(s.upper===l.id)for(const r of s.holes)out.push({r,name:'stair'});
  }
  return out;
}
const overlaps=(a:Rect,b:Rect,gap=0)=>a.x<b.X+gap&&b.x<a.X+gap&&a.y<b.Y+gap&&b.y<a.Y+gap;
// A rectangle is indoors when a fine grid of its points lies on the level's slabs.
function indoors(l:Level,r:Rect){
  const nx=Math.max(2,Math.ceil((r.X-r.x)/.1)),ny=Math.max(2,Math.ceil((r.Y-r.y)/.1));
  for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){
    if(i>0&&i<nx&&j>0&&j<ny)continue;
    const x=r.x+(r.X-r.x)*i/nx,y=r.y+(r.Y-r.y)*j/ny;
    if(!l.floor.some(f=>inside(f,x,y)))return false;
  }
  return true;
}
export function fits(l:Level,d:NorthDiningDesign,obstacles:Obstacle[],keepClear:Rect[]=[]){
  const parts=diningRects(d),zone=northHouse;
  return parts.every(r=>r.x>=zone.x&&r.X<=zone.X&&r.y>=zone.y&&r.Y<=zone.Y&&indoors(l,r))&&
    !parts.some(r=>obstacles.some(o=>overlaps(r,o.r))||keepClear.some(k=>overlaps(r,k)));
}
const cm=(v:number)=>Math.round(v*100)/100;
// Nearest position, spiralling out from the current one, where the set fits.
export function nearestFit(l:Level,d:NorthDiningDesign,obstacles:Obstacle[],keepClear:Rect[]=[],reach=1.5):Pt|null{
  if(fits(l,d,obstacles,keepClear))return d.northTable;
  const [x,y]=d.northTable;
  for(let r=.02;r<=reach+1e-9;r+=.02)for(let a=0;a<360;a+=10){
    const p:Pt=[cm(x+r*Math.cos(a*Math.PI/180)),cm(y+r*Math.sin(a*Math.PI/180))];
    if(fits(l,{...d,northTable:p},obstacles,keepClear))return p;
  }
  return null;
}
// Move toward a target in short steps, sliding along whatever stops the table.
export function slide(l:Level,d:NorthDiningDesign,target:Pt,obstacles:Obstacle[],keepClear:Rect[]=[]):Pt{
  const at=(p:Pt)=>fits(l,{...d,northTable:p},obstacles,keepClear);
  const goal:Pt=[cm(target[0]),cm(target[1])];
  if(at(goal))return goal;
  let [x,y]=d.northTable;
  const dx=goal[0]-x,dy=goal[1]-y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.02));
  for(let k=1;k<=n;k++){
    const tx=cm(d.northTable[0]+dx*k/n),ty=cm(d.northTable[1]+dy*k/n);
    if(at([tx,ty])){x=tx;y=ty;}
    else if(at([tx,y]))x=tx;
    else if(at([x,ty]))y=ty;
  }
  return [x,y];
}
export interface Gap { dir:'west'|'east'|'south'|'north'; distance:number; name:string; from:Pt; to:Pt }
// Free distance from the edge of the top to the nearest obstacle on each axis.
export function clearances([x,y]:Pt,obstacles:Obstacle[],reach=6,d?:NorthDiningDesign):Gap[]{
  if(d?.northDeleted)return [];
  const top=d?.northSeats===8?tableRects([x,y],d)[0]:undefined;
  const scale=d?.northScale??1;
  const dirs=[['west',-1,0],['east',1,0],['south',0,-1],['north',0,1]] as const;
  return dirs.flatMap(([dir,ux,uy])=>{
    const r=top?(ux?top.X-x:top.Y-y):northTableDiameter/2*scale,band=top?(ux?top.Y-y:top.X-x):.30*scale;
    let best:Gap|null=null;
    for(const o of obstacles){
      const b=o.r;
      if(ux&&(b.Y<y-band||b.y>y+band))continue;
      if(uy&&(b.X<x-band||b.x>x+band))continue;
      const face=ux>0?b.x-x-r:ux<0?x-r-b.X:uy>0?b.y-y-r:y-r-b.Y;
      if(face<-.001||face>reach||best&&face>=best.distance)continue;
      best={dir,distance:Math.max(0,face),name:o.name,from:[x+ux*r,y+uy*r],to:[x+ux*(r+Math.max(0,face)),y+uy*(r+Math.max(0,face))]};
    }
    return best?[best]:[];
  });
}
export const nearestGap=(gaps:Gap[])=>gaps.reduce<Gap|null>((a,g)=>!a||g.distance<a.distance?g:a,null);
export const roomRect=(l:Level)=>l.floor.reduce((a,f)=>rect(Math.min(a.x,f.x),Math.min(a.y,f.y),Math.max(a.X,f.X),Math.max(a.Y,f.Y)));

const touches=(r:Rect,[x,y]:Pt,rad:number)=>Math.hypot(x-Math.max(r.x,Math.min(x,r.X)),y-Math.max(r.y,Math.min(y,r.Y)))<rad;
export const underTable=(d:NorthDiningDesign,p:Pt,rad=.17)=>diningRects(d).some(r=>touches(r,p,rad));
// Nearest open floor, preferring to back away from the look target to keep the framing.
export function stepAside(pos:Pt,look:Pt,ok:(p:Pt)=>boolean):Pt|null{
  const dx=pos[0]-look[0],dy=pos[1]-look[1],n=Math.hypot(dx,dy)||1;
  for(let r=.05;r<=2.0001;r+=.05){
    let best:Pt|null=null,score=-Infinity;
    for(let a=0;a<360;a+=10){
      const u=Math.cos(a*Math.PI/180),v=Math.sin(a*Math.PI/180),p:Pt=[pos[0]+r*u,pos[1]+r*v];
      const s=(u*dx+v*dy)/n;
      if(s>score&&ok(p)){score=s;best=p;}
    }
    if(best)return best;
  }
  return null;
}
// Liang-Barsky: does the segment cross the rectangle?
function crosses(r:Rect,[x,y]:Pt,[X,Y]:Pt){
  let lo=0,hi=1;const dx=X-x,dy=Y-y;
  for(const [p,q] of [[-dx,x-r.x],[dx,r.X-x],[-dy,y-r.y],[dy,r.Y-y]]){
    if(Math.abs(p)<1e-12){if(q<0)return false;continue;}
    const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);
    if(lo>hi)return false;
  }
  return true;
}
const opaque=new Set(['wall','glass','kitchen','fridge','wardrobe','entry closet','shower','stair']);
// An indoor eye-level view that sees the whole table and its chairs, nearest the current camera.
export function tableView(l:Level,d:NorthDiningDesign,obstacles:Obstacle[],ok:(p:Pt)=>boolean,near?:Pt,eye=EYE){
  const [x,y]=d.northTable,blockers=obstacles.filter(o=>opaque.has(o.name));
  let best:{pos:Pt;look:Pt;pitch:number}|null=null,score=-Infinity;
  for(const r of [2.9,2.6,3.2,2.3,3.5])for(let a=0;a<360;a+=10){
    const rad=a*Math.PI/180,p:Pt=[x+r*Math.cos(rad),y+r*Math.sin(rad)];
    const edge:Pt=[x+.65*Math.cos(rad),y+.65*Math.sin(rad)];
    if(!l.floor.some(f=>inside(f,...p))||!ok(p)||blockers.some(o=>crosses(o.r,p,edge)))continue;
    const s=-Math.abs(r-2.9)*2-(near?Math.hypot(p[0]-near[0],p[1]-near[1])*.15:0);
    if(s>score){score=s;best={pos:p,look:[x,y],pitch:-Math.atan2(eye-.52,r)};}
  }
  return best;
}
