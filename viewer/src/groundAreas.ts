import { rect,wallRect } from './plan';
import type { Level,Rect } from './plan';
import { stairs,tiles } from './navigation';
import { acrossRect,coreWell,westWallFor } from './switchback';
import { bay,party } from './sketchStudy';

export const eastBay={front:3,east:9.44,door:6.92,lower:7.045};
const area=(r:Rect)=>(r.X-r.x)*(r.Y-r.y);
const intersection=(a:Rect,b:Rect)=>Math.max(0,Math.min(a.X,b.X)-Math.max(a.x,b.x))*
  Math.max(0,Math.min(a.Y,b.Y)-Math.max(a.y,b.y));

export const exchange={
  given:rect(party.turn,party.lower,eastBay.east,eastBay.lower),
  recovered:[rect(eastBay.east,eastBay.front,bay.east,party.lower),rect(6.25,bay.front,bay.east,eastBay.front)],
  roomExtension:rect(eastBay.east,party.lower,bay.east,eastBay.door),
  recessed:rect(bay.east,eastBay.door,11.97,bay.door),
};
export const balances={
  given:area(exchange.given),recovered:exchange.recovered.reduce((sum,r)=>sum+area(r),0),
  roomExtension:area(exchange.roomExtension),recessed:area(exchange.recessed),
};

// Use the same union and subtraction as the slabs. Split each resulting rectangle
// at the common centre lines, including partial tiles along the stepped return.
export function groundAreas(l:Level,openWest=false){
  if(l.id!=='G')throw new Error('The entry study compares ground floors only');
  const east=l.sketch?bay.east:eastBay.east,lower=l.sketch?party.lower:eastBay.lower;
  const southWing=[rect(0,0,party.turn,party.main),rect(party.turn,0,east,lower)];
  const split=(cuts:Rect[])=>{
    const pieces=tiles([...l.floor.map(r=>({r,finish:'oakFloor' as const})),...cuts.map(r=>({r,finish:null}))]);
    let total=0,south=0;
    for(const {r} of pieces){
      total+=area(r);
      for(const mask of southWing)south+=intersection(r,mask);
    }
    return {north:total-south,south,total};
  };
  const walls=l.walls.filter(w=>!openWest||w!==westWallFor(l)).map(w=>wallRect(w,w.lo,w.hi));
  // The first southern treads extend past the cut in the slab. Subtract both
  // flights and both cutouts once; the north shaft also includes its open slot.
  const southBays=stairs.filter(s=>!s.exterior&&!s.guards&&(s.upper==='G'||s.lower==='G'))
    .flatMap(s=>[...s.holes,...s.steps.map(t=>t.r)]);
  return {gross:split([]),clear:split([...walls,...southBays,l.sketch?acrossRect(coreWell):coreWell])};
}
