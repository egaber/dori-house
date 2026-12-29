import { cinemaSeat } from './cinemaDesign';
import { selected,type Styles } from './designLibrary';
import { isDeleted,moves,northDiningAt,seatParts,southTable,withFurniture,type Setup } from './furniture';
import { isGardenIsland,islandSeats,withFitOut,type GroundOptions } from './gardenDesign';
import { byId } from './levels';
import { move,standing,type BenchSpot,type Pose,type WalkLimits } from './navigation';
import { northTableDiameter,northTableHeight,northTableSize } from './northDining';
import { item,placedPoint,type Id,type Item,type Level,type Pt } from './plan';
import type { Perch } from './person';
import type { ArmchairStyle } from './seating';
import { diningChairs,southTableSize,tableDiameter } from './south';
import { yardPlan,type YardId } from './yardPlans';

/**
 * Every place in the house and garden where a person can sit or lie, wherever the furniture has
 * been moved. Each seat is described the way its maker drew it: from the front edge to the back
 * rest. How far back somebody sits, and whether his feet reach the floor, depends on his height.
 */
export type SeatKind='entry'|'garden'|'cinema'|'sofa'|'armchair'|'chair'|'desk'|'stool'|'outdoor'|'bench'|'bed'|'sunbed'|'toilet';
interface Form {
  /** Front edge and back rest, measured along the seat from its centre; the front is negative. */
  edge:number;back?:number;
  top:number;lean?:number;
}
export interface Seat {
  id:Id;kind:SeatKind;
  /** The piece it belongs to, and the place on it. */
  unit:Item;at:Pt;turn:number;form:Form;
  table?:{height:number;edge:number};
  rail?:{height:number;ahead:number};
  bunk?:{top:number;head:number;pillow:number;raise:number;aside:number};
  bench?:BenchSpot;
}
export type SeatDesign=Setup&GroundOptions&{styles:Styles;chairs:ArmchairStyle;yard:YardId;stools:readonly number[]};

const sofaForms={
  plain:(d:number):Form=>({edge:-.474*d,back:.132*d,top:.462,lean:.10}),
  bench:(d:number):Form=>({edge:-.5*d,back:.137*d,top:.452,lean:.08}),
  modular:(d:number):Form=>({edge:-.49*d,back:.154*d,top:.425,lean:.12}),
};
const armchairForms:Record<ArmchairStyle,(d:number)=>Form>={
  upholstered:d=>({edge:-.48*d,back:.257*d-.10,top:.418,lean:.16}),
  sling:d=>({edge:-.41*d,back:.30*d,top:.385,lean:.34}),
};
const cane:Form={edge:-.205,back:.118,top:.482,lean:.03};
const oakChair:Form={edge:-.203,back:.20,top:.476,lean:.03};
const softChair:Form={edge:-.196,back:.165,top:.466,lean:.03};
const patioChair:Form={edge:-.22,back:.17,top:.475,lean:.05};
const stool:Form={edge:-.212,back:.165,top:.652};
const gardenForm=(d:number):Form=>({edge:-d/2+.007,back:d/2-.26,top:.43,lean:.10});
const stoolRail={height:.282,ahead:.155};
const worktop=.92;

/** The middle of every cushion of a sofa. */
const bays=(w:number,arms:number,n:number)=>Array.from({length:n},(_,j)=>(j-(n-1)/2)*(w-arms)/n);

function seatsOf(l:Level,i:Item,d:SeatDesign,outside:boolean):Seat[]{
  if(i.deleted)return [];
  const {w,d:deep}=i,style=selected(d.styles,'seating',l.id);
  const seat=(kind:SeatKind,x:number,y:number,turn:number,form:Form,more:Partial<Seat>={}):Seat=>({id:l.id,kind,unit:i,at:[x,y],turn,form,...more});
  switch(i.k){
    case 'sofa':{
      const n=i.style===3?3:2,form=sofaForms[style?.sofa??'plain'](deep);
      return bays(w,style?.sofa==='modular'?0:.31,n).map(x=>seat('sofa',x,0,0,form));
    }
    case 'entryArmchair':return [seat('armchair',0,0,0,armchairForms[style?.chair??d.chairs](deep))];
    case 'armchair':return [seat('armchair',0,0,0,armchairForms.upholstered(deep))];
    case 'lounge':return [seat(outside?'outdoor':'armchair',0,0,0,{edge:-.455*deep,back:.27*deep,top:.462,lean:.12})];
    case 'patioSeat':return bays(w,.15,w>1?3:1).map(x=>seat('outdoor',x,0,0,gardenForm(deep)));
    case 'toilet':return [seat('toilet',0,0,0,{edge:-.448*deep,back:.24*deep,top:.478})];
    case 'desk':return [seat('desk',0,-deep*.56,180,cane,{table:{height:.777,edge:-.06*deep}})];
    case 'dining':return seatParts(i).map(c=>seat('chair',c.x,c.y,c.a,cane,{table:{height:.775,edge:-.22}}));
    case 'island':return islandSeats(i,isGardenIsland(i)?d.stools:undefined).map((c,j)=>
      seat('stool',c.x,c.y,c.a,stool,{rail:stoolRail,table:{height:worktop,edge:isGardenIsland(i)?.085-d.stools[j]/100:-.072}}));
    case 'bed':{
      // The covers of the large bed lie lower than the quilt on the others.
      const large=i.style===2,top=large?.592:.622;
      return [-1,1].map(side=>seat('bed',side*w/2,-deep*.06,side*90,{edge:-.02,top},
        {bunk:{top,head:deep/2-(large?.17:.11),pillow:.16,raise:0,aside:w>1.4?w*.24:0}}));
    }
  }
  return [];
}
/** The place a seat takes in the plan of its floor, front towards negative y like all furniture. */
function placed({unit,at,turn}:Seat):Item{
  const [x,y]=placedPoint(unit,...at);
  return {...unit,x,y,a:unit.a+turn} as Item;
}
const bench=(b:BenchSpot):Seat=>({id:b.id,kind:b===cinemaSeat?'cinema':b.outside?'garden':'entry',unit:item('sofa',0,0,1,1),at:[0,0],turn:0,form:{edge:-.2,top:b.eye-.76},bench:b});

export function seatsIn(rooms:Record<Id,Level>,d:SeatDesign,benches:readonly BenchSpot[]):Seat[]{
  const out=benches.map(bench);
  for(const l of Object.values(rooms)){
    const open=(i:Item)=>!l.floor.some(r=>i.x>=r.x&&i.x<=r.X&&i.y>=r.y&&i.y<=r.Y);
    // The garden sofa is also among the benches, but its table can stand in the way of that one place.
    for(const i of withFitOut(l,d,withFurniture(l,d)))out.push(...seatsOf(l,i,d,open(i)));
    if(l.id!=='G')continue;
    const table=southTable(d),round=southTableSize.w===southTableSize.d;
    if(!table.deleted)for(const c of diningChairs)
      out.push({id:'G',kind:'chair',unit:table,at:[c.x,c.y],turn:c.a,form:softChair,table:{height:.76,edge:round?tableDiameter/2-Math.hypot(c.x,c.y):southTableSize.d/2-Math.abs(c.y)}});
    const north=northDiningAt(d),size=northTableSize(north.northSeats);
    if(!north.northDeleted&&!isDeleted(moves(d)['G-northDining'])){
      const unit={...item('dining',...north.northTable,size.w,size.d,north.northTurn),editScale:north.northScale} as Item;
      for(const c of seatParts(unit,'G-northDining',north)){
        const out2=north.northSeats===8?Math.max(Math.abs(c.x)-size.w/2,Math.abs(c.y)-size.d/2):Math.hypot(c.x,c.y)-northTableDiameter/2;
        out.push({id:'G',kind:'chair',unit,at:[c.x,c.y],turn:c.a,form:oakChair,table:{height:northTableHeight,edge:-out2}});
      }
    }
    // Every drawing has the chosen garden behind it.
    for(const f of yardPlan(d.yard).fittings){
      const unit=item('patioSeat',f.x,f.y,f.w,f.d,f.a),add=(kind:SeatKind,form:Form,more:Partial<Seat>={},at:Pt=[0,0],turn=0)=>out.push({id:'G',kind,unit,at,turn,form,...more});
      if(f.k==='stool')add('stool',stool,{rail:stoolRail,table:{height:.93,edge:.02}});
      else if(f.k==='chair')add('chair',patioChair,{table:{height:.76,edge:-.16}});
      else if(f.k==='sofa'||f.k==='armchair'||f.k==='lounge')for(const x of bays(f.w,.15,f.w>1?3:1))add('outdoor',gardenForm(f.d),{},[x,0]);
      else if(f.k==='bench')for(const x of bays(f.w,.2,2))add('bench',{edge:-f.d/2,top:.433},{},[x,0]);
      else if(f.k==='sunbed')for(const side of [-1,1])add('sunbed',{edge:-.02,top:.335},{bunk:{top:.335,head:f.d/2-.05,pillow:-.05,raise:.72,aside:0}},[side*f.w/2,-f.d*.06],side*90);
    }
  }
  return out;
}

/** The recorded body: thigh, pelvis to back, and hip to crown, for a height of 1.82 m. */
const body={height:1.8218,thigh:.398,behind:.17,trunk:.50,above:.925};
export const sittingEye=(top:number,cm:number)=>top+.76*cm/160;
const world=(l:Level,i:Item,x:number,y:number):Pt=>{const [u,v]=placedPoint(i,x,y);return [u+l.offset[0],v+l.offset[1]];};

/** How a person of this height sits there, coming from where he stands now. Nothing if he cannot get to it. */
export function perchFor(seat:Seat,cm:number,from:Pose,limits:WalkLimits,near=1.25):Perch|undefined{
  const l=byId[seat.id],size=cm/100/body.height,floor=l.ffl;
  const reaches=(to:Pt)=>{
    if(!standing(l,to[0],to[1],limits))return false;
    const q=move(from,to[0]-from.x,to[1]-from.y,undefined,limits);
    return Math.abs(q.h-floor)<.02&&Math.hypot(q.x-to[0],q.y-to[1])<.03;
  };
  if(seat.bench){
    const b=seat.bench;
    return {hip:b.seat,yaw:b.yaw,top:floor+b.eye-.76,floor,lean:b.outside||b===cinemaSeat?.12:0,path:[b.stand]};
  }
  const i=placed(seat),scale=i.editScale??1,{edge,back,top,lean=0}=seat.form,yaw=i.a*Math.PI/180+Math.PI;
  // Knees just past the front edge, or against the back rest if the seat is shallower than that.
  const deepest=back===undefined?Infinity:back*scale-body.behind*size,wished=edge*scale+body.thigh*size-.02;
  const hipAt=seat.bunk?Math.min(wished,.16):Math.min(wished,deepest),hip=world(l,i,0,hipAt/scale);
  // On a deep sofa he slides forward and leans further back instead.
  const slack=Number.isFinite(deepest)?Math.max(0,deepest-hipAt):0,rest=Math.min(.42,lean+Math.atan(slack/(body.trunk*size)));
  const spot=(x:number,y:number)=>world(l,i,x/scale,y/scale),front=edge*scale;
  const table=seat.table&&{height:seat.table.height*scale,ahead:hipAt-seat.table.edge*scale};
  const tucked=!!table&&table.ahead<.42*size+.18;
  const doors:Pt[]=tucked?[[-.52,.05],[.52,.05],[-.42,.46],[.42,.46],[0,.62],[-.70,.30],[.70,.30],[0,.80]].map(([x,y])=>spot(x,y)):
    [.24,.34,.18].flatMap(y=>[0,-.22,.22,-.45,.45].map(x=>spot(x,front-y)));
  if(!tucked&&!seat.bunk)doors.push(...[[-.66,-.1],[.66,-.1],[-.66,-.4],[.66,-.4]].map(([x,y])=>spot(x,y)));
  const start=doors.filter(p=>Math.hypot(p[0]-from.x,p[1]-from.y)<near+.35).sort((a,b)=>Math.hypot(a[0]-from.x,a[1]-from.y)-Math.hypot(b[0]-from.x,b[1]-from.y)).find(reaches);
  if(!start)return;
  const perch:Perch={hip,yaw,top:floor+top*scale,floor,lean:rest,path:[start]};
  if(table&&table.ahead<.62*size)perch.table=table;
  if(seat.rail)perch.rail={height:seat.rail.height*scale,ahead:seat.rail.ahead*scale+hipAt};
  if(tucked){
    // Slip in from the side that he comes from.
    const left=spot(-.34,hipAt),right=spot(.34,hipAt),gap=(p:Pt)=>Math.hypot(p[0]-start[0],p[1]-start[1]);
    perch.side=gap(left)<=gap(right)?left:right;
  }
  if(seat.bunk){
    const {unit,bunk}=seat,s=unit.editScale??1,side=Math.sign(seat.at[0]);
    perch.bunk={hip:world(l,unit,side*bunk.aside,(bunk.head*s-body.above*size)/s),yaw:unit.a*Math.PI/180+Math.PI,top:floor+bunk.top*s,pillow:bunk.pillow,raise:bunk.raise};
  }
  return perch;
}

export interface Offer {seat:Seat;perch:Perch}
/** The seat he most likely means: close by, and in the direction he looks. */
export function seatNear(seats:readonly Seat[],from:Pose,yaw:number,cm:number,limits:WalkLimits,reach=1.25):Offer|undefined{
  const l=byId[from.id];
  if(Math.abs(from.h-l.ffl)>.02)return;
  const u=-Math.sin(yaw),v=Math.cos(yaw);
  const ranked=seats.flatMap(seat=>{
    if(seat.id!==from.id||seat.bench)return [];
    const i=placed(seat),x=i.x+l.offset[0]-from.x,y=i.y+l.offset[1]-from.y,far=Math.hypot(x,y);
    if(far>reach+.35)return [];
    const facing=far<.05?1:(x*u+y*v)/far;
    return facing<.15?[]:[{seat,score:far*(1.75-facing)}];
  }).sort((a,b)=>a.score-b.score);
  for(const {seat} of ranked.slice(0,5)){
    const perch=perchFor(seat,cm,from,limits,reach);
    if(perch)return {seat,perch};
  }
}
