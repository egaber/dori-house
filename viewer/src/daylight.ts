import * as T from 'three';
import { visibleWalls } from './gardenDesign';
import { ceilingPlan } from './ceiling';
import { glazedGap } from './openings';
import { inside,sillOf,wallParts,wallRect,type Id,type Level,type Rect } from './plan';
import { vault } from './roof';
import type { Finishes } from './engine';

// Quarter-metre cells in plan X, plan Y, elevation. The field describes the
// building envelope, not the furniture, and doesn't move with the camera.
const density=4,W=72,D=96,H=64,slice=W*D;
export const skyOrigin=new T.Vector3(-2,-4,-4);
export const skyScale=new T.Vector3(density/W,density/D,density/H);
type Height=number|((x:number)=>number);

export function daylight(levels:Level[],design:Finishes){
  const solid=new Uint8Array(slice*H);
  const panes:{level:Id;bounds:T.Box3;normal:T.Vector3;area:number}[]=[];
  for(const l of levels){
    const [ox,oy]=l.offset;
    const roof=l.id==='A'?vault(l):undefined,soffit=roof?.soffit;
    const cell=(h:Height,x:number)=>Math.round(((typeof h==='number'?h:h(x))+l.ffl-skyOrigin.z)*density);
    function block(r:Rect,bottom:Height,top:Height,hole?:Rect){
      const x0=Math.round((r.x+ox-skyOrigin.x)*density),x1=Math.max(x0+1,Math.round((r.X+ox-skyOrigin.x)*density));
      const y0=Math.round((r.y+oy-skyOrigin.y)*density),y1=Math.max(y0+1,Math.round((r.Y+oy-skyOrigin.y)*density));
      for(let x=Math.max(0,x0);x<Math.min(W,x1);x++){
        const localX=(x+.5)/density+skyOrigin.x-ox;
        const z0=cell(bottom,localX),z1=Math.max(z0+1,cell(top,localX));
        for(let y=Math.max(0,y0);y<Math.min(D,y1);y++){
          if(hole&&inside(hole,localX,(y+.5)/density+skyOrigin.y-oy))continue;
          for(let z=Math.max(0,z0);z<Math.min(H,z1);z++)solid[x+W*y+z*slice]=1;
        }
      }
    }
    for(const r of l.floor){
      block(r,-1/density,0,l.openBelow);
      if(soffit)block(r,soffit,x=>soffit(x)+1/density);
      else block(r,l.clear,l.clear+1/density,l.openAbove);
    }
    if(l.id==='G')for(const {r,drop} of ceilingPlan(l,design).zones)block(r,l.clear-drop,l.clear,l.openAbove);
    for(const w of visibleWalls(l,design.glazing,design)){
      for(const part of wallParts(w,l.main&&roof?roof.soffit(roof.ridge):l.clear))if(part.type==='wall')
        block(part.bounds,part.bottom,l.main&&soffit&&part.top>=l.clear?soffit:part.top);
      if(!l.main&&soffit&&!w.guard&&(w.height??l.clear)>=l.clear)block(wallRect(w,w.lo,w.hi),l.clear,soffit);
      for(const g of w.gaps){
        if(g.leaf==='entrance')block(wallRect(w,g.at,g.at+g.w),0,g.h);
        if(!glazedGap(g)||g.glass&&g.glass!=='clear')continue;
        const r=wallRect(w,g.at,g.at+g.w,.02),h=l.ffl+sillOf(g);
        const bounds=new T.Box3(new T.Vector3(ox+r.x,h,-oy-r.Y),new T.Vector3(ox+r.X,h+g.h,-oy-r.y));
        panes.push({level:l.id,bounds,normal:w.axis==='x'?new T.Vector3(0,0,1):new T.Vector3(1,0,0),area:g.w*g.h});
      }
    }
  }
  // Sweep incoming sky visibility in eight azimuths. Interpolate between
  // neighbouring elevations to integrate a broad lobe instead of hard rays.
  const flow=new Float32Array(solid.length),data=new Uint8Array(solid.length);
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    if(!dx&&!dy)continue;
    const rise=.46*Math.hypot(dx,dy),step=dx+W*dy;
    for(let z=H-1;z>=0;z--)for(let y=dy>0?D-1:0;y>=0&&y<D;y+=dy>0?-1:1){
      for(let x=dx>0?W-1:0;x>=0&&x<W;x+=dx>0?-1:1){
        const i=x+W*y+z*slice,k=i+step;
        const edge=z===H-1||x+dx<0||x+dx===W||y+dy<0||y+dy===D;
        flow[i]=solid[i]?0:edge?1:flow[k]*(1-rise)+flow[k+slice]*rise;
        data[i]+=Math.round(31*flow[i]);
      }
    }
  }
  // Diffuse the eight discrete directions within each room. Solid cells stop
  // neighbouring rooms from bleeding through a partition.
  for(let pass=0;pass<6;pass++){
    for(let z=1;z<H-1;z++)for(let y=1;y<D-1;y++){
      const row=z*slice+y*W;
      for(let i=row+1;i<row+W-1;i++){
        if(solid[i])continue;
        flow[i]=(2*data[i]+data[i-1]+data[i+1]+data[i-W]+data[i+W]+data[i-slice]+data[i+slice])/8;
      }
    }
    for(let z=1;z<H-1;z++)for(let y=1;y<D-1;y++){
      const row=z*slice+y*W;
      for(let i=row+1;i<row+W-1;i++)if(!solid[i])data[i]=Math.round(flow[i]);
    }
  }
  const sky=new T.Data3DTexture(data,W,D,H);
  sky.format=T.RedFormat;sky.minFilter=sky.magFilter=T.LinearFilter;sky.needsUpdate=true;
  return {sky,panes};
}
