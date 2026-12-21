import { Batch } from './batch';
import { drawer } from './cabinets';
import type { M,Point3 } from './batch';
import type { FittedKitchen } from './plan';
import { frontBody,hobZones,islandSeats,tallBay,wallFit } from './gardenDesign';
import { refrigerator,pantry } from './eastKitchen';
import type { Island,KitchenRun } from './gardenDesign';
import type { Palette } from './materials';
import { counterStool } from './seating';
import type { Profile } from './designLibrary';

export const top=.91,slab=.023;
const plinth=.085,lintel=1.99,fascia=.145,tau=2*Math.PI;
export interface CabinetDetail {profile?:Profile;tableware?:Palette['sage'];insert?:M}

// All details are in the panel's local batch, including the ones attached to drawers.
export function cabinetTrim(b:Batch,x:number,y:number,z:number,w:number,h:number,m:M,{profile,insert}:CabinetDetail){
  if(!profile||profile==='slab'||w<.08||h<.1)return;
  if(profile==='reeded'){
    const ribs=Math.max(3,Math.round(w/.032));
    b.surface(ribs*6,1,(u,v)=>[x+(u-.5)*(w-.005),y-.003+.0037*Math.cos(u*ribs*tau),z+.002+(h-.004)*v],m,w,h,false,[x-w/2,z]);
    return;
  }
  const t=Math.min(w/4,h/4,profile==='slim'||profile==='glazed'?.019:.056);
  if(profile==='cane'&&insert)b.box(x,y-.001,z+t,w-2*t,.003,h-2*t,insert);
  for(const sign of [-1,1]){
    b.box(x+sign*(w-t)/2,y-.003,z,t,.009,h,m,.0016);
    b.box(x,y-.003,sign<0?z:z+h-t,w-2*t,.009,t,m,.0016);
  }
}

function grip(b:Batch,x:number,y:number,z:number,length:number,p:Palette,out=-1){
  for(const s of [-1,1])b.rod(x+s*length*.46,y,z,x+s*length*.46,y+out*.019,z,.005,p.brass);
  b.box(x,y+out*.020,z-.004,length,.012,.011,p.brass,.003);
}
function fronts(b:Batch,x:number,face:number,w:number,low:number,high:number,lines:number[],m:M,p:Palette&CabinetDetail,space=0,out=-1){
  const breaks=[low,...lines,high];
  const depth=Math.min(.50,Math.floor((space-.03)*100)/100);
  for(let j=1;j<breaks.length;j++){
    const a=breaks[j-1],z=breaks[j];
    const panel=(batch:Batch)=>{
      batch.box(0,.010,a+.003,w-.005,.020,z-a-.006,m,.002);
      cabinetTrim(batch,0,0,a+.004,w-.007,z-a-.008,m,p);
      if(z-a>.12)grip(batch,0,-.003,z-.046,Math.min(.24,w*.42),p);
    };
    if(lines.length&&depth>0)drawer(b,x,face,out,w,a,z,depth,p.oak,panel);
    else b.at(x,face,0,0,()=>panel(b));
  }
}
export function islandDrawers(b:Batch,x:number,back:number,w:number,low:number,high:number,lines:number[],front:number,overWine:boolean,p:Palette){
  // Leave space for the display shelves or the deeper wine cooler on the other face.
  const divider=front+(overWine?.298:.205);
  b.box(x,divider+.007,low,w,.014,high-low,p.brushedOak);
  fronts(b,x,back,w,low,high,lines,p.brushedOak,p,back-divider-.014,1);
}
const doorCount=(w:number)=>Math.max(1,Math.round(w/.56));
function topCupboards(b:Batch,left:number,right:number,d:number,z:number,h:number,m:M,p:Pick<Palette,'edge'|'brass'|'walnut'>&CabinetDetail,n=doorCount(right-left),front:'knobs'|'plain'|'lift-up'='knobs'){
  const w=right-left,dw=w/n,f=-d/2,lift=front==='lift-up';
  b.box((left+right)/2,.010,z,w,d-.020,h,lift?p.walnut:p.edge);
  for(let j=0;j<n;j++){
    const x=left+(j+.50)*dw;
    // Cut the lift-ups from one sheet with the grain running across the joints.
    b.box(x,f+.008,z+.003,dw-.005,.018,h-.006,m,.002,lift?(X,_,Z)=>[Z,X]:undefined);
    cabinetTrim(b,x,f-.001,z+.004,dw-.007,h-.008,m,p);
    if(front==='knobs')b.ball(x+(j%2?-1:1)*(dw/2-.046),f-.017,z+.055,.032,.033,.032,p.brass,16);
  }
}
type UpperFinishes=Pick<Palette,'sage'|'edge'|'brass'|'brushedOak'|'walnut'|'glow'|'white'|'porcelain'|'leaf'|'leafLight'|'leafDark'>;
export function trailingPlant(b:Batch,x:number,p:UpperFinishes){
  const greens=[p.leaf,p.leafLight,p.leafDark],y=.108;
  function pothosLeaf(X:number,Y:number,Z:number,a:number,length:number,rise:number,m:M){
    const dx=Math.cos(a),dy=Math.sin(a);
    const blade=(u:number,v:number):Point3=>{
      const curve=Math.sin(Math.PI*u**.65),side=(v-.5)*.062*curve,along=length*u;
      return [X+dx*along-dy*side,Y+dy*along+dx*side,Z+rise*u+.018*curve-.35*Math.abs(side)];
    };
    b.surface(6,2,blade,m);
    b.surface(6,2,blade,m,1,1,true);
  }
  b.turned(x,y,0,[[.001,0],[.052,0],[.055,.009],[.066,.014],[.079,.115],[.079,.127],[.073,.129],[.069,.11]],p.porcelain,28);
  b.cyl(x,y,.112,.070,.069,.005,p.walnut,24);
  for(let j=0;j<15;j++){
    const a=j*2.4,r=.041+.009*(j%3),X=x+r*Math.cos(a),Y=y+r*Math.sin(a),z=.164+.024*(j%4);
    b.rod(x,y,.116,X,Y,z,.002,p.leafDark,.0015,5);
    pothosLeaf(X,Y,z,a,.065,.048*Math.cos(j),greens[j%3]);
  }
  // The shelf lip is y=0. Bend each stem out past it before letting it fall.
  for(const [k,count] of [8,11,6].entries()){
    const dx=(k-1)*.070,stem:Point3[]=[[x,y,.116],[x+dx*.65,.058,.177],[x+dx,.006,.155]];
    for(let j=0;j<count;j++){
      const X=x+dx+.014*Math.sin(j+k),Y=-.038-.012*Math.cos(j+k*1.7),z=.125-j*.037;
      stem.push([X,Y,z]);
      const a=-Math.PI/2+(j%2?1:-1)*(.78+.30*Math.sin(j*2.4+k));
      pothosLeaf(X,Y,z,a,.046,-.059+.009*Math.cos(j),greens[(j+k)%3]);
    }
    b.tube(stem,.0023,p.leafDark);
  }
}
function oakCubby(b:Batch,w:number,d:number,h:number,p:UpperFinishes){
  const t=.018,split=w*.40,shelf=(h-t)/2,mid=split/2+t/4,oak=p.brushedOak;
  b.box(w/2,d-t/2,0,w,t,h,oak);
  b.box(w/2,(d-t)/2,h-t,w,d-t,t,oak);
  for(const x of [t/2,split,w-t/2])b.box(x,(d-t)/2,0,t,d-t,h-t,oak);
  b.box(mid,(d-t)/2,shelf-t/2,split-1.5*t,d-t,t,oak,.002);
  cup(b,mid-.009,.096,shelf+t/2,1,p);
  for(let j=0;j<3;j++)b.turned(mid,.112,j*.017,[[.001,0],[.043,0],[.067,.028],[.075,.053],[.071,.053],[.062,.029],[.039,.006],[.001,.006]],p.porcelain);
  trailingPlant(b,(w+split)/2,p);
}
type SinkFinishes=UpperFinishes&Pick<Palette,'smokedGlass'|'litOak'>&CabinetDetail;
function glazedUppers(b:Batch,left:number,right:number,d:number,h:number,n:number,p:SinkFinishes){
  const w=right-left,mid=(left+right)/2,bay=w/n,face=-d/2;
  b.box(mid,d/2-.009,0,w,.018,h,p.sage);
  for(const x of [left+.009,right-.009])b.box(x,0,0,.018,d,h,p.brushedOak);
  for(let j=0;j<=4;j++){
    const z=j*(h-.016)/4;
    b.box(mid,.002,z,w-.036,d-.046,.016,p.litOak,.002);
    if(j===4)b.box(mid,face+.055,z-.006,w-.048,.008,.006,p.glow);
    else for(let k=0;k<n;k++){
      const x=left+(k+.5)*bay;
      if((j+k)%3===0){
        for(let a=0;a<4;a++)b.turned(x,-.025,z+.016+.022*a,[[0,0],[.052,0],[.09,.026],[.09,.033],[.05,.008],[0,.008]],p.porcelain,20);
      }else{
        const count=Math.max(1,Math.floor((bay-.04)/.128));
        for(let a=0;a<count;a++)cup(b,x+(a-(count-1)/2)*.128,-.052,z+.016,1.15,p,j%2?p.porcelain:p.brass);
      }
    }
  }
  for(let j=0;j<n;j++){
    const x=left+(j+.5)*bay;
    b.box(x,face+.002,.016,bay-.031,.006,h-.032,p.smokedGlass);
    cabinetTrim(b,x,face,.002,bay-.004,h-.004,p.brushedOak,p);
    b.ball(x+(j%2?-1:1)*(bay/2-.015),face-.019,.148,.025,.026,.025,p.brass);
  }
}
export function sinkUppers(b:Batch,left:number,right:number,d:number,ceil:number,p:SinkFinishes,framed=false){
  const w=right-left,x=(left+right)/2,depth=.334,cy=(d-depth)/2,face=cy-depth/2;
  const base=1.58,head=ceil-.025,n=Math.max(3,doorCount(w)),bay=w/n;
  const upper=framed?d:depth+.080,center=(d-upper)/2,f=center-upper/2;
  b.box(x,center+.014,head-fascia,w,upper-.028,fascia,p.sage);
  b.box(x,center+.002,head,w,upper-.004,ceil-head,p.sage);
  grille(b,framed?x:right-bay,f+.017,head,2*bay-.060,p);
  if(p.profile==='glazed')b.at(0,cy,base,0,()=>glazedUppers(b,left,right,depth,head-fascia-base,n,p));
  else{
    b.at(0,center,0,0,()=>topCupboards(b,left,right,upper,lintel,head-fascia-lintel,p.sage,p,n,'plain'));
    b.at(0,cy,0,0,()=>topCupboards(b,left,framed?right:right-bay,depth,base,lintel-base,p.brushedOak,p,framed?n:n-1,'lift-up'));
    if(!framed)b.at(right-bay,face,base,0,()=>oakCubby(b,bay,depth,lintel-base,p));
  }
  b.box(x,cy,base-.016,w,depth,.016,p.brushedOak);
  b.box(x,cy-depth*.32,base-.020,w-.060,.010,.004,p.glow);
}
function grille(b:Batch,x:number,y:number,head:number,w:number,p:Pick<Palette,'white'|'edge'>){
  const z=head-.124;
  b.box(x,y+.011,z-.012,w+.026,.012,.106,p.white,.003);
  b.box(x,y,z,w,.010,.082,p.edge);
  for(let k=0;k<4;k++)b.box(x,y-.008,z+.011+k*.019,w-.016,.008,.008,p.white);
  for(let k=1;k<Math.ceil(w/.33);k++)b.box(x-w/2+w*k/Math.ceil(w/.33),y-.009,z+.009,.008,.009,.063,p.white);
}
function oven(b:Batch,x:number,y:number,z:number,w:number,h:number,p:Palette){
  b.box(x,y+.282,z,w,.016,h,p.coal);
  for(const s of [-1,1])b.box(x+s*(w/2-.018),y+.136,z,.036,.29,h,p.gunmetal,.004);
  b.box(x,y+.136,z,w,.29,.045,p.gunmetal,.005);b.box(x,y+.136,z+h-.120,w,.29,.120,p.black,.005);
  for(let j=0;j<2;j++){
    const Z=z+.080+j*.087;b.box(x,y+.043,Z,w-.095,.010,.008,p.chrome,.003);
    for(let k=-4;k<=4;k++)b.rod(x+k*w*.092,y+.046,Z,x+k*w*.092,y+.264,Z,.0025,p.steel,.0025,6);
  }
  b.box(x,y-.012,z+.042,w-.045,.006,h-.160,p.smokedGlass);
  b.box(x,y-.010,z+h-.095,w-.026,.006,.081,p.black);
  for(const side of [-1,1])b.rod(x+side*w*.338,y-.011,z+h-.055,x+side*w*.338,y-.027,z+h-.055,.018,p.steel,.020,20);
  b.box(x,y-.016,z+h-.065,.094,.005,.028,p.screen);
  for(let j=0;j<3;j++)b.box(x+(j-1)*.015,y-.020,z+h-.057,.006,.002,.006,p.chalk);
  grip(b,x,y-.016,z+h-.125,w*.80,p);
}
export function cup(b:Batch,x:number,y:number,z:number,scale:number,p:Pick<Palette,'porcelain'>,m:M=p.porcelain){
  b.turned(x,y,z,[[.001,0],[.030,0],[.035,.007],[.041,.070],[.040,.077],[.035,.078],[.031,.057],[.022,.013]].map(([r,h])=>[r*scale,h*scale]),m,24);
  b.tube([[x+.034*scale,y,z+.059*scale],[x+.059*scale,y,z+.059*scale],[x+.061*scale,y,z+.034*scale],[x+.036*scale,y,z+.026*scale]],.0048*scale,m,false,9);
}
function espresso(b:Batch,x:number,y:number,z:number,p:Palette){
  b.at(x,y,z,0,()=>{
    b.box(0,0,0,.307,.277,.032,p.gunmetal,.012);
    b.box(0,.072,.032,.285,.122,.302,p.black,.013);
    b.box(0,.009,.258,.302,.238,.101,p.gunmetal,.017);
    b.box(0,-.112,.276,.264,.012,.052,p.screen,.004);
    for(let i=0;i<3;i++)b.cyl((i-1)*.065,.017,.36,.011,.011,.005,p.steel,16);
    b.cyl(-.041,-.055,.221,.042,.034,.038,p.chrome,24);
    b.rod(-.037,-.065,.232,.050,-.157,.23,.010,p.black,.014);
    b.tube([[.113,.016,.255],[.126,-.021,.18],[.122,-.077,.104]],.006,p.chrome);
    b.box(0,-.057,.032,.236,.127,.011,p.steel,.004);
    for(let j=0;j<9;j++)b.box((j-4)*.022,-.061,.043,.004,.089,.002,p.coal);
    cup(b,-.043,-.063,.045,.78,p);
  });
}
function herb(b:Batch,x:number,y:number,z:number,p:Palette){
  b.cyl(x,y,z,.082,.065,.132,p.coal,28);
  for(let k=0;k<7;k++){
    const a=k*2.39,X=x+.061*Math.cos(a),Y=y+.061*Math.sin(a),h=.25+.038*Math.cos(k);
    b.rod(x,y,z+.119,X,Y,z+h,.0023,p.bark,.0017,5);
    for(let j=0;j<3;j++)for(const s of [-1,1]){
      const t=.52+j*.19;b.leaf(x+(X-x)*t,y+(Y-y)*t,z+.119+(h-.119)*t,a+s*1.35,.065,.036,.034,j===1?p.leafLight:p.leaf);
    }
  }
}
export function induction(b:Batch,x:number,y:number,z:number,w:number,p:Palette,extraction:boolean,d=.43){
  b.box(x,y,z,w,d,.009,p.screen,.004);
  for(const {x:X,y:Y,rad} of hobZones({x,y,w,d})){
    for(let arc=0;arc<4;arc++){
      const pts:Point3[]=Array.from({length:7},(_,k)=>{const a=arc*Math.PI/2+.11+k*.208;return [X+rad*Math.cos(a),Y+rad*Math.sin(a),z+.0095];});
      b.tube(pts,d>.45?.0015:.0010,p.steel,false,7);
    }
  }
  if(extraction){
    b.box(x,y,z+.010,.055,.267,.004,p.black,.002);
    for(let j=0;j<12;j++)b.box(x,y+(j-5.5)*.020,z+.014,.044,.004,.002,p.gunmetal);
  }
  for(let k=0;k<5;k++)b.box(x+(k-2)*.021,y-d/2+.022,z+.0095,.008,.002,.001,p.trim);
}
export function sinkSlab(b:Batch,left:number,right:number,d:number,sx:number,sw:number,m:M,p:Pick<Palette,'steel'|'chrome'>,mixer:M=p.chrome){
  const sy=-.012,sd=Math.min(.382,d-.19),x0=sx-sw/2,x1=sx+sw/2,y0=sy-sd/2,y1=sy+sd/2;
  const cut=(a:number,A:number,q:number,Q:number)=>b.box((a+A)/2,(q+Q)/2,top-slab,A-a,Q-q,slab,m);
  cut(left,x0,-d/2,d/2);cut(x1,right,-d/2,d/2);cut(x0,x1,-d/2,y0);cut(x0,x1,y1,d/2);
  const well=.163;
  b.box(sx,sy,top-slab-well,sw,sd,.008,p.steel);
  for(const s of [-1,1]){
    b.box(sx+s*(sw/2-.004),sy,top-slab-well,.008,sd,well,p.steel);
    b.box(sx,sy+s*(sd/2-.004),top-slab-well,sw,.008,well,p.steel);
  }
  b.cyl(sx,sy+.048,top-slab-well+.008,.026,.026,.002,p.chrome,24);
  const f=y1+.040;
  if(mixer!==p.chrome){
    b.cyl(sx,f,top,.033,.035,.008,mixer,32);
    b.cyl(sx,f,top+.008,.022,.023,.109,mixer,32);
    b.cyl(sx,f,top+.117,.018,.020,.012,mixer,32);
    b.tube([[sx,f,top+.121],[sx,f,top+.287],[sx,f-.031,top+.36],[sx,f-.098,top+.385],[sx,f-.167,top+.36],[sx,f-.199,top+.29]],.016,mixer,false,36);
    b.cyl(sx,f-.199,top+.219,.020,.019,.075,mixer,32);
    b.cyl(sx,f-.199,top+.216,.017,.017,.004,p.steel,24);
    b.rod(sx+.015,f,top+.072,sx+.053,f,top+.072,.018,mixer,.018,24);
    b.rod(sx+.044,f,top+.084,sx+.044,f-.028,top+.159,.0055,mixer);
  }else{
    b.cyl(sx,f,top,.025,.029,.048,p.steel,20);
    b.tube([[sx,f,top+.033],[sx,f,top+.212],[sx,f-.013,top+.275],[sx,f-.065,top+.305],[sx,f-.133,top+.285],[sx,f-.154,top+.228]],.012,p.chrome,false,30);
    b.cyl(sx,f-.154,top+.203,.016,.015,.029,p.chrome,20);
    b.rod(sx+.015,f,top+.050,sx+.076,f-.019,top+.089,.006,p.chrome);
  }
}
function baseCase(b:Batch,l:number,r:number,d:number,p:Palette,shell:M){
  const w=r-l,x=(r+l)/2;
  b.box(x,.018,0,w-.032,d-.072,plinth,p.coal);
  b.box(x,0,plinth,w,d-.035,.018,shell);
  b.box(x,d/2-.012,plinth+.018,w,.022,top-slab-plinth-.018,shell);
  for(const s of [-1,1])b.box(x+s*(w/2-.009),.013,plinth,.018,d-.026,top-slab-plinth,shell);
  b.box(x,-d/2+.041,top-slab-.031,w,.064,.031,p.coal);
}
function coffeeBay(b:Batch,left:number,w:number,d:number,h:number,p:Palette&CabinetDetail){
  const x=left+w/2,right=left+w,f=-d/2;
  baseCase(b,left,right,d,p,p.sage);
  fronts(b,x,f+.004,w-.025,plinth,top-slab,[.344,.604],p.sage,p,d-.028);
  b.box(x,0,top-slab,w,d,slab,p.paleQuartz);
  b.box(x,d/2-.015,top,w,.030,lintel-top,p.brushedOak);
  for(let k=1;k<6;k++)b.box(left+w*k/6,d/2-.031,top+.001,.002,.003,lintel-top-.002,p.oak);
  for(const s of [-1,1])b.box(x+s*(w/2-.011),0,top,.022,d,lintel-top,p.brushedOak);
  b.box(x,.056,1.565,w-.044,d-.127,.023,p.brushedOak,.003);
  b.box(x,.05,lintel-.030,w-.025,d-.098,.030,p.brushedOak);
  b.box(x,-d*.20,lintel-.034,w-.070,.010,.004,p.glow);
  espresso(b,x+w*.215,-.004,top,p);herb(b,x-w*.32,.037,top,p);
  for(let j=0;j<3;j++)cup(b,left+.15+j*.156,.082,1.589,1.02,p,j===1?p.tableware??p.sage:p.chalk);
  for(let j=0;j<3;j++)b.cyl(right-.178,.070,1.589+j*.014,.084,.063,.016,p.porcelain,28);
  topCupboards(b,left,right,d,lintel,h-lintel,p.sage,p);
}
export function tower(b:Batch,w:number,d:number,ceil:number,p:Palette,fridge:boolean){
  const h=ceil-.025,f=-d/2;
  if(fridge)b.box(0,0,.055,w,d-.06,h-.055,p.sage);
  else {
    b.box(0,d/2-.012,.055,w,.024,h-.055,p.sage);
    for(const s of [-1,1])b.box(s*(w/2-.008),.013,.055,.016,d-.026,h-.055,p.sage);
  }
  b.box(0,0,0,w-.035,d-.085,.066,p.coal);
  if(fridge){
    const head=2.04;
    for(const s of [-1,1]){
      const x=s*(w-.027)/4;
      b.box(x,f+.003,.676,(w-.027)/2-.004,.043,head-.678,p.gunmetal,.008);
      b.box(s*.018,f-.025,1.02,.010,.027,.79,p.black,.004);
    }
    b.box(0,f+.005,.095,w-.024,.042,.576,p.gunmetal,.007);
    b.box(0,f-.018,.607,w*.67,.016,.015,p.black,.004);
    b.box(-w*.26,f-.023,1.05,w*.22,.013,.235,p.black,.005);
    b.box(-w*.26,f-.031,1.06,w*.189,.007,.157,p.screen);
    b.box(-w*.26,f-.040,1.055,w*.21,.031,.009,p.steel);
    topCupboards(b,-w/2,w/2,d,head+.006,h-fascia-head-.006,p.sage,p);
  }else{
    fronts(b,0,f+.005,w-.014,.080,.667,[.373],p.sage,p,d-.029);
    oven(b,0,f-.002,.671,w-.027,.595,p);oven(b,0,f-.002,1.273,w-.027,.407,p);
    topCupboards(b,-w/2,w/2,d,1.688,h-fascia-1.688,p.sage,p);
  }
  b.box(0,f+.014,h-fascia,w,.027,fascia,p.sage);grille(b,0,f-.009,h,w-.045,p);
}
export function tallCabinets(b:Batch,d:number,ceil:number,p:Palette){
  const h=ceil-.025,head=2.046,f=-d/2,w=refrigerator+2*pantry,back=.012,side=.018;
  b.disc(0,0,.01,w+.13,d+.16,p.shadow);
  // Recess the cases so the oak ends and window-facing back have their own surfaces.
  b.box(0,(d-back)/2,plinth,w-2*side,back,h-plinth,p.brushedOak);
  b.at(0,-back/2,0,0,()=>{
    tower(b,refrigerator,d-back,ceil,p,true);
    for(const hand of [-1,1]){
      const x=hand*(refrigerator+pantry-side)/2,r=(pantry-side)/2;
      topCupboards(b,x-r,x+r,d-back,plinth,head-plinth,p.sage,p,1,'plain');
      topCupboards(b,x-r,x+r,d-back,head,h-head,p.sage,p,1,'plain');
    }
  });
  for(const hand of [-1,1]){
    const x=hand*(refrigerator+pantry)/2;
    b.box(x,.018,0,pantry-.01,d-.08,plinth,p.coal);
    b.box(hand*(w-side)/2,0,plinth,side,d,h-plinth,p.brushedOak,.002);
    const pull=x-hand*(pantry/2-.042);
    for(const z of [.90,1.32])b.rod(pull,f,z,pull,f-.03,z,.006,p.brass);
    b.box(pull,f-.03,.88,.014,.016,.46,p.brass,.004);
  }
}
function sinkNiche(b:Batch,i:KitchenRun,ceil:number,p:Palette){
  const {l,r,workLeft:left,workRight:right,sinkX,sinkW}=wallFit(i,false);
  const {d,w}=i,f=-d/2,span=right-left,head=ceil-.025;
  // The stair is behind the cabinetry, not a backing wall for the recess.
  b.box(0,d/2+.009,0,w,.018,ceil,p.sage);
  b.box(0,.005,head,w,d-.01,ceil-head,p.sage);
  if(i.integratedFridge)b.at(l+tallBay,0,0,0,()=>tower(b,2*tallBay,d,ceil,p,true));
  for(const x of [l+tallBay/2,left-tallBay/2,right+tallBay/2,r-tallBay/2]){
    if(i.integratedFridge&&x<left)continue;
    if(x===right+tallBay/2){
      b.at(x,0,0,0,()=>tower(b,tallBay,d,ceil,p,false));
    }else{
      b.box(x,.02,0,tallBay-.006,d-.06,plinth,p.coal);
      for(const [low,high] of [[plinth,lintel],[lintel,head]])
        topCupboards(b,x-tallBay/2,x+tallBay/2,d,low,high-low,p.sage,p,1,'plain');
      const handle=x+(Math.abs(x)>w/2-tallBay?-Math.sign(x):Math.sign(x))*(tallBay/2-.04);
      b.box(handle,f-.005,.91,.012,.015,.32,p.bronze,.004);
    }
  }
  baseCase(b,left,right,d,p,p.sage);
  const mid=sinkW+.074,side=(span-mid)/2;
  fronts(b,0,f+.004,mid,plinth,top-slab,[],p.sage,p);
  for(const hand of [-1,1]){
    fronts(b,hand*(mid+side)/2,f+.004,side,plinth,top-slab,hand<0?[.35,.62]:[],p.sage,p,d-.028);
    b.box(hand*(span/2-.008),.004,top,.016,d-.008,lintel-top,p.brushedOak);
    b.box(hand*(w/2-.008),.011,plinth,.016,d-.022,head-plinth,p.sage);
  }
  sinkSlab(b,left,right,d,sinkX,sinkW,p.paleQuartz,p,p.gold);
  b.box(0,d/2-.013,top,span-.032,.026,1.565-top,p.paleQuartz);
  sinkUppers(b,left,right,d,ceil,p,true);
  herb(b,left+.185,.074,top,p);
  for(let j=0;j<3;j++)b.cyl(right-.18,.078,top+j*.014,.089,.071,.016,p.chalk,32);
}
export function wallRun(b:Batch,i:KitchenRun,ceil:number,p:Palette,garden:boolean,swap=false){
  if(i.fit==='sink-niche')return sinkNiche(b,i,ceil,p);
  const {w,d,fit}=i,{l,r,workLeft,sinkX,sinkW,hob}=wallFit(i,garden),h=ceil-.025,f=-d/2;
  const tall=fit==='appliance-wall',small=fit==='window-run';
  const doors=p.sage,worktop=p.paleQuartz;
  if(fit==='return'){
    baseCase(b,l,r,d,p,doors);
    b.box(0,0,top-slab,w,d,slab,worktop,.004);
    const n=4,span=(w-.62)/n;
    for(let j=0;j<n;j++)fronts(b,l+(j+.5)*span,f+.005,span,plinth,top-slab,[.354,.643],doors,p,d-.029);
    herb(b,l+.24,.08,top,p);
    return;
  }
  if(tall){
    b.at(l+.335+(swap?1.19:0),0,0,0,()=>tower(b,.67,d,ceil,p,false));
    coffeeBay(b,l+.675-(swap?1.475:0),1.19,d,h,p);
  }
  baseCase(b,workLeft,r,d,p,doors);sinkSlab(b,workLeft,r,d,sinkX,sinkW,worktop,p,garden?p.gold:p.chrome);
  const n=Math.max(3,Math.round((r-workLeft)/.685)),mw=(r-workLeft-.038)/n;
  for(let j=0;j<n;j++){
    const x=workLeft+.019+(j+.5)*mw;
    if(!tall&&j===n-1){
      oven(b,x,f+.002,.183,mw-.009,.597,p);
      b.box(x,f+.009,.080,mw-.009,.023,.099,doors);b.box(x,f+.009,.784,mw-.009,.023,top-slab-.784,doors);
    }else if(!tall&&j===0){
      fronts(b,x,f+.005,mw,.156,top-slab,[],doors,p);
      b.box(x,f+.013,plinth,mw-.009,.021,.063,p.gunmetal);
      for(let k=0;k<3;k++)b.box(x,f+.001,.099+k*.013,mw-.066,.006,.005,p.black);
    }else if(Math.abs(x-sinkX)<.53||j===n-2)fronts(b,x,f+.005,mw,plinth,top-slab,[],doors,p);
    else fronts(b,x,f+.005,mw,plinth,top-slab,[.354,.643],doors,p,d-.029);
  }
  if(tall){
    b.box((r+workLeft)/2,d/2-.012,top,r-workLeft,.024,.668,worktop);
    sinkUppers(b,workLeft,r,d,ceil,p);
  }
  if(hob)induction(b,hob.x,hob.y,top,hob.w,p,false,hob.d);
  for(let j=0;j<(small?2:3);j++)b.cyl(workLeft+.18,d*.11,top+j*.013,.090,.071,.016,p.chalk,28);
}
export function spinPendant(b:Batch,x:number,ceiling:number,rad:number,p:Palette,shell:M=p.coal,z=2.03){
  const h=rad*.93;
  b.cyl(x,0,ceiling-.029,.045,.045,.029,p.black,20);b.rod(x,0,ceiling-.026,x,0,z+h+.036,.0043,p.black);
  b.cyl(x,0,z+h-.005,.018,.020,.041,p.bronze,18);
  b.turned(x,0,z,[[rad*.954,0],[rad,.005],[rad*.97,.023],[rad*.84,h*.48],[rad*.57,h*.88],[rad*.19,h],[.001,h]],shell,48);
  b.cyl(x,0,z+.003,rad*.947,rad*.947,.007,p.glow,40);
}
export function hangingLight(b:Batch,x:number,y:number,draw:(fixture:Batch)=>void){
  const fixture=new Batch();draw(fixture);
  const group=fixture.finish('Pendant');
  group.userData.suspended=true;
  b.at(x,y,0,0,()=>b.attach(group));
}
export function frontIsland(b:Batch,i:Island,ceil:number,p:Palette){
  const {w,d}=i,{front,back,cy,depth,w:bw,wineW,wineX,left,hob}=frontBody(i),finish=p.brushedOak,stone=p.paleQuartz;
  b.box(0,cy,0,bw-.10,depth-.08,.099,p.coal);
  b.box(0,0,top-slab,w,d,slab,stone,.007);
  const n=Math.round(bw/.72),dw=(bw-.032)/n;
  for(let j=0;j<n;j++){
    const x=(j-(n-1)/2)*dw;
    islandDrawers(b,x,back+.015,dw,.104,top-slab-.014,[.365,.638],front,x-dw/2<left,p);
  }
  for(const s of [-1,1]){
    b.box(s*(bw/2-.008),cy,.097,.022,depth+.019,top-.125,finish,.003);
    b.box(s*(bw/2-.014),front-.014,.108,.024,.036,.763,finish);
  }
  wineCooler(b,wineX,front,wineW,p);
  induction(b,hob.x,hob.y,top,hob.w,p,true,hob.d);
  fruitDish(b,w*.285,p);
  for(const seat of islandSeats(i))b.at(seat.x,seat.y,0,seat.a,()=>counterStool(b,p));
  for(const s of [-1,1])hangingLight(b,s*w*.24,0,light=>spinPendant(light,0,ceil,.205,p,p.brass));
}
export function wineCooler(b:Batch,wineX:number,front:number,wineW:number,p:Palette){
  b.box(wineX,front+.286,.102,wineW,.020,top-slab-.102,p.coal);
  for(const s of [-1,1])b.box(wineX+s*(wineW/2-.014),front+.116,.117,.028,.28,.742,p.gunmetal,.004);
  b.box(wineX,front+.117,.117,wineW,.28,.067,p.gunmetal);b.box(wineX,front+.117,.801,wineW,.28,.058,p.gunmetal);
  for(let j=0;j<4;j++){
    const Z=.227+j*.133;
    b.box(wineX,front+.10,Z,wineW-.058,.204,.014,p.brushedOak,.003);
    for(let k=-1;k<=1;k++){
      const X=wineX+k*.098;
      b.rod(X,front+.22,Z+.044,X,front+.085,Z+.044,.031,p.pine,.031,14);
      b.rod(X,front+.086,Z+.044,X,front+.053,Z+.044,.031,p.pine,.012,14);
      b.rod(X,front+.054,Z+.044,X,front+.017,Z+.044,.012,p.bronze,.012,14);
    }
  }
  b.box(wineX,front-.021,.184,wineW-.036,.006,.616,p.smokedGlass);
  for(let j=0;j<3;j++)b.box(wineX,front-.029,.135+j*.010,wineW-.10,.009,.003,p.black);
}
export function fruitDish(b:Batch,x:number,p:Palette){
  b.turned(x,.038,top,[[.001,0],[.064,.002],[.117,.021],[.157,.047],[.152,.055],[.089,.027],[.002,.013]],p.chalk,36);
  for(let j=0;j<4;j++)b.ball(x+.049*Math.cos(j*2.4),.038+.043*Math.sin(j*2.4),top+.027,.071,.070,.069,j%2?p.ceramic:p.leafLight,12);
}
export function kitchen(b:Batch,i:Exclude<FittedKitchen,Island>,ceil:number,p:Palette){
  switch(i.k){
    case 'fridge':{
      tower(b,i.w,i.d,ceil,p,true);
      if(i.fit==='recess'){
        for(const s of [-1,1])b.box(s*(i.w/2+.01),-.009,0,.02,i.d+.018,ceil,p.brushedOak);
        b.box(0,0,ceil-.025,i.w,i.d,.025,p.sage);
      }
      break;
    }
    case 'kitchen':wallRun(b,i,ceil,p,false);break;
  }
}
