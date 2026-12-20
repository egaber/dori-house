import { Batch } from './batch';
import type { M } from './batch';
import type { Palette } from './materials';
import type { Stair } from './navigation';
import { byId } from './levels';
import { rect } from './plan';

// Where a flight passes over another flight going down, a stepped cheek closes its
// open side from the floor to just under each tread.
export function stairCheek(b:Batch,s:Stair,max:number,m:M,gap:number,t:number){
  if(!s.cheek)return;
  const {x,lo,hi,across}=s.cheek,floor=byId[s.lower].ffl;
  for(const step of s.steps){
    const y=Math.max(across?step.r.x:step.r.y,lo),Y=Math.min(across?step.r.X:step.r.Y,hi);
    if(step.h>max||Y-y<.001||Math.abs((across?step.r.y:step.r.X)-x)>.001)continue;
    b.block(across?rect(y,x-.002,Y,x+t):rect(x-t,y,x+.002,Y),floor,step.h-gap-floor,m);
  }
}

// Use the same walking surfaces as the closed stair, including the two winders.
export function steelStairs(s:Stair,p:Pick<Palette,'stairOak'|'black'>,max:number){
  const b=new Batch(),rise=s.steps[0].h-byId[s.lower].ffl;
  const oak=.062,plate=.009,web=.038,steel=p.black;
  for(const t of s.steps){
    if(t.h>max)continue;
    const r=t.r,x=(r.x+r.X)/2,y=(r.y+r.Y)/2;
    const seat=t.h-oak-plate,base=seat-web;
    if(t.triangle){
      b.treadPrism(t.triangle,t.h-oak,oak,p.stairOak);
      b.treadPrism(t.triangle,seat,plate,steel);
      for(let j=0;j<3;j++){
        const [u,v]=t.triangle[j],[U,V]=t.triangle[(j+1)%3];
        b.slope(u,v,seat-web/2,U,V,seat-web/2,web,web,steel);
        if(j<2)b.box(u,v,base-rise,web,web,rise,steel);
      }
      continue;
    }
    const turn=!t.v[0]&&!t.v[1];
    const [dx,dy]=t.incoming??(turn?[0,1]:t.v);
    const w=dx?r.Y-r.y:r.X-r.x,d=dx?r.X-r.x:r.Y-r.y;
    const cx=dy*x-dx*y,cy=dx*x+dy*y;
    b.at(0,0,0,Math.atan2(-dx,dy)*180/Math.PI,()=>{
      const lip=turn?0:.016;
      b.box(cx,cy-lip/2,t.h-oak,w+.004,d+lip,oak,p.stairOak,.0035);
      b.box(cx,cy,seat,w-.026,d-.012,plate,steel,.001);
      // Two narrow, folded steel stringers leave the risers open.
      for(const hand of [-1,1]){
        const edge=cx+hand*(w/2-.032);
        // Carry the landing frame out to the next pair of folded stringers.
        const reach=t.incoming&&hand===-s.railSide?.032-web/2:0;
        b.box(edge+hand*reach/2,cy,base,web+reach,d,web,steel,.0015);
        if(turn)b.box(cx,cy+hand*(d/2-web/2),base,w-2*.032-web,web,web,steel);
        if(!turn||t.incoming){
          const foot=t===s.steps[0]?byId[s.lower].ffl:base-rise;
          b.box(edge,cy-d/2+web/2,foot,web,web,base-foot,steel,.0015);
          if(byId[s.upper].main&&t===s.steps.at(-1))b.box(edge,cy+d/2-web/2,base,web,web,rise,steel,.0015);
        }
      }
    });
  }
  stairCheek(b,s,max,steel,oak+plate+web,.012);
  return b.finish('Open stair · black steel and solid oak');
}
