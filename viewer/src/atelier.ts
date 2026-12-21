import { Batch } from './batch';
import { hinged,wardrobeCase } from './cabinets';
import type { M,Point3 } from './batch';
import type { Palette } from './materials';
import type { Seat } from './designLibrary';
import { wardrobeHeight } from './plan';

const tau=2*Math.PI;
const sp=(t:number,e:number)=>Math.sign(t)*Math.pow(Math.abs(t),e);

// Superelliptic sewn panels: the stuffing crowns the faces and gathers at the welt.
export function cushion(b:Batch,x:number,y:number,base:number,w:number,d:number,h:number,m:M,lean=0,welt=false){
  const sample=(u:number,v:number):Point3=>{
    const a=u*tau,t=(v-.5)*Math.PI,ring=Math.pow(Math.max(.0000001,Math.cos(t)),.38);
    const z=sp(Math.sin(t),.48),xx=sp(Math.cos(a),.35)*ring,yy=sp(Math.sin(a),.35)*ring;
    const gather=.0045*Math.sin(13*a+.6)*Math.sin(3*t)*Math.exp(-6*Math.abs(z));
    return [x+xx*(w/2+gather),y+yy*(d/2+gather)+z*lean,base+(z+1)*h/2+.009*(1-xx*xx)*(1-yy*yy)*z];
  };
  b.surface(48,18,sample,m,2*(w+d),h*2);
  if(welt)b.tube(Array.from({length:48},(_,k)=>sample(k/48,.48)),.0035,m,true,64);
}
function throwOver(b:Batch,w:number,d:number,p:Palette){
  // Follow the seat crown, bend around the front edge, then fall under gravity.
  const fn=(u:number,v:number):Point3=>{
    const t=u-.5,fold=Math.sin(u*19+.65*Math.sin(v*4)),hem=.012*Math.sin(9*u+.4);
    const a=Math.min(1,Math.max(0,(v-.57)/.18))*Math.PI*.5;
    return [w*.22+t*.41+.012*Math.sin(v*5),d*(.18-.592*Math.min(v/.57,1))-(d*.09+.031)*Math.sin(a)-.010*v+.008*fold,
      .521+.014*fold+.009*Math.cos(8*v+u)-.085*(1-Math.cos(a))-.24*Math.max(0,(v-.75)/.25)+hem*v];
  };
  b.surface(22,28,fn,p.throwFlax,.43,.89,true);
  for(let k=0;k<23;k++){const [x,y,z]=fn(k/22,1);b.rod(x,y,z,x+.006*Math.sin(k),y-.003,z-.037-.008*Math.cos(k),.0019,p.rush,.0012,4);}
}
export function linenSofa(b:Batch,w:number,d:number,p:Palette,seats:2|3=2,profile?:Seat['sofa']){
  const white=p.whiteLinen,arm=.145;
  if(profile==='bench'){
    const oak=p.walnut;
    b.box(0,0,.206,w-.09,d-.04,.075,oak,.013);
    for(const sign of [-1,1]){
      const x=sign*(w/2-.052);
      for(const end of [-1,1])b.rod(x,end*d*.42,.003,x*.961,end*d*.36,.612,.023,oak,.035,14);
      b.box(x*.961,0,.588,.087,d-.035,.047,oak,.019);
      b.box(x*.961,d*.38,.32,.052,.08,.414,oak,.012);
    }
    b.box(0,d*.414,.41,w-.14,.046,.294,oak,.015);
    cushion(b,0,-.016,.278,w-.244,d-.036,.203,white,0,true);
    for(const sign of [-1,1])
      cushion(b,sign*(w-.246)/4,d*.265,.438,(w-.255)/2,d*.256,.375,white,.041,true);
    return;
  }
  if(profile==='modular'){
    const span=w/seats;
    b.box(0,0,.026,w-.22,d-.19,.098,p.black,.022);
    for(let j=0;j<seats;j++){
      const x=(j-(seats-1)/2)*span;
      cushion(b,x,0,.081,span-.007,d-.012,.372,white);
      cushion(b,x,d*.321,.362,span-.008,d*.334,.374,white,.014,true);
    }
    for(const sign of [-1,1])cushion(b,sign*(w/2-.117),-d*.165,.369,.219,d*.64,.217,white);
    return;
  }
  b.box(0,.01,.038,w-.25,d-.17,.13,p.oak,.048);
  cushion(b,0,0,.108,w-.014,d-.008,.235,white);
  cushion(b,0,d*.366,.247,w-.075,d*.25,.53,white,.025);
  const bay=(w-2*arm-.024)/seats;
  for(let j=0;j<seats;j++){
    const x=(j-(seats-1)/2)*bay;
    cushion(b,x,-d*.074,.295,bay-.004,d*.80,.195,white,0,true);
    cushion(b,x,d*.268,.437,bay-.016,d*.273,.41,white,.050,true);
  }
  for(const s of [-1,1])cushion(b,s*(w/2-arm*.51),-.008,.189,arm,d-.025,.428,white,.008,true);
  b.at(-w*.325,d*.078,.464,-13,()=>cushion(b,0,0,0,.385,.17,.34,p.ivory,.05,true));
  b.at(-w*.19,d*.064,.469,6,()=>cushion(b,0,0,0,.32,.13,.245,p.throwFlax,.028,true));
  throwOver(b,w,d,p);
}
export function caneChair(b:Batch,w:number,d:number,p:Palette,stool=false,highBack=true){
  const seat=stool?.67:highBack?.39:.44,depth=d*.83,front=-d*.35,rear=d*.30;
  for(const sx of [-1,1])for(const sy of [-1,1])
    b.rod(sx*w*.435,sy*d*.435,.012,sx*w*.378,sy*d*.325,seat-.006,stool?.019:.025,p.ash,stool?.026:.034,12);
  b.box(0,-d*.035,seat-.064,w*.88,depth,.081,p.oak,.034);
  cushion(b,0,-d*.04,seat-.006,w*.87,depth,highBack?.103:.060,highBack?p.whiteLinen:p.oat,0,highBack);
  const back=highBack?.448:stool?.174:.267;
  const frame=(u:number,v:number):Point3=>{
    const a=(u-.5)*Math.PI*1.07;
    return [w*.46*Math.sin(a),rear*Math.cos(a)-d*.010+v*d*.046,
      seat+.072+v*back*(.57+.43*Math.cos(a))];
  };
  b.surface(32,5,frame,p.cane,w*1.30,back,true);
  for(const v of [0,1])b.tube(Array.from({length:23},(_,j)=>frame(j/22,v)),highBack?.022:.015,p.ash);
  for(const u of [0,1]){const a=frame(u,0),z=frame(u,1);b.rod(...a,...z,.017,p.ash);b.rod(a[0],front,seat-.032,...a,.018,p.oak);}
  if(stool)b.rod(-w*.384,front,.26,w*.384,front,.26,.012,p.bronze);
}
export function closedCloset(b:Batch,w:number,d:number,ceil:number,p:Pick<Palette,'lacquer'|'edge'|'bronze'>){
  const height=wardrobeHeight(ceil),top=.029,kick=.067,gap=.0045,n=Math.max(1,Math.round((w-.032)/.55)),bay=(w-.032)/n;
  b.box(0,.009,0,w-.026,d-.056,kick,p.lacquer);
  wardrobeCase(b,w,d,height,p.lacquer,p.edge);
  const split=Math.min(height-top,2.27);
  for(let j=0;j<n;j++){
    const x=(j-(n-1)/2)*bay,hand=j%2?-1:1;
    for(const [a,z] of [[kick,split],[split,height-top]]){
      if(z-a<=.055)continue;
      hinged(b,x,-d/2,bay,hand,(leaf,u)=>{
        leaf.box(u,.012,a+gap*.5,bay-gap,.025,z-a-gap,p.lacquer,.002);
        if(a!==kick)return;
        const px=u+hand*(bay*.5-.043);
        leaf.rod(px,-.022,.979,px,-.022,1.197,.0065,p.bronze,.0065,10);
        for(const h of [.988,1.187])leaf.rod(px,0,h,px,-.022,h,.007,p.bronze);
      });
    }
  }
  b.box(0,-d/2+.011,height-top,w,.025,top,p.lacquer);
}
