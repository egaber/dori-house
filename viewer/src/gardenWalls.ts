import { inside,rect,sillOf,site,wallRect } from './plan';
import type { Level,Rect,Wall } from './plan';
import { mainPlan } from './plans';
import { binBay,southWalls } from './south';
import { barCounter,yardWalls,yardWallHeight } from './yardPlans';

/** The plot wall beside the house and the front garden. The rear garden has walls of its own. */
export const frontWallHeight=1.24;
export const frontBoundary=[rect(-.185,site.front,-.005,yardWalls[0].y),
  ...(mainPlan?[]:[rect(site.plotWidth,site.front,site.plotWidth+.18,yardWalls[2].y)])];
export const courtWallHeight=mainPlan?1.25:2.01;

/** One side of a wall that a climber can cover. Lengths are plan metres and heights are above the ground. */
export interface WallFace {
  axis:Wall['axis'];line:number;
  /** The way this side looks: toward a larger or a smaller `line`. */
  out:1|-1;
  lo:number;hi:number;bottom:number;top:number;
  /** Ends that stand free, where the climber tapers. At the other ends it meets the next wall. */
  loose:[boolean,boolean];
  /** Thickness of a garden wall. The climber grows over its top and hangs down on the other side. */
  cap?:number;
  /** A thinner climber where there is little room, from 0 to 1. */
  slim?:number;
  /** Parts to leave bare: `x` along the wall and `y` up it. */
  bare:Rect[];
}
type Side=Pick<WallFace,'axis'|'line'|'out'|'lo'|'hi'|'loose'>;
/** The stretches of a wall that look into the open. */
function sides(r:Rect,axis:Wall['axis'],open:(x:number,y:number)=>boolean):Side[]{
  return ([1,-1] as const).flatMap(out=>{
    const [line,lo,hi]=axis==='x'?[out>0?r.Y:r.y,r.x,r.X]:[out>0?r.X:r.x,r.y,r.Y],off=line+out*.12;
    const free=(at:number)=>axis==='x'?open(at,off):open(off,at),n=Math.max(1,Math.round((hi-lo)/.05)),step=(hi-lo)/n,runs:[number,number][]=[];
    for(let i=0;i<n;i++){
      const a=lo+i*step,last=runs.at(-1);
      if(!free(a+step/2))continue;
      if(last&&a-last[1]<1e-6)last[1]=a+step;else runs.push([a,a+step]);
    }
    return runs.filter(([a,b])=>b-a>.3).map(([a,b]):Side=>({axis,line,out,lo:a,hi:b,loose:[free(a-.1),free(b+.1)]}));
  });
}

const [west,north,east]=yardWalls,yardTop=yardWallHeight+.045,{back}=barCounter;
// The front garden of 26-20 Main, without the bins. The earlier drawings have tall evergreen screens along these walls.
const court=rect(southWalls[1].X,southWalls[0].Y,binBay.X,3);
const inCourt=(x:number,y:number)=>inside(court,x,y)&&!inside(binBay,x,y)&&!southWalls.some(r=>inside(r,x,y));
const courtWall=(r:Rect):Pick<WallFace,'bottom'|'top'|'cap'|'bare'>=>({bottom:0,top:courtWallHeight+.069,cap:Math.min(r.X-r.x,r.Y-r.y),bare:[]});
export const gardenFaces:WallFace[]=[
  // No leaves behind the grill.
  {axis:'y',line:west.X,out:1,lo:west.y,hi:west.Y,bottom:0,top:yardTop,loose:[false,false],cap:west.X-west.x,bare:[rect(back.y-.08,-1,back.Y+.08,1.36)]},
  {axis:'x',line:north.y,out:-1,lo:north.x,hi:north.X,bottom:0,top:yardTop,loose:[false,false],cap:north.Y-north.y,bare:[]},
  {axis:'y',line:east.x,out:-1,lo:east.y,hi:east.Y,bottom:0,top:yardTop,loose:[true,false],cap:east.X-east.x,bare:[]},
  ...(mainPlan?southWalls.flatMap(r=>sides(r,r.X-r.x>r.Y-r.y?'x':'y',inCourt).map(s=>({...s,...courtWall(r)}))):[]),
  // Beside the parking there is little room between the wall and a car.
  ...(mainPlan?southWalls.slice(-1).map((r):WallFace=>({axis:'y',line:r.x,out:-1,lo:r.y,hi:r.Y,loose:[true,false],slim:.3,...courtWall(r)})):[]),
];

/** The walls around the lightwells of a basement. Windows, doors and the handrails of outside `steps` stay clear. */
export function wellFaces(l:Level,steps:readonly {r:Rect;h:number}[]=[]):WallFace[]{
  const well=(x:number,y:number)=>l.deck.some(r=>inside(r,x,y));
  return l.walls.filter(w=>(w.height??l.clear)>=l.clear-.01).flatMap(w=>sides(wallRect(w,w.lo,w.hi),w.axis,well).map((s):WallFace=>{
    // Only a stair on this side of the wall.
    const beside=steps.filter(({r})=>{const [a,b]=w.axis==='x'?[r.y,r.Y]:[r.x,r.X],off=((a+b)/2-s.line)*s.out;return off>0&&off<(b-a)/2+.3;});
    return {...s,loose:[false,false],bottom:l.ffl,top:-.09,bare:[
      ...w.gaps.map(g=>rect(g.at,l.ffl+sillOf(g),g.at+g.w,l.ffl+sillOf(g)+g.h)),
      ...beside.map(({r,h})=>w.axis==='x'?rect(r.x,l.ffl-1,r.X,h+1.05):rect(r.y,l.ffl-1,r.Y,h+1.05)),
    ]};
  }));
}
