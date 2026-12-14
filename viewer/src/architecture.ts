import { Group } from 'three';
import { Batch } from './batch';
import { furnish } from './interiors';
import { floors, floorTiles, stairs,enclosureParts,basementFlight,landingGuards,soffit } from './navigation';
import { buildDoors } from './doors';
import { downlights } from './fixtures';
import type { Stair,Step } from './navigation';
import { flightLine,landingLine,meshGuard } from './stairRails';
import { byId } from './levels';
import type { Level, Wall, Gap, Pt } from './plan';
import { wallRect,sillOf } from './plan';
import type { Palette } from './materials';

function porch(b:Batch,w:Wall,g:Gap,p:Palette){
  const alongX=w.axis==='x',face=w.line+w.t/2,center=g.at+g.w/2,out=alongX?1:-1;
  b.at(alongX?center:face,alongX?face:center,0,alongX?0:90,()=>{
    for(const hand of [-1,1])b.box(hand*(g.w/2+.014),out*.009,.014,.028,.020,g.h-.014,p.bronze,.002);
    b.box(0,out*.009,g.h,g.w+.056,.020,.028,p.bronze,.002);
    const x=-g.w/2-.17;
    b.box(x,out*.012,1.966,.115,.026,.398,p.coal,.005);
    b.box(x,out*.048,2.006,.076,.058,.318,p.led,.009);
    for(const z of [1.982,2.324])b.box(x,out*.048,z,.091,.078,.024,p.bronze,.003);
    b.box(x,out*.009,1.204,.075,.020,.138,p.black,.005);
    b.rod(x,out*.019,1.273,x,out*.027,1.273,.024,p.brass,.024,24);
    b.rod(x,out*.027,1.273,x,out*.031,1.273,.016,p.coal,.016,24);
  });
}

function walls(l:Level,b:Batch,p:Palette,cap:number){
  for(const w of l.walls){
    for(const s of enclosureParts(l,w)){
      const top=Math.min(cap,s.top);if(top<=s.bottom)continue;
      b.block(s.bounds,s.bottom,top-s.bottom,s.type==='wall'?p.plaster:p.glass);
      if(s.type==='wall' && s.bottom===0){
        const r=s.bounds,edge=.011;
        b.block({x:r.x-edge,y:r.y-edge,X:r.X+edge,Y:r.Y+edge},0,Math.min(top,.077),p.trim);
      }
    }
    const bar=(lo:number,hi:number,t:number,bottom:number,h:number,m:typeof p.coal)=>{
      if(bottom<cap)b.block(wallRect(w,lo,hi,t),bottom,Math.min(h,cap-bottom),m);
    };
    for(const g of w.gaps){
      const lo=g.at,hi=g.at+g.w,s=sillOf(g),top=s+g.h, jamb=g.leaf==='entrance'?.04:g.id?.035:.028,mat=g.leaf==='entrance'?p.black:g.id?p.coal:p.oak;
      bar(lo,lo+jamb,g.id?.078:w.t+.017,s,g.h,mat);bar(hi-jamb,hi,g.id?.078:w.t+.017,s,g.h,mat);
      bar(lo,hi,g.id?.078:w.t+.017,top-jamb,jamb,mat);
      if(g.leaf==='entrance'){
        bar(lo,hi,w.t+.006,s,.014,p.bronze);
        if(l.id==='G'&&cap>top)porch(b,w,g,p);
      }else if(g.id){
        bar(lo,hi,.083,s,g.pass?.012:.032,mat);
        if(g.w>=1.40){
          const n=g.pass?1:Math.max(1,Math.floor(g.w/1.26)),step=g.w/(n+1);
          for(let j=1;j<=n;j++){const pos=g.pass?lo+g.w*.46:lo+step*j;bar(pos-.011,pos+.011,.048,s,g.h,mat);}
        }
      }else if(!g.leaf&&g.w<1.6){
        // A retracted leaf at the jamb, rather than a closed slab across the passage.
        bar(lo+.029,lo+.050,.074,0,Math.min(2.07,g.h),p.oak);
        bar(lo+.045,lo+.065,.087,.94,.11,p.bronze);
      }
    }
  }
}
type StairPalette=Pick<Palette,'pavers'|'concrete'|'stairOak'|'oakFloor'|'stairRail'|'coal'|'plaster'>;
function foldedStep(b:Batch,s:Stair,t:Step,rise:number,p:StairPalette){
  const r=t.r,cap=.027,bottom=soffit(s,t);
  const finish=s===basementFlight&&t===s.steps.at(-1)?p.oakFloor:p.stairOak;
  if(t.triangle){
    b.treadPrism(t.triangle,bottom,t.h-cap-bottom,p.plaster);
    b.treadPrism(t.triangle,t.h-cap,cap,finish);
    const [[x,y],[X,Y]]=t.triangle;
    b.at((x+X)/2,(y+Y)/2,0,Math.atan2(Y-y,X-x)*180/Math.PI,()=>{
      b.box(0,-.009,t.h-rise,Math.hypot(X-x,Y-y),.018,rise,p.stairOak,.001);
    });
    return;
  }
  const [dx,dy]=t.v;
  b.block(r,bottom,t.h-cap-bottom,p.plaster);
  if(!dx&&!dy){b.block(r,t.h-cap,cap,finish);return;}
  const x=(r.x+r.X)/2,y=(r.y+r.Y)/2,w=dx?r.Y-r.y:r.X-r.x,d=dx?r.X-r.x:r.Y-r.y;
  // Use flight-local metres for continuous grain across the tread and riser.
  b.at(0,0,0,Math.atan2(-dx,dy)*180/Math.PI,()=>{
    const u=dy*x-dx*y,v=dx*x+dy*y;
    b.box(u,v-d/2-.008,t.h-rise,w,.018,rise-cap,p.stairOak,.001);
    if(s.lower==='G'&&t===s.steps[0])
      b.box(u-s.railSide*(w/2+.001),v,t.h-rise,.003,d,rise-cap,p.stairOak,.0008);
    b.box(u,v-.011,t.h-cap,w+.005,d+.022,cap,finish,.0025);
  });
}
export function stairsMesh(s:Stair,p:StairPalette,max=Infinity){
  const b=new Batch(),low=byId[s.lower].ffl, gap=s.steps[0].h-low;
  if(!s.exterior){
    for(const t of s.steps)if(t.h<=max)foldedStep(b,s,t,gap,p);
    meshGuard(b,flightLine(s,max),p.stairRail,s.steps.some(t=>t.triangle)?0:s.railSide);
    return b.finish(`${s.lower}-${s.upper} stair`);
  }
  // The separate outside stair keeps its concrete flight and round rail.
  for(const t of s.steps){
    if(t.h>max)continue;
    const r=t.r,x=(r.x+r.X)/2,y=(r.y+r.Y)/2,d=r.Y-r.y,w=r.X-r.x;
    b.box(x,y,t.h-gap-.057,w,d,gap+.032,p.concrete);
    b.box(x-t.v[0]*.004,y-t.v[1]*.004,t.h-.025,w+.008*Math.abs(t.v[0]),d+.008*Math.abs(t.v[1]),.025,p.pavers);
  }
  // Keep the landing ends open. The handrail follows the rise of each straight run.
  for(let k=1;k<s.path.length;k++){
    const a=s.path[k-1],z=s.path[k],dx=Math.sign(z[0]-a[0]),dy=Math.sign(z[1]-a[1]);
    const run=s.steps.filter(t=>t.v[0]===dx && t.v[1]===dy&&t.h<=max);
    if(!run.length)continue;
    const first=run[0],last=run[run.length-1];
    const end=(t:typeof first,sign:number):Pt=>[(t.r.x+t.r.X)/2+dx*sign*(t.r.X-t.r.x)/2,(t.r.y+t.r.Y)/2+dy*sign*(t.r.Y-t.r.y)/2];
    const lowEnd=end(first,-1),highEnd=end(last,1);
    b.slope(...lowEnd,first.h-gap-.078,...highEnd,last.h-.078,s.w-.018,.16,p.concrete);
    const ctr=(t:typeof first):Pt=>[(t.r.x+t.r.X)/2-s.railSide*dy*(s.w/2-.030),(t.r.y+t.r.Y)/2+s.railSide*dx*(s.w/2-.030)];
    for(const [j,t] of run.entries())if(j%3===0 || j===run.length-1){
      const [x,y]=ctr(t);b.rod(x,y,t.h,x,y,t.h+.87,.012,p.coal);
    }
    const [x,y]=ctr(first),[X,Y]=ctr(last);b.rod(x,y,first.h+.87,X,Y,last.h+.87,.027,p.coal);
  }
  return b.finish(`${s.lower}-${s.upper} stair`);
}
function guards(l:Level,b:Batch,p:Palette){
  const posts=stairs.flatMap(s=>flightLine(s)).filter(q=>Math.abs(q[2]-l.ffl)<.001);
  const joined=([x,y]:number[])=>posts.some(q=>Math.hypot(x-q[0],y-q[1])<.001);
  b.at(-l.offset[0],-l.offset[1],0,0,()=>{
    for(const r of landingGuards[l.id]){
      const line=landingLine(r);
      meshGuard(b,line,p.stairRail,0,joined(line[0]),joined(line[1]));
    }
  });
}
export function buildLevel(l:Level,p:Palette){
  const floor=new Batch(),shell=new Batch(),short=new Batch(),decor=new Batch(),roof=new Batch();
  const surfaces=floors.get(l.id)!;
  for(const t of surfaces){
    if(t.finish==='grate'){
      const r=t.r;floor.box(r.x+.019,(r.y+r.Y)/2,-.067,.035,r.Y-r.y,.064,p.steel);
      for(let x=Math.ceil(r.x/.069)*.069;x<r.X;x+=.069)floor.box(x,(r.y+r.Y)/2,-.06,.018,r.Y-r.y,.060,p.steel);
    }
  }
  const openings=stairs.filter(s=>s.upper===l.id&&!s.exterior).flatMap(s=>s.holes);
  const rim=(u:number,v:number)=>{
    const x=u+l.offset[0],y=v+l.offset[1];
    return openings.some(r=>x>=r.x-.00001&&x<=r.X+.00001&&y>=r.y-.00001&&y<=r.Y+.00001)?p.plaster:p.concrete;
  };
  floor.plates(surfaces.flatMap(t=>t.finish==='grate'?[]:[{r:t.r,mat:p[t.finish]}]),-.195,0,p.concrete,rim);
  walls(l,shell,p,10);walls(l,short,p,.99);
  for(const i of l.items)furnish(decor,i,p,l.clear);
  guards(l,shell,p);guards(l,short,p);downlights(l,roof,p);
  const next=({B:'G',G:'F',F:'A',A:undefined} as const)[l.id];
  const ceilingTop=next?byId[next].ffl-l.ffl-.195:l.clear+.195;
  roof.plates(floorTiles(l,true).map(t=>({r:t.r,mat:p.roof})),l.clear,ceilingTop,p.roof);
  const group=new Group(), full=shell.finish('Full-height walls'),cut=short.finish('Section at 0.99 m'),ceiling=roof.finish('Ceiling and roof'), furniture=decor.finish('Interiors');
  group.add(floor.finish('Finish floors'),full,cut,ceiling,furniture);group.position.set(l.offset[0],l.ffl,-l.offset[1]);
  cut.visible=false;group.name=l.name;
  const doors=buildDoors(l,p);
  for(const door of doors)for(const pivot of door.pivots)full.add(pivot.mesh);
  return {group,full,cut,ceiling,furniture,doors};
}
export const buildStairs=(p:Palette)=>stairs.map(s=>({s,mesh:stairsMesh(s,p),section:stairsMesh(s,p,byId[s.lower].ffl+.99)}));
