import type { Id,Level,Pt,Rect } from './plan';
import type { Point3 } from './batch';
import type { Stair,Step } from './navigation';
import type { Anchor,StairEdit } from './structure';
import { mainRuns } from './stairAccess';

// Stair edits from the plan editor, applied in place. Exported stairs, slab
// wells and rails keep their identity; only their coordinates change.
export interface StairSchedule {counts:number[];lastTurnExtra?:number}
export interface StairArgs {lower:Id;upper:Id;path:Pt[];w:number;railSide:1|-1;exterior:boolean;topCount?:number;schedule?:StairSchedule}
type Build=(args:StairArgs)=>Stair;
type Box=[number,number,number,number];
interface Home {
  key:string;stair:Stair;args?:StairArgs;w:number;path:Pt[];
  steps:Step[];values:{r:Box;triangle?:[Pt,Pt,Pt];v:Pt}[];
  holes:Rect[];holeValues:Box[];
  guards?:NonNullable<Stair['guards']>;cheek?:Stair['cheek'];
  guardRects:{level:Id;rect:Rect;value:Box}[];
  lines:{line:Point3[];value:Point3[]}[];rects:{rect:Rect;value:Box}[];
}
const homes:Home[]=[];
let list:Stair[]=[],guardsByLevel:Record<Id,Rect[]>|undefined,guardHome=new Map<Rect[],Rect[]>();
let builder:Build|undefined;
const box=(r:Rect):Box=>[r.x,r.y,r.X,r.Y];
const put=(r:Rect,[x,y,X,Y]:Box)=>{r.x=x;r.y=y;r.X=X;r.Y=Y;};
const milli=(v:number)=>Math.round(v*1000);
export const stairKeyOf=(s:Pick<Stair,'lower'|'upper'|'path'>)=>`s:${s.lower}${s.upper}:${milli(s.path[0][0])}:${milli(s.path[0][1])}`;
const keys=new WeakMap<Stair,string>(),argsOf=new WeakMap<Stair,StairArgs>();

export function recordStairArgs(s:Stair,args:StairArgs){argsOf.set(s,args);return s;}
const touches=(a:Rect,b:Rect,pad:number)=>a.x<=b.X+pad&&b.x<=a.X+pad&&a.y<=b.Y+pad&&b.y<=a.Y+pad;
const gap=(a:Rect,b:Rect)=>Math.hypot(Math.max(0,a.x-b.X,b.x-a.X),Math.max(0,a.y-b.Y,b.y-a.Y));

// Landing guards protect the opening of the flight that arrives on their level.
// Extra rails and rims belong to a named flight (the switchback's west side).
export function registerStairs(stairs:Stair[],guards:Record<Id,Rect[]>,build:Build,extras:{stair:Stair;lines?:Point3[][];rects?:Rect[]}[]=[]){
  list=stairs;guardsByLevel=guards;builder=build;
  for(const array of Object.values(guards))guardHome.set(array,[...array]);
  // Stacked switchback flights share one well; each flight needs its own to move.
  const claimed=new Set<Rect>();
  for(const s of stairs)s.holes=s.holes.map(r=>{
    if(!claimed.has(r)){claimed.add(r);return r;}
    return {...r};
  });
  const used=new Set<string>();
  for(const s of stairs){
    let key=stairKeyOf(s);
    for(let n=2;used.has(key);n++)key=`${stairKeyOf(s)}~${n}`;
    used.add(key);keys.set(s,key);
    const extra=extras.filter(e=>e.stair===s);
    homes.push({key,stair:s,args:argsOf.get(s),w:s.w,path:s.path.map(p=>[...p] as Pt),
      steps:[...s.steps],values:s.steps.map(t=>({r:box(t.r),triangle:t.triangle?.map(p=>[...p] as Pt) as [Pt,Pt,Pt]|undefined,v:[...t.v] as Pt})),
      holes:[...s.holes],holeValues:s.holes.map(box),
      guards:s.guards?.map(g=>({...g,line:g.line.map(p=>[...p] as Point3)})),cheek:s.cheek&&{...s.cheek},
      guardRects:[],lines:extra.flatMap(e=>e.lines??[]).map(line=>({line,value:line.map(p=>[...p] as Point3)})),
      rects:extra.flatMap(e=>e.rects??[]).map(rect=>({rect,value:box(rect)}))});
  }
  for(const [level,rects] of Object.entries(guards) as [Id,Rect[]][]){
    for(const rect of rects){
      let best:Home|undefined,distance=.16;
      for(const h of homes){
        if(h.stair.upper!==level||h.stair.exterior)continue;
        for(const hole of h.holes){
          const d=touches(hole,rect,.16)?gap(hole,rect):Infinity;
          if(d<distance){distance=d;best=h;}
        }
      }
      best?.guardRects.push({level,rect,value:box(rect)});
    }
  }
}
export const stairKey=(s:Stair)=>keys.get(s);
export const stairHome=(key:string)=>homes.find(h=>h.key===key);
export const allStairs=()=>homes.map(h=>h.stair);

// Recess the ground-floor lining, not the floor above. Use the live, edited flights.
export function stairRecesses(l:Level,drop=0):Rect[]{
  if(l.id!=='G')return [];
  const [x,y]=l.offset,limit=l.ffl+l.clear-drop-2.10+.00001;
  return list.filter(s=>s.lower===l.id).flatMap(s=>s.steps.flatMap(({h,r})=>{
    if(h<=limit||s.holes.some(a=>a.x<=r.x&&a.X>=r.X&&a.y<=r.y&&a.Y>=r.Y))return [];
    return [{x:r.x-x,y:r.y-y,X:r.X-x,Y:r.Y-y}];
  }));
}

function bounds(steps:Step[]):Rect{
  return {x:Math.min(...steps.map(t=>t.r.x)),y:Math.min(...steps.map(t=>t.r.y)),
    X:Math.max(...steps.map(t=>t.r.X)),Y:Math.max(...steps.map(t=>t.r.Y))};
}
type Map2=(p:Pt)=>Pt;
// Apply a monotone per-axis map once to every coordinate the flight owns.
function transform(h:Home,s:Stair,f:Map2,withSteps:boolean){
  const rects=new Set<Rect>(),points=new Set<number[]>();
  if(withSteps)for(const t of s.steps){rects.add(t.r);for(const p of t.triangle??[])points.add(p);}
  if(withSteps)for(const p of s.path)points.add(p);
  for(const r of s.holes)rects.add(r);
  for(const g of h.guardRects)rects.add(g.rect);
  for(const e of h.rects)rects.add(e.rect);
  for(const r of rects){
    const [x,y]=f([r.x,r.y]),[X,Y]=f([r.X,r.Y]);
    put(r,[Math.min(x,X),Math.min(y,Y),Math.max(x,X),Math.max(y,Y)]);
  }
  for(const p of points){const [x,y]=f([p[0],p[1]]);p[0]=x;p[1]=y;}
  const lines=[...(s.guards??[]).map(g=>g.line),...h.lines.map(e=>e.line)];
  for(const line of lines)for(const p of line){const [x,y]=f([p[0],p[1]]);p[0]=x;p[1]=y;}
  if(s.cheek){
    // An across cheek stands on a y line and runs along x; otherwise the reverse.
    const c=s.cheek,fx=(v:number)=>f([v,0])[0],fy=(v:number)=>f([0,v])[1];
    const along=c.across?fx:fy,at=c.across?fy:fx,a=along(c.lo),b=along(c.hi);
    s.cheek={...c,x:at(c.x),lo:Math.min(a,b),hi:Math.max(a,b)};
  }
}
function restore(h:Home){
  const s=h.stair;
  h.steps.forEach((t,j)=>{
    const v=h.values[j];put(t.r,v.r);t.v=[...v.v] as Pt;
    if(v.triangle)t.triangle=v.triangle.map(p=>[...p] as Pt) as [Pt,Pt,Pt];
  });
  s.steps=[...h.steps];s.path=h.path.map(p=>[...p] as Pt);s.w=h.w;
  h.holes.forEach((r,j)=>put(r,h.holeValues[j]));s.holes=[...h.holes];
  if(h.guards)s.guards=h.guards.map(g=>({...g,line:g.line.map(p=>[...p] as Point3)}));
  s.cheek=h.cheek&&{...h.cheek};
  for(const g of h.guardRects)put(g.rect,g.value);
  for(const e of h.lines)e.line.splice(0,e.line.length,...e.value.map(p=>[...p] as Point3));
  for(const e of h.rects)put(e.rect,e.value);
}

const direction=(a:Pt,b:Pt):Pt=>[Math.sign(b[0]-a[0]),Math.sign(b[1]-a[1])];
const left=(v:Pt):Pt=>[-v[1],v[0]];
// Offset a right-angled centreline to the left by d (right if negative).
export function offsetPath(path:Pt[],d:number):Pt[]{
  return path.map((p,i)=>{
    const din=i>0?direction(path[i-1],p):undefined,dout=i<path.length-1?direction(p,path[i+1]):undefined;
    let n:Pt;
    if(din&&dout&&(din[0]!==dout[0]||din[1]!==dout[1])){const a=left(din),b=left(dout);n=[a[0]+b[0],a[1]+b[1]];}
    else n=left((dout??din)!);
    return [p[0]+d*n[0],p[1]+d*n[1]];
  });
}
const anchorSign=(anchor?:Anchor)=>anchor==='start'?1:anchor==='end'?-1:0;
function resizedPath(args:StairArgs,width:number,anchor?:Anchor){
  return offsetPath(args.path,anchorSign(anchor)*(args.w-width)/2);
}
export function stairRun(path:Pt[],k:number,w:number,schedule?:StairSchedule,source=path){
  const p=path[k-1],q=path[k],v=direction(source[k-1],source[k]);
  const start=k===1?0:w/2,end=k===path.length-1?0:w/2+(k===path.length-2?schedule?.lastTurnExtra??0:0);
  const a:Pt=[p[0]+v[0]*start,p[1]+v[1]*start],b:Pt=[q[0]-v[0]*end,q[1]-v[1]*end];
  const len=(b[0]-a[0])*v[0]+(b[1]-a[1])*v[1];
  return {a,b,v,len:schedule?len:Math.hypot(b[0]-a[0],b[1]-a[1])};
}
export function fitsMainStair(key:string,edit:StairEdit){
  if(edit.width===undefined||edit.deleted)return true;
  const args=Object.values(mainRuns).find(a=>stairKeyOf(a)===key);
  if(!args?.schedule)return true;
  const width=edit.width,path=resizedPath(args,width,edit.anchor);
  // Project onto the original directions: widening can reverse a run. Each
  // tread must still fit its 38 mm steel fold, even with the oak finish.
  return args.schedule.counts.every((count,j)=>stairRun(path,j+1,width,args.schedule,args.path).len>=count*.04-1e-6);
}
// The across-flight axis of a switchback (no path arguments to rebuild from).
const acrossAxis=(s:Stair)=>{const t=s.steps.find(t=>t.v[0]||t.v[1]);return t&&t.v[0]?1:0;};
// Sheet-direction names for the edge that stays put.
export function anchorNames(s:Stair):Record<Exclude<Anchor,'center'>,string>{
  const h=homes.find(h=>h.stair===s);
  if(h?.args){
    const p=h.args.path,first=direction(p[0],p[1]);
    if(p.length>2){
      const next=direction(p[1],p[2]),turn=first[0]*next[1]-first[1]*next[0];
      return turn>0?{start:'inner side',end:'outer side'}:{start:'outer side',end:'inner side'};
    }
    const n=left(first);
    const name=(v:Pt)=>v[0]>0?'right edge':v[0]<0?'left edge':v[1]>0?'top edge':'bottom edge';
    return {start:name(n),end:name([-n[0],-n[1]])};
  }
  return acrossAxis(s)===0?{start:'left edge',end:'right edge'}:{start:'bottom edge',end:'top edge'};
}

export function applyStairEdits(edits:Readonly<Record<string,StairEdit>>={},refit?:()=>void){
  for(const h of homes)restore(h);
  if(guardsByLevel)for(const [array,members] of guardHome)array.splice(0,array.length,...members);
  const removed=new Set<Stair>();
  for(const h of homes){
    const e=edits[h.key],s=h.stair;
    if(!e)continue;
    if(e.deleted){removed.add(s);continue;}
    if(e.width!==undefined&&Math.abs(e.width-h.w)>.0005){
      const before=bounds(s.steps),sign=anchorSign(e.anchor);
      if(h.args&&builder){
        const fresh=builder({...h.args,path:resizedPath(h.args,e.width,e.anchor),w:e.width});
        s.steps=fresh.steps;s.path=fresh.path;s.w=e.width;
        if(!refit){
          const after=bounds(s.steps);
          const fx=(v:number)=>after.x+(v-before.x)*(after.X-after.x)/(before.X-before.x);
          const fy=(v:number)=>after.y+(v-before.y)*(after.Y-after.y)/(before.Y-before.y);
          transform(h,s,([x,y])=>[fx(x),fy(y)],false);
        }
        if(fresh.guards)s.guards=fresh.guards;
      }else{
        const axis=acrossAxis(s),k=e.width/h.w,lo=axis?before.y:before.x,hi=axis?before.Y:before.X;
        const anchor=sign>0?lo:sign<0?hi:(lo+hi)/2,f=(v:number)=>anchor+(v-anchor)*k;
        transform(h,s,([x,y])=>axis?[x,f(y)]:[f(x),y],true);
        s.w=e.width;
      }
    }
  }
  // Size shared landing guards only after both flights have their final widths.
  refit?.();
  for(const h of homes){
    const e=edits[h.key];
    if(!e||e.deleted)continue;
    if(e.dx||e.dy){const dx=e.dx??0,dy=e.dy??0;transform(h,h.stair,([x,y])=>[x+dx,y+dy],true);}
  }
  list.splice(0,list.length,...homes.map(h=>h.stair).filter(s=>!removed.has(s)));
  if(guardsByLevel)for(const h of homes){
    for(const g of h.guardRects){
      if(!removed.has(h.stair)&&(!refit||g.rect.X>g.rect.x&&g.rect.Y>g.rect.y))continue;
      const array=guardsByLevel[g.level],j=array.indexOf(g.rect);
      if(j>=0)array.splice(j,1);
    }
  }
}
export const stairBounds=(s:Stair)=>bounds(s.steps);
export const homeStairWidth=(key:string)=>stairHome(key)?.w;
