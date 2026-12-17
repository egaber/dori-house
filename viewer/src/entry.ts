import { Batch } from './batch';
import { drawer,hinged,wardrobeCase } from './cabinets';
import type { M } from './batch';
import { cushion } from './atelier';
import type { Palette } from './materials';
import { placedPoint,rect,wardrobeHeight,interiorHeight } from './plan';
import type { Item,Level,Rect } from './plan';
import { defaultEntry,entryBay,mainEntry,extraEntry } from './homeDesign';
import type { EntryDesign } from './homeDesign';

type BenchPalette=Pick<Palette,'lacquer'|'inset'|'brushedOak'|'black'|'whiteLinen'|'throwFlax'|'glow'|'leaf'|'leafLight'|'chalk'|'bark'>;
type FrontPalette=Pick<BenchPalette,'lacquer'|'inset'|'black'>;
interface Part {r:Rect;low:number;high:number;finish:'lacquer'|'brushedOak'|'inset';storage?:boolean}
export function benchLayout(w:number,d:number,ceil:number,reverse=false,design:EntryDesign=defaultEntry){
  const {entryStorage:storage,entryBench}=design;
  const h=wardrobeHeight(ceil),side=.022,seatTop=.45,soffit=Math.min(2.16,h-.47);
  const opening=Math.min(1.24,Math.max(.63,w*.445));
  const inset=entryBench==='after'?entryBay:0;
  // Swap the first tall bay with the niche. Without a tall bay, leave that floor clear.
  const gap=storage==='bench'?inset:0;
  const width=storage==='all'?w:opening+2*side+(storage==='bench-plus'?entryBay:0);
  const left=reverse?w/2-gap-width:-w/2+gap,right=left+width;
  const a=reverse?w/2-inset-opening-side:-w/2+inset+side,z=a+opening,end=reverse?z:a;
  const seat=rect(a,-d/2+.002,z,d/2-.022);
  const doors=storage==='bench'?0:storage==='bench-plus'?1:w>2?4:2;
  const leading=inset&&doors?1:0,before=reverse?doors-leading:leading;
  const towers:{r:Rect;doors:number}[]=[];
  if(before)towers.push({r:rect(left,-d/2+.025,a-side,d/2),doors:before});
  if(doors>before)towers.push({r:rect(z+side,-d/2+.025,right,d/2),doors:doors-before});
  const parts:Part[]=[
    {r:rect(left+.012,-d/2+.044,right-.012,d/2-.01),low:0,high:.066,finish:'inset'},
    {r:rect(a,-d/2+.024,z,d/2),low:.066,high:seatTop-.034,finish:'lacquer',storage:true},
    {r:seat,low:seatTop-.034,high:seatTop,finish:'brushedOak'},
    {r:rect(a,d/2-.027,z,d/2),low:seatTop,high:soffit,finish:'brushedOak'},
    {r:rect(a,-d/2+.024,z,d/2),low:soffit,high:h,finish:'lacquer',storage:true},
    {r:rect(a-side,-d/2,a,d/2),low:.065,high:h,finish:'lacquer'},
    {r:rect(z,-d/2,z+side,d/2),low:.065,high:h,finish:'lacquer'},
  ];
  for(const {r} of towers)parts.push({r,low:.066,high:h,finish:'lacquer',storage:true});
  return {h,seatTop,soffit,opening,seat,towers,parts,end,reverse,doors,left,right};
}

export function cubbyLayout(d:number,ceil:number){
  const h=wardrobeHeight(ceil),front=-d/2,t=.024;
  // Keep display pieces near the front even in a deep wardrobe.
  const back=front+Math.min(d,.36)-.018;
  const tops=[.066+t,.45,.925,1.49,2.16,2.61,h];
  return {h,front,back,t,tops,light:tops[4]-t-.009};
}
interface EntryPiece {
  unit:Item;item:Item;
  bench?:ReturnType<typeof benchLayout>;
  cubbies?:ReturnType<typeof cubbyLayout>;
}
function oakEnd(base:Item,ceil:number):EntryPiece{
  const item:Item={...base,k:'shelf'};
  return {item,unit:item,cubbies:cubbyLayout(item.d,ceil)};
}
// Build the niche in the original bay's coordinates. Only the occupied span is
// used for dimensions and floor area, so moving it never resizes the seat.
export function withEntry(l:Level,design:EntryDesign=defaultEntry,items=l.items){
  const full=design.entryStorage==='all',oak=design.entryEnd==='oak';
  return items.flatMap<EntryPiece>(base=>{
    const main=mainEntry(l,base),extra=extraEntry(l,base);
    if(extra&&!full)return [];
    const d=design.entryDepth/100;
    const [u,v]=placedPoint(base,0,(base.d-d)/2);
    const unit=main||extra?{...base,d,x:u,y:v}:base;
    if(extra&&oak)return [oakEnd(unit,l.clear)];
    const bench=unit.k==='entryCloset'?benchLayout(unit.w,unit.d,l.clear,unit.style===1,main?design:defaultEntry):undefined;
    if(main&&bench&&!full){
      const [x,y]=placedPoint(unit,(bench.left+bench.right)/2,0);
      const pieces:EntryPiece[]=[{unit,bench,item:{...unit,x,y,w:bench.right-bench.left}}];
      if(oak){
        const w=.48,[cx,cy]=placedPoint(unit,bench.reverse?bench.left-w/2:bench.right+w/2,0);
        pieces.push(oakEnd({...unit,x:cx,y:cy,w},l.clear));
      }
      return pieces;
    }
    return [{unit,bench,item:unit}];
  });
}

function pull(b:Batch,x:number,y:number,z:number,length:number,vertical:boolean,m:M){
  const dx=vertical?0:length/2,dz=vertical?length/2:0;
  for(const s of [-1,1])b.rod(x+s*dx,y,z+s*dz,x+s*dx,y-.016,z+s*dz,.005,m);
  b.rod(x-dx,y-.016,z-dz,x+dx,y-.016,z+dz,.006,m,.006,10);
}
function panel(b:Batch,x:number,y:number,base:number,w:number,h:number,p:FrontPalette,omitRail=0){
  const rail=Math.min(.047,w*.12,h*.16);
  b.box(x,y+.010,base,w,.017,h,p.inset,.003);
  for(const s of [-1,1]){
    b.box(x+s*(w/2-rail/2),y-.003,base,rail,.019,h,p.lacquer,.002);
    if(s!==omitRail)b.box(x,y-.003,base+(s===1?h-rail:0),w-2*rail,.019,rail,p.lacquer,.002);
  }
}
// Real storage, concealed leaves and their fixed headers share the same rails.
export function wardrobeFace(b:Batch,x:number,face:number,w:number,h:number,hand:number,p:FrontPalette,part:'full'|'leaf'|'header'='full'){
  if(part!=='header'){
    panel(b,x,face+.013,.073,w-.005,.92-.073,p);
    pull(b,x+hand*(w/2-.052),face-.001,1.135,.228,true,p.black);
  }
  // A fine joint, not a second pair of rails, hides the fixed panel over the passage.
  const bottom=part==='header'?interiorHeight+.002:.925,top=part==='leaf'?h-.002:h-.021;
  panel(b,x,face+.013,bottom,w-.005,top-bottom,p,part==='header'?-1:part==='leaf'?1:0);
}
export function wardrobePanels(w:number){
  const count=Math.max(1,Math.round(w/.53)),span=w/count;
  return Array.from({length:count},(_,j)=>{
    const center=(j+.5)*span-w/2,hand=j%2||j===count-1?-1:1;
    return {center,span,hand,hinge:center-hand*span/2};
  });
}
export function paneledCloset(b:Batch,w:number,d:number,ceil:number,p:FrontPalette){
  const h=wardrobeHeight(ceil);
  wardrobeCase(b,w,d,h,p.lacquer,p.inset);
  b.box(0,.024,0,w-.016,d-.048,.066,p.inset);
  for(const {center,span,hand} of wardrobePanels(w)){
    hinged(b,center,-d/2,span,hand,(leaf,x)=>wardrobeFace(leaf,x,0,span,h,hand,p));
  }
}
export function welcomeBench(b:Batch,w:number,d:number,ceil:number,p:BenchPalette,reverse=false,v=benchLayout(w,d,ceil,reverse)){
  const cx=(v.seat.x+v.seat.X)/2,height=v.soffit-v.seatTop;
  for(const s of v.parts)if(!s.storage)b.block(s.r,s.low,s.high-s.low,p[s.finish]);
  for(const {r,doors} of v.towers){
    b.at((r.x+r.X)/2,0,0,0,()=>wardrobeCase(b,r.X-r.x,d,v.h,p.lacquer,p.inset));
    const dw=(r.X-r.x-.018)/doors;
    for(let j=0;j<doors;j++){
      const x=r.x+.009+(j+.5)*dw,hand=j%2?-1:1;
      hinged(b,x,-d/2,dw,hand,(leaf,u)=>wardrobeFace(leaf,u,0,dw,v.h,hand,p));
    }
  }
  b.box(cx,d/2-.009,.066,v.opening,.018,v.seatTop-.10,p.inset);
  b.box(cx,d/2-.009,v.soffit,v.opening,.018,v.h-v.soffit,p.inset);
  for(const z of [.066,v.soffit,v.h-.018])b.box(cx,.009,z,v.opening,d-.054,.018,p.lacquer);
  const drawers=v.opening>.95?2:1,sw=v.opening/drawers;
  for(let j=0;j<drawers;j++){
    const x=v.seat.x+(j+.5)*sw;
    drawer(b,x,-d/2,-1,sw,.075,v.seatTop-.039,d-.065,p.brushedOak,face=>{
      panel(face,0,.013,.075,sw-.005,v.seatTop-.114,p);
      pull(face,0,-.001,v.seatTop-.117,Math.min(.235,sw*.48),false,p.black);
    });
    hinged(b,x,-d/2,sw,j?-1:1,(leaf,u)=>{
      panel(leaf,u,.013,v.soffit+.004,sw-.005,v.h-v.soffit-.025,p);
      pull(leaf,u,-.001,v.soffit+.083,Math.min(.18,sw*.42),false,p.black);
    });
  }
  const boards=Math.round(v.opening/.144);
  for(let j=0;j<boards;j++){
    const dx=v.opening/boards;
    b.box(v.seat.x+(j+.5)*dx,d/2-.035,v.seatTop,dx-.002,.016,height,p.brushedOak,.002);
  }
  for(const side of [-1,1])b.box(cx+side*(v.opening/2-.006),0,v.seatTop,.012,d-.014,height,p.brushedOak,.002);
  b.box(cx,0,v.soffit-.020,v.opening,d-.012,.020,p.brushedOak);
  b.box(cx,-d/2+.008,v.soffit-.044,v.opening,.016,.044,p.brushedOak,.002);
  b.box(cx,-d*.28,v.soffit-.024,v.opening-.074,.016,.004,p.glow);
  if(w>2){
    const X=reverse?v.seat.x+.112:v.seat.X-.112,Y=Math.min(d*.22,d/2-.15),Z=v.seatTop;
    b.cyl(X,Y,Z,.067,.053,.114,p.chalk,28);
    for(let j=0;j<8;j++){
      const a=j*2.39,x=X+.034*Math.cos(a),y=Y+.034*Math.sin(a),h=.195+.031*Math.cos(j);
      b.rod(X,Y,Z+.103,x,y,Z+h,.0024,p.bark,.0016,5);
      b.leaf(x,y,Z+h,a,.070,.034,.024,j%2?p.leaf:p.leafLight);
      b.leaf(x,y,Z+h*.90,a+2.3,.054,.027,.039,p.leaf);
    }
  }
  const sign=reverse?-1:1,px=v.end+sign*(v.opening>.95?.245:.155);
  const shallow=d<.45,back=Math.min(d*.22,d/2-(shallow?.15:.18));
  b.at(px,back,v.seatTop+.009,-sign*8,()=>cushion(b,0,0,0,v.opening>.95?.39:.248,shallow?.12:.15,v.opening>.95?.37:.265,p.whiteLinen,shallow?.024:.045,true));
  if(v.opening>.95&&!shallow)b.at(px+sign*.115,Math.min(d*.045,back-.105),v.seatTop+.012,sign*10,()=>cushion(b,0,0,0,.305,.132,.225,p.throwFlax,.022,true));
}
