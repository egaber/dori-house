import { inside,rect } from '../plan';
import type { Level,Rect } from '../plan';
import { mainPlan } from '../plans';
import { sketch } from '../options';
import { party } from '../sketchStudy';

// Quantities are kept per house: N is the garden house, S the front house.
export type Side='N'|'S';
export interface Split {N:number;S:number}
export const split=(N=0,S=0):Split=>({N,S});
export const total=(q:Split)=>q.N+q.S;
export const plus=(...qs:Split[])=>split(qs.reduce((n,q)=>n+q.N,0),qs.reduce((n,q)=>n+q.S,0));
export const times=(q:Split,k:number)=>split(q.N*k,q.S*k);
export const size=(r:Rect)=>(r.X-r.x)*(r.Y-r.y);

// The front house in world coordinates: west of its stair return up to the party wall, and the whole south bay.
const far=60,turn=mainPlan?6.44:party.turn;
export const partyLine=9.32,bayLine=sketch?party.lower:7.045;
export const frontHouse:readonly Rect[]=[rect(-far,-far,turn,partyLine),rect(turn,-far,far,bayLine)];
export const sideAt=(x:number,y:number):Side=>frontHouse.some(r=>inside(r,x,y))?'S':'N';
export const world=(l:Level,r:Rect)=>rect(r.x+l.offset[0],r.y+l.offset[1],r.X+l.offset[0],r.Y+l.offset[1]);

export const cuts=(values:readonly number[])=>[...new Set(values.map(v=>Math.round(v*1000)/1000))].sort((a,b)=>a-b);
export const covers=(rs:readonly Rect[],x:number,y:number)=>rs.some(r=>x>r.x&&x<r.X&&y>r.y&&y<r.Y);
function grid(...sets:(readonly Rect[])[]){
  const all=sets.flat();
  return {xs:cuts(all.flatMap(r=>[r.x,r.X])),ys:cuts(all.flatMap(r=>[r.y,r.Y]))};
}
// Area of a union of rectangles after subtracting others, per house.
export function area(adds:readonly Rect[],holes:readonly Rect[]=[],front=frontHouse):Split{
  const {xs,ys}=grid(adds,holes,front),out=split();
  for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){
    const x=(xs[i-1]+xs[i])/2,y=(ys[j-1]+ys[j])/2;
    if(covers(adds,x,y)&&!covers(holes,x,y))out[covers(front,x,y)?'S':'N']+=(xs[i]-xs[i-1])*(ys[j]-ys[j-1]);
  }
  return out;
}
// Outline of a union, per house.
export function outline(adds:readonly Rect[]):Split{
  const {xs,ys}=grid(adds,frontHouse),out=split();
  const at=(i:number,j:number)=>i>0&&j>0&&i<xs.length&&j<ys.length&&covers(adds,(xs[i-1]+xs[i])/2,(ys[j-1]+ys[j])/2);
  for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++)if(at(i,j)){
    const w=xs[i]-xs[i-1],d=ys[j]-ys[j-1];
    out[sideAt((xs[i-1]+xs[i])/2,(ys[j-1]+ys[j])/2)]+=(at(i-1,j)?0:d)+(at(i+1,j)?0:d)+(at(i,j-1)?0:w)+(at(i,j+1)?0:w);
  }
  return out;
}
export const grow=(r:Rect,by:number)=>rect(r.x-by,r.y-by,r.X+by,r.Y+by);
export const clip=(r:Rect,to:Rect)=>rect(Math.max(r.x,to.x),Math.max(r.y,to.y),Math.min(r.X,to.X),Math.min(r.Y,to.Y));
