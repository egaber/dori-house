import type { Batch } from './batch';
import { random } from './materials';
import type { Palette } from './materials';
import { mainServiceVoid,rect,wallRect } from './plan';
import type { Envelope } from './styleGeometry';
import type { Wall } from './plan';
import type { Level,Rect } from './plan';

const pitch=.40,grade=Math.hypot(1,pitch);
const rafterDepth=.172,rafterDrop=.078,rafterWidth=.128;
export function vault(l:Level){
  // Main dimensions the ridge independently of the walls. The rolled cap
  // rises 14 cm above the tile bed, which sits 11.9 cm above the lining.
  const r=l.main?{...l.floor[0],Y:Math.max(...l.floor.map(f=>f.Y))}:l.floor[0];
  const ridge=l.main?5.47:(r.x+r.X)/2;
  const peak=l.main?10.50-l.ffl-.119-.14:l.clear+.145+pitch*(ridge-r.x);
  const soffit=(x:number)=>peak-pitch*Math.abs(x-ridge);
  const overhang=l.main?.30:.38,eaves=l.main?[.50,11.24]:[r.x,r.X+.36];
  const bays=Math.round((r.Y-r.y)/.95);
  const rafters=Array.from({length:bays},(_,k)=>r.y+(r.Y-r.y)*(k+.5)/bays);
  const purlins=[r.x,r.X].map(edge=>{
    const x=(ridge+edge)/2;
    return {x,base:soffit(x)-.389};
  });
  function cabinetHeight({x,X,y,Y}:Rect){
    const beam=rafters.some(at=>at+rafterWidth/2>y&&at-rafterWidth/2<Y);
    const drop=beam?rafterDrop+rafterDepth/2*grade:0;
    let h=Math.min(l.clear,soffit(x)-drop,soffit(X)-drop);
    for(const p of purlins)if(x<p.x+.082&&X>p.x-.082)h=Math.min(h,p.base);
    return h;
  }
  return {r,ridge,soffit,grade,overhang,eaves,rafters,purlins,ridgeBase:soffit(ridge)-.34,cabinetHeight};
}

export function gable(b:Batch,p:Palette,{ridge,soffit}:ReturnType<typeof vault>,{x,X,y,Y}:Rect,base:number,wall?:Wall,skin?:Envelope){
  const cuts=x<ridge&&ridge<X?[x,ridge,X]:[x,X];
  const face=(u:number,v:number)=>wall&&skin?skin.side(wall,u,v):p.plaster;
  const height=(a:number)=>Math.max(0,soffit(a)-base+.01);
  for(const edge of [y,Y])for(let i=1;i<cuts.length;i++){
    const start=cuts[i-1],w=cuts[i]-start;
    b.surface(1,1,(u,v)=>{
      const a=start+w*u;
      return [a,edge,base+v*height(a)];
    },face(start+w/2,edge),w,height(start+w/2),edge===Y,(a,_,h)=>[a,h]);
  }
  for(const edge of [x,X]){
    const h=height(edge);
    if(h>0)b.surface(1,1,(u,v)=>[edge,y+(Y-y)*u,base+h*v],face(edge,(y+Y)/2),Y-y,h,edge===x,(_,a,h)=>[a,h]);
  }
}

export function tiledVault(b:Batch,l:Level,p:Palette,skin?:Envelope){
  const section=vault(l),{r,ridge,soffit,overhang,eaves,rafters,purlins,ridgeBase}=section;
  const y=r.y-overhang,Y=r.Y+overhang,length=Y-y,mid=(y+Y)/2;
  const tones=[p.firedClay,p.sunClay,p.firedClay,p.terracotta,p.firedClay,p.deepClay];
  const rng=random(329),clay=()=>tones[Math.floor(rng()*tones.length)];
  const count=Math.ceil(length/.226),span=length/count;
  // On Main the eaves are below the nominal ceiling. Its gables are built
  // with each wall solid so the lining also trims the tops of the walls.
  if(!l.main)for(const wall of l.walls){
    if(!wall.guard&&(wall.height??l.clear)>=l.clear)gable(b,p,section,wallRect(wall,wall.lo,wall.hi),l.clear,wall,skin);
  }
  b.slope(ridge,y,ridgeBase+.17,ridge,Y,ridgeBase+.17,.244,.34,p.whiteTimber,.006);
  for(const {x,base} of purlins)b.slope(x,y,base+.115,x,Y,base+.115,.164,.23,p.whiteTimber,.005);

  for(const edge of eaves){
    const dir=Math.sign(ridge-edge),run=Math.abs(edge-ridge),X=(u:number)=>edge+dir*u;
    const z=soffit(edge);
    // Plan distances from the eave. Trim the same opening out of the lining,
    // underlay, rafters and individual tile profiles, not just the floor.
    const v=mainServiceVoid,hole=l.main&&dir>0?rect(v.x-edge,v.y,v.X-edge,v.Y):undefined;
    function strips(a:number,c:number,lo=y,hi=Y){
      if(!hole||c<=hole.x||a>=hole.X||hi<=hole.y||lo>=hole.Y)return [rect(a,lo,c,hi)];
      const left=Math.max(a,hole.x),right=Math.min(c,hole.X);
      return [rect(a,lo,left,hi),rect(right,lo,c,hi),rect(left,lo,right,hole.y),rect(left,hole.Y,right,hi)]
        .filter(f=>f.X>f.x&&f.Y>f.y);
    }
    function plane(a:number,c:number,h:number,mat:Palette['trim'],reverse:boolean){
      for(const f of strips(a,c)){
        const width=f.X-f.x,depth=f.Y-f.y;
        b.surface(1,1,(u,v)=>{
          const x=X(f.x+u*width);
          return [x,f.y+v*depth,soffit(x)+h];
        },mat,width*grade,depth,reverse,[f.x*grade,f.y]);
      }
    }
    const boards=Math.round(run*grade/.18),board=run/boards;
    plane(0,run,.012,p.trim,dir>0);
    for(let i=0;i<boards;i++){
      const a=i*board+.002;
      plane(a,a+board-.004,0,p.whiteTimber,dir>0);
    }
    plane(0,run,.112,p.deepClay,dir<0);
    // The rafter ends are perpendicular to the slope, not vertical.
    const inset=rafterDepth/2*pitch/grade;
    for(const at of rafters){
      const spans=hole&&at+rafterWidth/2>hole.y&&at-rafterWidth/2<hole.Y?
        [[.035,hole.x-inset],[hole.X+inset,run-.10]]:[[.035,run-.10]];
      for(const [start,end] of spans){
        const a=X(start),c=X(end);
        b.slope(a,at,soffit(a)-rafterDrop,c,at,soffit(c)-rafterDrop,rafterWidth,rafterDepth,p.whiteTimber,.006);
      }
    }
    if(hole){
      for(const x of [v.x-.035,v.X+.035])b.box(x,(v.y+v.Y)/2,soffit(x)-.16,.07,v.Y-v.y,.36,p.whiteTimber);
      for(const at of [v.y-.035,v.Y+.035])b.slope(v.x,at,soffit(v.x)+.02,v.X,at,soffit(v.X)+.02,.07,.34,p.whiteTimber);
    }
    b.box(X(.022),mid,z-.157,.044,length,.29,p.whiteTimber);
    if(dir<0){
      b.box(edge+.05,mid,z+.016,.10,length,.075,p.gunmetal,.009);
      b.rod(edge+.10,y,z+.094,edge+.10,Y,z+.094,.012,p.bronze);
    }
    for(const end of [y+.033,Y-.033]){
      b.slope(X(.056),end,z+.001,ridge,end,soffit(ridge)-.021,.067,.292,p.whiteTimber,.005);
      b.slope(X(.027),end,z+.11,ridge,end,soffit(ridge)+.10,.078,.043,p.deepClay);
    }

    // Each curved pantile ends in its own rolled, overlapping nose. Keep
    // identical cross-sections between courses so the water channels line up.
    const courses=Math.ceil(run*grade/.36),step=run/courses;
    for(let k=0;k<courses;k++){
      const start=k*step;
      for(let j=0;j<count;j++){
        const v0=y+j*span,mat=clay();
        const profile=(v:number)=>.051*Math.sin(Math.PI*v)**3;
        for(const f of strips(start,start+step,v0,v0+span)){
          const width=f.X-f.x,depth=f.Y-f.y;
          b.surface(1,8,(u,v)=>{
            const a=f.x+width*u,x=X(a),at=f.y+depth*v;
            return [x,at,soffit(x)+.119+.019*(1-(a-start)/step)+profile((at-v0)/span)];
          },mat,width*grade,depth,dir<0,[f.x*grade,f.y]);
          if(f.x===start)b.surface(1,8,(u,v)=>{
            const x=X(start),at=f.y+depth*v,roll=profile((at-v0)/span);
            return [x,at,soffit(x)+.138+roll-(1-u)*(k?.021:.03+roll)];
          },mat,.025,depth,dir<0,[start,f.y]);
        }
      }
      for(const end of [y,Y]){
        const a=X(start+.021),c=X(start+step+.021);
        b.rod(a,end,soffit(a)+.128,c,end,soffit(c)+.128,.052,clay(),.038,12);
      }
    }
  }
  const caps=Math.ceil(length/.39),z=soffit(ridge)+.119;
  for(let j=0;j<caps;j++){
    const a=y+j*length/caps;
    b.rod(ridge,a-.018,z,ridge,a+length/caps+.018,z,.14,clay(),.123,24);
  }
}
