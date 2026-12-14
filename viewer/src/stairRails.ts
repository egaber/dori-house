import type { Batch,M,Point3 } from './batch';
import type { Stair,Step } from './navigation';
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

export function meshGuard(b:Batch,line:Point3[],metal:M,side:0|1|-1=0,joinedStart=false,joinedEnd=false){
  for(let i=1;i<line.length;i++){
    const [x,y,h]=line[i-1],[X,Y,H]=line[i],length=Math.hypot(X-x,Y-y),rise=H-h;
    if(!length)continue;
    const next=line[i+1],lift=next&&next[0]===X&&next[1]===Y?next[2]-H:0;
    const sill=rise===0?.054:railBottom,panels=Math.ceil(length/1.48);
    b.at(x,y,h,Math.atan2(Y-y,X-x)*180/Math.PI,()=>{
      b.slope(0,0,railTop,length,0,rise+railTop,.034,.025,metal);
      b.slope(0,0,sill,length,0,rise+sill,.019,.017,metal);
      net(b,length,rise,sill,metal);
      for(let j=0;j<=panels;j++){
        if(j===0&&(i>1||joinedStart))continue;
        if(j===panels&&i===line.length-1&&joinedEnd)continue;
        const u=length*j/panels,z=rise*j/panels,drop=side?.098:0;
        b.box(u,0,z-drop,.026,.026,railTop+drop+.009+(j===panels?lift:0),metal,.0015);
        if(side){
          for(const v of [.022,.074])b.rod(u,-side*.035,z-v,u,side*.016,z-v,.006,metal,.006,10);
        }else if(rise===0)b.box(u,0,0,.052,.038,.009,metal,.001);
      }
    });
  }
}
