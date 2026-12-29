import { frontTreeAt,groundClearCm,inside,placedPoint,placedRect,rect,wallRect,site } from './plan';
import type { Item,Level,Rect } from './plan';
import { withEntry } from './entry';
import { westOpen,westRimFor } from './switchback';
import { defaultFrontDoor } from './frontDoor';
import type { EntryDesign } from './homeDesign';
import { islandSeats,isGardenIsland,knownOpeningKeys,openingProblem,visibleWalls,withFitOut,type GardenDesign,type GroundOptions } from './gardenDesign';
import { bridgeGuard,byId,layouts } from './levels';
import type { OfficeLayout } from './options';
import { floorHoles,landingGuards,shift,stairs,tiles } from './navigation';
import { binBay,southBeds,southWalls } from './south';
import { northHouse,tableRects } from './northDining';
import { decodeFurniture,groundWing,keepKnown,movable,moves,northSet,partsOf,pieceBox,piecesFor,type Piece,type Setup,type Variations } from './furniture';
import { currentEdits,isEmpty } from './structure';

type Design=Setup&EntryDesign&GardenDesign&GroundOptions&{office:OfficeLayout};
type Box=ReturnType<typeof pieceBox>;
const straight=(r:Rect):Box=>({x:(r.x+r.X)/2,y:(r.y+r.Y)/2,u:(r.X-r.x)/2,v:(r.Y-r.y)/2,c:1,s:0});

// Signed separation along both boxes' axes, so an angled back can fit in a corner.
function separation(a:Box,b:Box){
  const x=b.x-a.x,y=b.y-a.y,c=Math.abs(a.c*b.c+a.s*b.s),s=Math.abs(a.c*b.s-a.s*b.c);
  return Math.max(Math.abs(x*a.c+y*a.s)-a.u-b.u*c-b.v*s,Math.abs(y*a.c-x*a.s)-a.v-b.u*s-b.v*c,
    Math.abs(x*b.c+y*b.s)-b.u-a.u*c-a.v*s,Math.abs(y*b.c-x*b.s)-b.v-a.u*s-a.v*c);
}
function boxes(i:Item,key:string,d:Design){
  if(i.deleted)return [];
  if(i.k==='outdoorKitchen'){
    // The prep aisle moves with the counter, not with the original paving.
    const aisle=1.20/(i.editScale??1),[x,y]=placedPoint(i,0,-aisle/2);
    return [pieceBox({...i,x,y,d:i.d+aisle})];
  }
  const parts=partsOf(i,key,d);
  if(key===northSet&&d.northSeats!==8)return [...tableRects([i.x,i.y],{...d,northScale:i.editScale}).map(straight),...parts.slice(1).map(pieceBox)];
  return parts.map(pieceBox);
}

// Compute once per grab. The negative of the supporting floor also catches
// overhangs across a re-entrant corner, even when all four corners are supported.
export function placementTest(l:Level,d:Design,piece:Piece,pieces=piecesFor(l,d)){
  const obstacles:{shape:Box;name:string}[]=[];
  const add=(name:string,r:Rect)=>obstacles.push({name,shape:straight(r)});
  const outside=!l.floor.some(r=>inside(r,piece.source.x,piece.source.y));
  const patio=outside&&l.id==='G',rug=piece.item.k==='rug';
  const support=piece.key===northSet?[northHouse]:patio?
    l.main?[rect(0,site.front,9.09,0),rect(6.19,0,9.09,3)]:[rect(0,site.front,9.44,0)]:outside?l.deck:l.floor;
  const surface=patio?'garden':outside?'terrace':'floor';
  for(const {r} of tiles([{r:rect(-40,-40,40,60),finish:'concrete'},...support.map(r=>({r,finish:null}))]))add(`edge of the ${surface}`,r);
  for(const w of visibleWalls(l,d.glazing,{...defaultFrontDoor,...d}))add(w.guard?'glass rail':'wall or doorway',wallRect(w,w.lo,w.hi));
  for(const r of floorHoles(l))add('floor opening',r);
  for(const r of landingGuards[l.id])add('stair rail',shift(r,-l.offset[0],-l.offset[1]));
  if(westOpen(l,d))add('west stair rail',westRimFor(l));
  for(const s of stairs)if(s.lower===l.id)for(const t of s.steps)add('stairs',shift(t.r,-l.offset[0],-l.offset[1]));
  if(l.openBelow)add('bridge guard',bridgeGuard);
  if(patio){
    add('pool',site.southPool);
    if(l.main)add('refuse enclosure',binBay);
    for(const r of southBeds)add('planting',r);
    for(const r of southWalls)add('garden wall',r);
    const [x,y]=frontTreeAt;add('tree',rect(x-.53,y-.53,x+.53,y+.53));
  }
  for(const {item:i} of withEntry(l,d,withFitOut(l,d,l.items.filter(i=>!movable(i))))){
    if('mountCm' in i||i.k==='art'||i.k==='wallTv')continue;
    obstacles.push({shape:pieceBox(i),name:i.k==='island'?'island':i.k==='sofa'?'cinema sofa':'fixed furniture'});
    if(i.k==='island')for(const seat of islandSeats(i,isGardenIsland(i)?d.stools:undefined))add('stool',placedRect(i,seat.bounds));
  }
  for(const p of pieces){
    if(p.key===piece.key||p.item.deleted||rug!==(p.item.k==='rug'))continue;
    for(const shape of boxes(p.item,p.key,d))obstacles.push({shape,name:p.label});
  }
  const home=boxes(piece.home,piece.key,d);
  return (i:Item)=>{
    if(i.deleted)return '';
    if(l.id==='G'&&!outside&&groundWing(i)!==groundWing(piece.source))return 'other house';
    // A few drawn beds and wardrobes already overlap their wall. Let a user
    // shrink them in place, but never introduce a new or deeper overlap.
    const shrink=i.x===piece.home.x&&i.y===piece.home.y&&i.a===piece.home.a&&(i.editScale??1)<1;
    for(const [j,part] of boxes(i,piece.key,d).entries()){
      if(!Number.isFinite(part.x+part.y+part.c+part.s)||Math.abs(part.x)>25||Math.abs(part.y)>32)return 'floor boundary';
      for(const o of obstacles){
        const gap=separation(part,o.shape);
        if(gap<-.00001&&!(shrink&&home[j]&&gap>=separation(home[j],o.shape)-.00001))return o.name;
      }
    }
    return '';
  };
}

export function layoutProblem(d:Design){
  const edits=moves(d),keys=Object.keys(edits);
  for(const l of Object.values(layouts[d.office])){
    const error=openingProblem(l,d);
    if(error)return error;
    if(!keys.some(key=>key.startsWith(l.id+'-')))continue;
    const pieces=piecesFor(l,d);
    for(const piece of pieces)if(edits[piece.key]&&!piece.item.deleted){
      const obstacle=placementTest(l,d,piece,pieces)(piece.item);
      if(obstacle)return `${piece.label} overlaps ${obstacle}.`;
    }
  }
  return '';
}
export function variationProblem(d:Design,book:Variations){
  for(const active of ['A','B'] as const){
    const error=layoutProblem({...d,furniture:{...book,active}});
    if(error)return `Layout ${active}: ${error}`;
  }
  return '';
}
// Only migrate decoded layouts: live edits must still pass the current wall limits.
export function restoreFurniture(raw:string,plan:string,known?:Set<string>,windows?:Set<string>){
  const book=decodeFurniture(raw,plan,known,windows);
  if(!book?.openings)return book;
  for(const slot of Object.values(book.openings))for(const [key,edit] of Object.entries(slot)){
    if(!key.startsWith('G:')||edit.height===undefined||edit.height<20)continue;
    const id=key.slice(2),wall=byId.G.walls.find(w=>w.gaps.some(g=>g.id===id));
    if(wall?.height!==undefined)continue;
    const sill=edit.sill??Math.round((wall?.gaps.find(g=>g.id===id)?.sill??0)*100);
    const head=sill+edit.height;
    if(head<=groundClearCm||head>316)continue;
    if(sill>groundClearCm-20)edit.sill=groundClearCm-20;
    edit.height=groundClearCm-(edit.sill??sill);
  }
  return book;
}
export function readFurniture(raw:string,plan:string,d:Design){
  const known=new Set(Object.values(byId).flatMap(l=>piecesFor(l,d).map(p=>p.key)));
  const windows=knownOpeningKeys(Object.values(byId));
  if(isEmpty(currentEdits())){
    const book=restoreFurniture(raw,plan,known,windows);
    return book&&!variationProblem(d,book)?book:null;
  }
  // The plan editor places walls and objects freely. Its designs keep their
  // layouts, ignoring entries for elements that no longer exist.
  const book=restoreFurniture(raw,plan);
  return book&&keepKnown(book,known,windows);
}
