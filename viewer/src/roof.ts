import type { Batch } from './batch';
import { random } from './materials';
import type { Palette } from './materials';
import { wallRect } from './plan';
import type { Level } from './plan';

// The drawing gives the enclosed rectangle, but no section. The old wall
// datum stays the same; all heights above it follow this one roof section.
const pitch=.40,grade=Math.hypot(1,pitch);
export function vault(l:Level){
  const r=l.floor[0],ridge=(r.x+r.X)/2;
  const soffit=(x:number)=>l.clear+.145+pitch*Math.min(x-r.x,r.X-x);
  const bays=Math.round((r.Y-r.y)/.95);
  const rafters=Array.from({length:bays},(_,k)=>r.y+(r.Y-r.y)*(k+.5)/bays);
  const purlins=[r.x,r.X].map(edge=>{
    const x=(ridge+edge)/2;
    return {x,base:soffit(x)-.389};
  });
  return {r,ridge,soffit,rafters,purlins,ridgeBase:soffit(ridge)-.34};
}

function gables(b:Batch,l:Level,p:Palette){
  const {ridge,soffit}=vault(l);
  // Continue the gables, bedroom and stair partitions to the lining, not
  // just the perimeter. Neither the guards nor the glazing grow taller.
  for(const wall of l.walls){
    if(wall.guard||(wall.height??l.clear)<l.clear)continue;
    const {x,X,y,Y}=wallRect(wall,wall.lo,wall.hi);
    const cuts=x<ridge&&ridge<X?[x,ridge,X]:[x,X];
    for(const edge of [y,Y])for(let i=1;i<cuts.length;i++){
      const start=cuts[i-1],w=cuts[i]-start;
      b.surface(1,1,(u,v)=>{
        const a=start+w*u;
        return [a,edge,l.clear+v*(soffit(a)-l.clear+.01)];
      },p.plaster,w,soffit(start+w/2)-l.clear,edge===Y);
    }
    for(const edge of [x,X]){
      const h=soffit(edge)-l.clear+.01;
      b.surface(1,1,(u,v)=>[edge,y+(Y-y)*u,l.clear+h*v],p.plaster,Y-y,h,edge===x);
    }
  }
}

export function tiledVault(b:Batch,l:Level,p:Palette){
  const {r,ridge,soffit,rafters,purlins,ridgeBase}=vault(l);
  const y=r.y-.38,Y=r.Y+.38,length=Y-y,mid=(y+Y)/2;
  const tones=[p.firedClay,p.sunClay,p.firedClay,p.terracotta,p.firedClay,p.deepClay];
  const rng=random(329),clay=()=>tones[Math.floor(rng()*tones.length)];
  const count=Math.ceil(length/.226),span=length/count;
  gables(b,l,p);
  b.slope(ridge,y,ridgeBase+.17,ridge,Y,ridgeBase+.17,.244,.34,p.whiteTimber,.006);
  for(const {x,base} of purlins)b.slope(x,y,base+.115,x,Y,base+.115,.164,.23,p.whiteTimber,.005);

  // West is the lot line. The other three edges have a shallow overhang.
  for(const edge of [r.x,r.X+.36]){
    const dir=Math.sign(ridge-edge),run=Math.abs(edge-ridge),X=(u:number)=>edge+dir*u;
    const z=soffit(edge);
    const boards=Math.round(run*grade/.18),board=run/boards;
    b.surface(1,1,(u,v)=>{
      const x=X(u*run);
      return [x,y+v*length,soffit(x)+.012];
    },p.trim,run,length,dir>0);
    for(let i=0;i<boards;i++){
      const a=i*board+.002;
      b.surface(1,1,(u,v)=>{
        const x=X(a+u*(board-.004));
        return [x,y+v*length,soffit(x)];
      },p.whiteTimber,board*grade,length,dir>0,[a*grade,y]);
    }
    b.surface(1,1,(u,v)=>{
      const x=X(u*run);
      return [x,y+v*length,soffit(x)+.112];
    },p.deepClay,run,length,dir<0);
    for(const v of rafters){
      const a=X(.035),c=ridge-dir*.10;
      b.slope(a,v,soffit(a)-.078,c,v,soffit(c)-.078,.128,.172,p.whiteTimber,.006);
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
        b.surface(1,8,(u,v)=>{
          const x=X(start+step*u);
          return [x,v0+span*v,soffit(x)+.119+.019*(1-u)+profile(v)];
        },mat,step*grade,span,dir<0,[start*grade,v0]);
        b.surface(1,8,(u,v)=>{
          const x=X(start),roll=profile(v);
          return [x,v0+span*v,soffit(x)+.138+roll-(1-u)*(k?.021:.03+roll)];
        },mat,.025,span,dir<0,[start,v0]);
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
