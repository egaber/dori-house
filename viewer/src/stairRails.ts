import { Batch } from './batch';
import type { M,Point3 } from './batch';
import type { Palette } from './materials';
import type { Railing } from './options';
import type { Stair,Step } from './navigation';
import { inside } from './plan';
import type { Rect } from './plan';
import { byId } from './levels';

const offset=.020;
export const railTop=1.035,railBottom=.218;

// Each point is on the pitch line under a post, on the open side of the run.
export function flightLine(s:Stair,limit=Infinity):Point3[]{
  if(s.exterior)return [];
  const rise=s.steps[0].h-byId[s.lower].ffl,winding=s.steps.some(t=>t.triangle);
  const side=s.railSide*(s.w/2+(winding?-.034:offset));
  const edge=(t:Step,end:1|-1,margin:number):Point3=>{
    const {r,v:[dx,dy]}=t,along=end*((dx?r.X-r.x:r.Y-r.y)/2-margin);
    return [(r.x+r.X)/2+along*dx-side*dy,(r.y+r.Y)/2+along*dy+side*dx,t.h-(end<0?rise:0)];
  };
  const points:Point3[]=[];
  for(let k=1;k<s.path.length;k++){
    const a=s.path[k-1],b=s.path[k],dx=Math.sign(b[0]-a[0]),dy=Math.sign(b[1]-a[1]);
    const run=s.steps.filter(t=>t.h<=limit&&t.v[0]===dx&&t.v[1]===dy);
    if(!run.length)break;
    const first=run[0],last=run[run.length-1];
    if(k===1){
      // Leave the first oak step open at the side, as in the entrance photo.
      if(s.lower==='G'&&run.length>1)points.push(edge(run[1],1,.055));
      else points.push(edge(first,-1,s.lower==='F'?-offset:.095));
    }
    else if(winding){
      // The two winders meet at one inside newel. Join the two pitches
      // vertically there rather than running the net around the walls.
      const prev=points[points.length-1],next=edge(first,-1,0);
      if(dx)prev[1]=next[1];else prev[0]=next[0];
      points.push([prev[0],prev[1],next[2]]);
    }
    const terminal=last===s.steps.at(-1);
    // Seat the top post just behind the nosing of the flush oak threshold.
    const margin=terminal?(winding?.20:s.upper==='G'?.075:-offset):offset;
    points.push(edge(last,1,margin));
  }
  return points;
}

export function landingLine(r:Rect):Point3[]{
  const x=(r.x+r.X)/2,y=(r.y+r.Y)/2;
  return r.X-r.x>r.Y-r.y?[[r.x+offset,y,0],[r.X-offset,y,0]]:[[x,r.y+offset,0],[x,r.Y-offset,0]];
}

// Clip both families of cables to the inclined frame in elevation, not UV
// space. The diamonds stay the same size on a landing or a steep flight.
function net(b:Batch,length:number,rise:number,sill:number,metal:M){
  const pitch=.106,height=railTop-sill,grade=rise/length;
  for(const hand of [-1,1]){
    const slope=hand*pitch/.086,delta=slope-grade;
    const first=Math.ceil(-Math.max(0,delta*length)/pitch);
    const last=Math.floor((height-Math.min(0,delta*length))/pitch);
    for(let j=first;j<=last;j++){
      const h=j*pitch,a=-h/delta,c=(height-h)/delta;
      const x=Math.max(0,Math.min(a,c)),X=Math.min(length,Math.max(a,c));
      if(X-x<.001)continue;
      const y=hand*.0015;
      b.rod(x,y,sill+h+x*slope,X,y,sill+h+X*slope,.002,metal,.002,6);
    }
  }
}

export interface GuardRun {
  line:Point3[];side:0|1|-1;steps?:Step[];joinedStart?:boolean;joinedEnd?:boolean;
}
export function flightGuard(s:Stair,max:number):GuardRun{
  return {line:flightLine(s,max),side:s.steps.some(t=>t.triangle)?0:s.railSide,steps:s.steps.filter(t=>t.h<=max)};
}
// A switchback carries its own rail lines (one per open side); trim them at the cut.
export function flightLines(s:Stair,limit=Infinity):Point3[][]{
  if(!s.guards)return [flightLine(s,limit)];
  return s.guards.map(line=>{
    const out:Point3[]=[];
    for(const [i,p] of line.entries()){
      if(p[2]<=limit){out.push(p);continue;}
      const q=line[i-1];
      if(q){const t=(limit-q[2])/(p[2]-q[2]);out.push([q[0]+(p[0]-q[0])*t,q[1]+(p[1]-q[1])*t,limit]);}
      break;
    }
    return out;
  }).filter(line=>line.length>1);
}
export function flightGuards(s:Stair,max:number):GuardRun[]{
  if(!s.guards)return [flightGuard(s,max)];
  const steps=s.steps.filter(t=>t.h<=max);
  return flightLines(s,max).map(line=>({line,side:s.railSide,steps}));
}
// Fix into the oak edge, not the open air below the inclined pitch line.
function fixingLevel(run:GuardRun,i:number,t:number){
  const [x,y,h]=run.line[i-1],[X,Y,H]=run.line[i],inset=run.side*.040;
  const u=x+(X-x)*t+Math.sign(Y-y)*inset,v=y+(Y-y)*t-Math.sign(X-x)*inset;
  return (run.steps?.find(step=>inside(step.r,u,v))?.h??(h+t*(H-h)))-h;
}
function ironInfill(b:Batch,length:number,rise:number,sill:number,panels:number,metal:M){
  const perPanel=Math.max(1,Math.round(length/panels/.23)),count=panels*perPanel;
  const pitch=length/count,radius=pitch*.215,rod=.0055,stem=.055,grade=rise/length;
  for(let j=0;j<count;j++){
    const u=j*pitch;
    if(j%perPanel!==0)b.rod(u,0,grade*u+sill,u,0,grade*u+railTop,rod,metal);
    // Step each loop up the pitch without tilting its legs or shearing the round ends.
    const x=u+pitch/2,bottom=grade*x+sill,top=grade*x+railTop;
    const low=bottom+stem+radius,high=top-stem-radius;
    for(const hand of [-1,1]){
      const side=x+hand*radius,center=hand<0?low:high;
      b.rod(side,0,low,side,0,high,rod,metal);
      b.rod(x,0,center+hand*radius,x,0,hand<0?bottom:top,rod,metal);
      b.tube(Array.from({length:9},(_,k)=>{
        const a=k*Math.PI/8;
        return [x+radius*Math.cos(a),0,center+hand*radius*Math.sin(a)];
      }),rod,metal,false,12);
    }
  }
}
export function metalGuard(b:Batch,run:GuardRun,metal:M,style:Exclude<Railing,'glass'>){
  const {line,side,joinedStart,joinedEnd}=run;
  for(let i=1;i<line.length;i++){
    const [x,y,h]=line[i-1],[X,Y,H]=line[i],length=Math.hypot(X-x,Y-y),rise=H-h;
    if(!length)continue;
    const next=line[i+1],lift=next&&next[0]===X&&next[1]===Y?next[2]-H:0;
    const sill=rise===0?.054:railBottom,panels=Math.ceil(length/1.48);
    b.at(x,y,h,Math.atan2(Y-y,X-x)*180/Math.PI,()=>{
      b.slope(0,0,railTop,length,0,rise+railTop,.034,style==='iron'?.018:.025,metal);
      b.slope(0,0,sill,length,0,rise+sill,.019,style==='iron'?.012:.017,metal);
      if(style==='mesh')net(b,length,rise,sill,metal);
      else if(style==='iron')ironInfill(b,length,rise,sill,panels,metal);
      else{
        const count=Math.ceil(length/panels/.103);
        for(let j=1;j<count*panels;j++){
          if(j%count===0)continue;
          const t=j/(count*panels);
          b.box(length*t,0,rise*t+sill,.012,.016,railTop-sill,metal);
        }
      }
      for(let j=0;j<=panels;j++){
        if(j===0&&(i>1||joinedStart))continue;
        if(j===panels&&i===line.length-1&&joinedEnd)continue;
        const u=length*j/panels,z=rise*j/panels,level=fixingLevel(run,i,j/panels);
        const bottom=side?level-.074:level;
        b.box(u,0,bottom,.026,.026,z-bottom+railTop+.009+(j===panels?lift:0),metal,.0015);
        if(side){
          for(const v of [.017,.046])b.rod(u,-side*.040,level-v,u,side*.016,level-v,.006,metal,.006,10);
        }else if(rise===0)b.box(u,0,0,.052,.038,.009,metal,.001);
      }
    });
  }
}

type RailPalette=Pick<Palette,'stairRail'|'glass'|'glassEdge'|'stairOak'>;
function glassGuard(b:Batch,run:GuardRun,p:RailPalette){
  const {line,side}=run;
  for(let i=1;i<line.length;i++){
    const [x,y,h]=line[i-1],[X,Y,H]=line[i],length=Math.hypot(X-x,Y-y),rise=H-h;
    if(!length){
      // A single inside corner bridges the two pitches around the winders.
      b.box(x,y,h+railTop,.024,.024,rise,p.stairRail,.002);
      continue;
    }
    const count=Math.ceil(length/1.15),grade=rise/length;
    const sill=rise===0?.034:side?.065:railBottom,top=railTop-.018;
    b.at(x,y,h,Math.atan2(Y-y,X-x)*180/Math.PI,()=>{
      b.slope(0,0,railTop,length,0,rise+railTop,.044,.034,p.stairOak,.004);
      b.slope(0,0,top,length,0,rise+top,.022,.010,p.stairRail);
      for(let j=0;j<count;j++){
        // Vertical ends, even on a sloping flight. Leave a joint between panes.
        const a=length*j/count+.007,c=length*(j+1)/count-.007;
        for(const hand of [-1,1])b.surface(1,1,(u,v)=>{
          const t=a+(c-a)*u;
          return [t,hand*.007,grade*t+sill+(top-sill)*v];
        },p.glass,c-a,top-sill,hand<0);
        for(const u of [a,c])b.box(u,0,grade*u+sill,.003,.014,top-sill,p.glassEdge);
        b.slope(a,0,grade*a+sill,c,0,grade*c+sill,.014,.004,p.glassEdge);
        for(const t of [.15,.85]){
          const u=a+(c-a)*t,z=u*grade;
          const level=fixingLevel(run,i,u/length),foot=side?level-.061:level;
          b.box(u,0,foot,.044,.032,Math.max(z+sill+.054,level+.018)-foot,p.stairRail,.002);
          if(side)b.rod(u,-side*.042,level-.031,u,side*.021,level-.031,.012,p.stairRail,.012,14);
          else b.box(u,0,level,.078,.054,.009,p.stairRail,.002);
        }
      }
    });
  }
}

export function buildGuards(runs:GuardRun[],p:RailPalette){
  const build=(style:Railing)=>{
    const b=new Batch();
    for(const run of runs){
      if(style==='glass')glassGuard(b,run,p);
      else metalGuard(b,run,p.stairRail,style);
    }
    return b.finish(`Railing: ${style}`);
  };
  const groups={mesh:build('mesh'),bars:build('bars'),glass:build('glass'),iron:build('iron')};
  function select(style:Railing){
    for(const group of Object.values(groups))group.visible=group===groups[style];
  }
  select('mesh');
  return {groups,select};
}
