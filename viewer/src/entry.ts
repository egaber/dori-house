import { Batch } from './batch';
import type { M } from './batch';
import { cushion } from './atelier';
import type { Palette } from './materials';
import { rect,wardrobeHeight,interiorHeight } from './plan';
import type { Rect } from './plan';
import type { HomeDesign } from './homeDesign';

type BenchPalette=Pick<Palette,'lacquer'|'inset'|'brushedOak'|'black'|'whiteLinen'|'throwFlax'|'glow'|'leaf'|'leafLight'|'chalk'|'bark'>;
type FrontPalette=Pick<BenchPalette,'lacquer'|'inset'|'black'>;
interface Part {r:Rect;low:number;high:number;finish:'lacquer'|'brushedOak'|'inset'}
export function benchLayout(w:number,d:number,ceil:number,reverse=false,storage:HomeDesign['entryStorage']='all'){
  const h=wardrobeHeight(ceil),side=.022,seatTop=.45,soffit=Math.min(2.16,h-.47);
  const opening=Math.min(1.24,Math.max(.63,w*.445));
  const keep=storage==='bench'?0:.60;
  const left=storage==='all'||!reverse?-w/2:w/2-opening-2*side-keep;
  const right=storage==='all'||reverse?w/2:-w/2+opening+2*side+keep;
  const a=reverse?right-opening-side:left+side,z=a+opening,end=reverse?z:a,split=reverse?a-side:z+side;
  const tower=reverse?rect(left,-d/2,split,d/2):rect(split,-d/2,right,d/2);
  const seat=rect(a,-d/2+.002,z,d/2-.022);
  const parts:Part[]=[
    {r:rect(left+.012,-d/2+.044,right-.012,d/2-.01),low:0,high:.066,finish:'inset'},
    {r:rect(tower.x,-d/2+.025,tower.X,d/2),low:.066,high:h,finish:'lacquer'},
    {r:rect(a,-d/2+.024,z,d/2),low:.066,high:seatTop-.034,finish:'lacquer'},
    {r:seat,low:seatTop-.034,high:seatTop,finish:'brushedOak'},
    {r:rect(a,d/2-.027,z,d/2),low:seatTop,high:soffit,finish:'brushedOak'},
    {r:rect(a,-d/2+.024,z,d/2),low:soffit,high:h,finish:'lacquer'},
    {r:rect(a-side,-d/2,a,d/2),low:.065,high:h,finish:'lacquer'},
    {r:rect(z,-d/2,z+side,d/2),low:.065,high:h,finish:'lacquer'},
  ];
  return {h,seatTop,soffit,opening,seat,tower,parts,end,reverse};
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
  b.box(0,.014,.066,w,d-.028,h-.066,p.lacquer);
  b.box(0,.024,0,w-.016,d-.048,.066,p.inset);
  for(const {center,span,hand} of wardrobePanels(w))wardrobeFace(b,center,-d/2,span,h,hand,p);
}
export function welcomeBench(b:Batch,w:number,d:number,ceil:number,p:BenchPalette,reverse=false,storage:HomeDesign['entryStorage']='all'){
  const v=benchLayout(w,d,ceil,reverse,storage),front=-d/2+.013;
  for(const s of v.parts)b.block(s.r,s.low,s.high-s.low,p[s.finish]);
  const doors=storage==='bench'?0:storage==='bench-plus'?1:w>2?4:2,dw=doors?(v.tower.X-v.tower.x-.018)/doors:0;
  for(let j=0;j<doors;j++){
    const x=v.tower.x+.009+(j+.5)*dw;
    wardrobeFace(b,x,-d/2,dw,v.h,j%2?-1:1,p);
  }
  const drawers=v.opening>.95?2:1,sw=v.opening/drawers;
  for(let j=0;j<drawers;j++){
    const x=v.seat.x+(j+.5)*sw;
    panel(b,x,front,.075,sw-.005,v.seatTop-.114,p);
    pull(b,x,front-.014,v.seatTop-.117,Math.min(.235,sw*.48),false,p.black);
    panel(b,x,front,v.soffit+.004,sw-.005,v.h-v.soffit-.025,p);
    pull(b,x,front-.014,v.soffit+.083,Math.min(.18,sw*.42),false,p.black);
  }
  const cx=(v.seat.x+v.seat.X)/2,height=v.soffit-v.seatTop,boards=Math.round(v.opening/.144);
  for(let j=0;j<boards;j++){
    const dx=v.opening/boards;
    b.box(v.seat.x+(j+.5)*dx,d/2-.035,v.seatTop,dx-.002,.016,height,p.brushedOak,.002);
  }
  for(const side of [-1,1])b.box(cx+side*(v.opening/2-.006),0,v.seatTop,.012,d-.014,height,p.brushedOak,.002);
  b.box(cx,0,v.soffit-.020,v.opening,d-.012,.020,p.brushedOak);
  b.box(cx,-d/2+.008,v.soffit-.044,v.opening,.016,.044,p.brushedOak,.002);
  b.box(cx,-d*.28,v.soffit-.024,v.opening-.074,.016,.004,p.glow);
  if(w>2){
    const X=reverse?v.seat.x+.112:v.seat.X-.112,Y=d*.22,Z=v.seatTop;
    b.cyl(X,Y,Z,.067,.053,.114,p.chalk,28);
    for(let j=0;j<8;j++){
      const a=j*2.39,x=X+.034*Math.cos(a),y=Y+.034*Math.sin(a),h=.195+.031*Math.cos(j);
      b.rod(X,Y,Z+.103,x,y,Z+h,.0024,p.bark,.0016,5);
      b.leaf(x,y,Z+h,a,.070,.034,.024,j%2?p.leaf:p.leafLight);
      b.leaf(x,y,Z+h*.90,a+2.3,.054,.027,.039,p.leaf);
    }
  }
  const sign=reverse?-1:1,px=v.end+sign*(v.opening>.95?.245:.155);
  b.at(px,d*.22,v.seatTop+.009,-sign*8,()=>cushion(b,0,0,0,v.opening>.95?.39:.248,.15,v.opening>.95?.37:.265,p.whiteLinen,.045,true));
  if(v.opening>.95)b.at(px+sign*.115,d*.045,v.seatTop+.012,sign*10,()=>cushion(b,0,0,0,.305,.132,.225,p.throwFlax,.022,true));
}
