import { Batch } from './batch';
import type { M,Point3 } from './batch';
import { random } from './materials';
import type { Palette } from './materials';
import type { Seat } from './designLibrary';
import type { Item } from './plan';
import { screenHeight,wallTvCenter,showerScreen } from './plan';
import { linenSofa,caneChair,closedCloset,cushion } from './atelier';
import { welcomeBench,paneledCloset,type cubbyLayout } from './entry';
import { upholstered } from './seating';
import { primaryBed,oakNightstand } from './bedroom';
import { hangingLight,kitchen,trailingPlant } from './kitchen';
import { mediaFixtures,wallScreen } from './media';
import { opalFloorLamp } from './fixtures';
import { diningChairs,diningLocations,shoeBench,southTableSize,tableDiameter } from './south';
import { gardenSeat,gardenTable,prepCounter } from './patio';
import type { SouthDining } from './south';
import { chairSize,defaultNorthDining,northChairs,northTableDiameter,northTableHeight,northTableSize } from './northDining';
import type { NorthDiningDesign,NorthSeats } from './northDining';
import type { Group } from 'three';

function legs(b:Batch,w:number,d:number,h:number,m:M,r=.028){
  for(const x of [-1,1])for(const y of [-1,1])b.rod(x*w*.49,y*d*.49,.025,x*w*.43,y*d*.43,h,r*.70,m,r);
}
function book(b:Batch,x:number,y:number,z:number,w:number,d:number,h:number,cover:M,p:Palette,a=0){
  b.at(x,y,z,a,()=>{
    b.box(0,0,0,w,d,.003,cover);b.box(0,0,h-.003,w,d,.003,cover);
    b.box(.001,0,.003,w-.008,d-.006,h-.006,p.chalk);b.box(-w/2+.002,0,.002,.004,d,h-.004,cover);
    b.box(w*.09,-d*.06,h,w*.39,.0025,.001,p.chalk);b.box(w*.09,-d*.095,h,w*.23,.0016,.001,p.chalk);
  });
}
function vase(b:Batch,x:number,y:number,z:number,s:number,p:Palette,stems=false){
  const profile=[[.001,0],[.071,.003],...Array.from({length:23},(_,j)=>{
    const t=j/22;return [.073+.050*Math.sin(Math.PI*t)**.82-.035*t*t,.009+.192*t];
  }),[.038,.226],[.047,.236],[.046,.243],[.033,.244],[.031,.216]];
  b.turned(x,y,z,profile.map(([r,h])=>[r*s,h*s]),p.ceramic,38);
  b.tube([[x+.098*s,y,z+.08*s],[x+.148*s,y,z+.11*s],[x+.141*s,y,z+.189*s],[x+.059*s,y,z+.203*s]],.009*s,p.ceramic);
  if(!stems)return;
  for(let k=0;k<7;k++){
    const a=2.4*k, X=x+Math.sin(a)*(.13+.035*Math.sin(k))*s,Y=y+Math.cos(a)*.15*s,Z=z+(.49+k*.035)*s;
    b.tube([[x,y,z+.215*s],[x+(X-x)*.37,y+(Y-y)*.34,z+.38*s],[X,Y,Z]],.0028*s,p.bark,false,5);
    for(let n=0;n<9;n++){
      const f=.23+n*.092;for(const sign of [-1,1])b.leaf(x+(X-x)*f,y+(Y-y)*f,z+.23*s+(Z-z-.23*s)*f,a+sign*1.41+n*.32,(.063+.017*Math.sin(n))*s,.024*s,(.03+.013*Math.cos(n))*s,n%3?p.leaf:p.leafLight);
    }
  }
}
export function entryCubbies(b:Batch,w:number,d:number,p:Palette,c:ReturnType<typeof cubbyLayout>){
  const {h,front,back,t,tops,light}=c,oak=p.brushedOak,inner=w-2*t,depth=back-front;
  const y=(front+back)/2,lip=front+.012;
  b.box(0,.022,0,w-.025,d-.054,.066,p.inset);
  for(const side of [-1,1])b.box(side*(w-t)/2,0,.066,t,d,h-.066,oak,.003);
  for(const [j,top] of tops.entries()){
    b.box(0,(lip+back)/2,top-t,inner,back-lip,t,oak,.003,(x,y,z)=>[y+z,x]);
    if(j===0)continue;
    const bottom=tops[j-1],clear=top-t-bottom;
    b.box(0,back+.009,bottom,inner,.018,clear,j===4?p.litOak:oak);
    if(j===2||j===6)b.box((j===2?.10:-.12)*w,y+.007,bottom,t,depth-.014,clear,oak,.002);
  }
  b.box(0,front+.065,light,w-.09,.012,.005,p.glow);

  const basket=inner*.79;
  b.box(0,y,tops[0],basket,.224,.208,p.braid,.016);
  b.box(0,y,tops[0]+.197,basket+.01,.232,.022,p.rush,.008);
  b.box(0,y-.114,tops[0]+.121,.091,.008,.029,p.bark,.004);
  const covers=[p.olive,p.chalk,p.coal,p.clay,p.ivory];
  for(let j=0;j<covers.length;j++){
    const x=-inner/2+.041+j*.039,z=tops[1],height=[.27,.245,.32,.30,.236][j];
    b.box(x,y,z,.036,.186,height,covers[j],.003);
    b.box(x,y-.094,z+height-.05,.027,.003,.006,p.brass);
  }
  vase(b,w*.29,y,tops[1],.49,p);
  book(b,-w*.10,y,tops[2],.266,.186,.039,p.coal,p,3);
  book(b,-w*.09,y,tops[2]+.039,.24,.175,.032,p.olive,p,-5);
  b.turned(-w*.09,y,tops[2]+.071,[[0,0],[.056,0],[.058,.01],[.092,.024],[.111,.064],[.105,.067],[.084,.034],[.048,.019],[0,.019]],p.chalk,36);

  // The loop vase and trailing stems share a tall, illuminated opening.
  const x=w*.055,z=tops[3];
  b.cyl(x,y,z,.067,.078,.035,p.chalk,36);
  b.tube(Array.from({length:32},(_,k)=>{
    const a=k*Math.PI/16;return [x+.102*Math.cos(a),y,z+.20+.131*Math.sin(a)];
  }),.049,p.chalk,true,64);
  b.turned(x,y,z+.37,[[.042,0],[.037,.042],[.04,.061],[.031,.061],[.03,.028]],p.chalk,32);
  b.at(-w*.10,lip,tops[4],0,()=>trailingPlant(b,0,p));
  vase(b,w*.16,y,tops[5],.86,p);
}
export function potted(b:Batch,x:number,y:number,z:number,w:number,p:Palette,seed=10){
  const r=random(seed),s=w/.62;
  b.turned(x,y,z,[[.001,0],[.128,0],[.175,.04],[.205,.34],[.195,.35],[.182,.33]].map(([a,h])=>[a*s,h*s]),p.chalk);
  b.cyl(x,y,z+.306*s,.181*s,.181*s,.012*s,p.walnut);
  for(let k=0;k<9;k++){
    const a=r()*6.283,L=.06+r()*.13,H=.35+r()*.56,X=x+Math.cos(a)*L*s,Y=y+Math.sin(a)*L*s;
    b.rod(x,y,z+.31*s,X,Y,z+(H+.31)*s,.007*s,p.bark,.002*s);
    for(let j=0;j<7;j++){
      const t=.42+j*.083;b.leaf(x+(X-x)*t,y+(Y-y)*t,z+(.31+H*t)*s,a+j*2.55,(.12+r()*.13)*s,(.045+r()*.06)*s,(r()*.12-.02)*s,[p.leaf,p.leafLight,p.leafDark][j%3]);
    }
  }
}
function entrySeat(b:Batch,w:number,d:number,p:Palette){
  const {seatX,seatW,seatTop,potX}=shoeBench;
  const front=-d/2;
  b.box(0,.009,0,w-.112,d-.068,.075,p.charredOak);
  b.box(0,0,.069,w-.014,d-.034,.275,p.brushedOak,.008);
  b.box(0,0,.34,w,d,.034,p.blondeOak,.008);
  for(const s of [-1,1]){
    const x=s*w/4;
    b.box(x,front+.012,.076,w/2-.01,.018,.244,p.sage,.005);
    for(let j=0;j<21;j++)b.box(x+(j-10)*.03,front+.004,.08,.026,.008,.234,p.brushedOak,.003);
    b.box(x,front+.019,.322,w/2-.012,.006,.014,p.bronze);
  }
  cushion(b,seatX,0,.37,seatW,d-.019,seatTop-.379,p.whiteLinen,0,true);
  potted(b,potX,-.019,.374,.36,p,37);
  const y=d/2;
  b.rod(seatX,y,1.46,seatX,y-.012,1.46,.379,p.glow,.379,72);
  b.rod(seatX,y-.012,1.46,seatX,y-.033,1.46,.374,p.bronze,.374,72);
  b.rod(seatX,y-.033,1.46,seatX,y-.036,1.46,.364,p.mirror,.364,72);
}
function laundryBasket(b:Batch,w:number,p:Palette){
  const r=w/2;
  b.cyl(0,0,.004,r-.012,r-.033,.447,p.rush,36);
  b.surface(40,4,(u,v)=>{
    const a=u*2*Math.PI,radius=r-.030+.021*v;
    return [radius*Math.cos(a),radius*Math.sin(a),.009+v*.435];
  },p.cane,Math.PI*w,.435);
  for(const z of [.014,.032,.378,.396]){
    const radius=r-.030+z*.048;
    b.turned(0,0,z,[[radius-.005,0],[radius+.003,0],[radius+.005,.005],[radius+.003,.010],[radius-.004,.010]],p.rush,40);
  }
  b.turned(0,0,.406,[[r-.018,0],[r-.005,0],[r,.008],[r,.046],[r-.005,.056],[r-.021,.056],[r-.026,.047],[r-.026,.025]],p.ivory,40);
  for(const s of [-1,1]){
    const x=s*(r-.023);
    b.tube([[x,-.058,.442],[x,-.048,.51],[x,0,.531],[x,.048,.51],[x,.058,.442]],.009,p.rush);
  }
  b.at(0,.028,.425,-12,()=>cushion(b,0,0,0,w*.63,.138,.065,p.whiteLinen));
  b.at(0,-.034,.448,9,()=>cushion(b,0,0,0,w*.59,.099,.065,p.teal));
  b.surface(16,18,(u,v)=>{
    const a=Math.min(1,v*2)*Math.PI/2,fold=.006*Math.sin(u*16+v);
    return [(u-.5)*.138,-.023-(r-.016)*Math.sin(a)+fold,.536+fold-.067*(1-Math.cos(a))-.199*Math.max(0,v-.5)];
  },p.throwFlax,.138,.24,true);
}
function teaTable(b:Batch,w:number,p:Palette){
  const r=w/2;
  b.turned(0,0,.017,[[0,0],[.123,0],[.128,.008],[.128,.025],[.067,.05],[.054,.286],[.11,.323]],p.brushedOak,40);
  b.cyl(0,0,.34,r,r-.01,.030,p.blondeOak,48);
  potted(b,-.074,.052,.37,.145,p,7);
  b.at(.079,-.052,.37,-18,()=>{
    b.turned(0,0,0,[[0,0],[.029,0],[.038,.009],[.043,.078],[.039,.078],[.036,.062]],p.porcelain,28);
    b.cyl(0,0,.061,.037,.036,.003,p.walnut,24);
    b.tube([[.038,0,.063],[.062,0,.060],[.062,0,.027],[.037,0,.020]],.0045,p.porcelain);
  });
}
function chair(b:Batch,p:Palette){
  caneChair(b,.46,.45,p,false,false);
}
export function buildSouthDining(p:Palette,ceil:number){
  const b=new Batch(),tau=2*Math.PI,r=tableDiameter/2;
  const {w,d}=southTableSize;
  b.disc(0,0,.018,w+.50,d+.50,p.shadow);
  if(w!==d){
    for(const x of [-.55,.55])b.box(x,0,0,.12,.52,.718,p.brushedOak,.02);
    b.box(0,0,.718,w,d,.042,p.travertine,.012);
  }else{
    b.cyl(0,0,.004,.208,.212,.022,p.bronze,64);
    b.surface(240,8,(u,v)=>{
      const a=u*tau,radius=.186-.049*Math.sin(v*Math.PI)+.006*Math.cos(48*a);
      return [radius*Math.cos(a),radius*Math.sin(a),.026+.68*v];
    },p.brushedOak,1.10,.68);
    b.cyl(0,0,.706,r-.04,.20,.012,p.bronze,64);
    b.turned(0,0,.718,[[0,0],[r-.021,0],[r,.016],[r,.035],[r-.006,.042],[0,.042]],p.travertine,80);
  }
  vase(b,0,0,.76,.58,p,true);
  for(const seat of diningChairs)b.at(seat.x,seat.y,0,seat.a,()=>{
    b.disc(0,0,.012,.52,.54,p.shadow);
    for(const side of [-1,1])for(const end of [-1,1]){
      b.rod(side*.169,end*.17,0,side*.147,end*.132,.415,.012,p.brushedOak,.019,12);
      if(end>0)b.rod(side*.147,.132,.412,side*.161,.123,.654,.015,p.brushedOak,.012,12);
    }
    b.box(0,0,.392,.378,.371,.045,p.brushedOak,.022);
    cushion(b,0,0,.423,.398,.392,.058,p.sand);
    // One rolled upholstered back, wrapping around the oak uprights.
    b.surface(28,16,(u,v)=>{
      const a=(u-.5)*2.62,t=v*tau,rad=.197+.016*Math.cos(t);
      return [rad*Math.sin(a),rad*Math.cos(a),.677+.09*Math.sin(t)+.035*Math.cos(a)];
    },p.sand,.54,.45,true);
  });
  hangingLight(b,0,0,light=>{
    light.cyl(0,0,ceil-.026,.204,.204,.026,p.black,48);
    for(const [x,y,z,d] of [[-.12,.04,1.86,.16],[.07,.10,2.03,.14],[.063,-.115,1.77,.18]]){
      light.rod(x,y,ceil-.026,x,y,z+d,.003,p.coal);
      light.cyl(x,y,z+d-.008,.013,.022,.046,p.brass,24);
      light.ball(x,y,z,d,d,d,p.opal,32);
    }
  });
  const group=b.finish(w===d?'South dining · round travertine and oak':'South dining · rectangular travertine and oak');
  function select(choice:SouthDining){
    const [x,y]=diningLocations[choice];group.position.set(x,0,-y);
  }
  select('west');
  return {group,select};
}
// A steam-bent oak dining chair, seat centred on the origin, facing negative Y.
function oakDiningChair(b:Batch,p:Palette){
  const oak=p.brushedOak,h=chairSize.seat-.045;
  b.disc(0,.02,.012,.56,.56,p.shadow);
  for(const s of [-1,1]){
    b.rod(s*.205,-.205,0,s*.192,-.188,h,.0135,oak,.019,12);
    b.rod(s*.188,.212,0,s*.183,.196,h,.0135,oak,.019,12);
    b.rod(s*.183,.196,h,s*.172,.252,.83,.016,oak,.0135,12);
    b.rod(s*.196,-.17,.17,s*.186,.18,.17,.0095,oak,.0095,8);
  }
  b.rod(-.193,-.02,.19,.193,-.02,.19,.0095,oak,.0095,8);
  b.box(0,0,h,.44,.43,.034,oak,.012);
  cushion(b,0,-.008,h+.031,.405,.39,.042,p.sand);
  const back=(x:number)=>.228+.038*(1-(x/.176)**2);
  const arc=(z:number)=>Array.from({length:13},(_,k)=>{
    const x=(k/6-1)*.176;return [x,back(x),z] as Point3;
  });
  b.tube(arc(.80),.024,oak,false,36);
  b.tube(arc(.60),.011,oak,false,30);
  for(const x of [-.075,0,.075])b.rod(x,back(x),h+.03,x,back(x),.79,.0075,oak,.0075,8);
}
export function buildNorthDining(p:Palette,long=false){
  const top=new Batch(),r=northTableDiameter/2,z=northTableHeight;
  if(long){
    const {w,d}=northTableSize(8);
    top.disc(0,0,.013,w+.5,d+.5,p.shadow);
    for(const x of [-.56,.56])top.box(x,0,0,.14,.54,z-.046,p.brushedOak,.03);
    top.box(0,0,z-.046,w,d,.046,p.brushedOak,.014);
  }else{
    top.disc(0,0,.013,1.62,1.62,p.shadow);
    top.turned(0,0,0,[[0,0],[.33,0],[.345,.012],[.335,.03],[.24,.052],[.15,.085],[.098,.15],[.082,.36],[.088,.56],[.118,.645],[.165,.68],[0,.68]],p.brushedOak,64);
    top.cyl(0,0,.68,.36,.36,.044,p.brushedOak,64);
    top.turned(0,0,z-.038,[[0,0],[r-.022,0],[r-.004,.008],[r,.02],[r-.002,.031],[r-.012,.038],[0,.038]],p.brushedOak,120);
  }
  vase(top,.09,-.05,z,.62,p,true);
  top.turned(-.16,.09,z,[[0,0],[.075,0],[.115,.022],[.14,.058],[.135,.06],[.108,.03],[.07,.012],[0,.012]],p.ceramic,40);
  const group=top.finish(long?'North dining · rectangular oak':'North dining · Ø 1.20 m round oak');
  const rings=new Map<NorthSeats,Group>();
  for(const seats of long?[8] as const:[4,6] as const){
    const b=new Batch();
    for(const c of northChairs(seats,false))b.at(c.x,c.y,0,c.a,()=>oakDiningChair(b,p));
    const ring=b.finish(`North dining · ${seats} oak chairs`);rings.set(seats,ring);group.add(ring);
  }
  function select(d:NorthDiningDesign){
    const [x,y]=d.northTable;group.position.set(x,0,-y);
    group.rotation.y=(d.northTurn??0)*Math.PI/180;
    group.scale.setScalar(d.northScale??1);
    group.visible=!d.northDeleted;
    for(const [seats,ring] of rings){
      ring.visible=seats===d.northSeats;
      ring.rotation.y=d.northDiagonal&&seats!==8?Math.PI/seats:0;
    }
  }
  select(defaultNorthDining(long?'sketch':undefined));
  return {group,select};
}
function faucet(b:Batch,x:number,y:number,z:number,p:Palette){
  b.cyl(x,y,z,.021,.027,.265,p.bronze,12);
  b.rod(x,y,z+.25,x,y-.144,z+.25,.015,p.bronze);b.cyl(x,y-.144,z+.201,.017,.017,.051,p.bronze,12);
  b.rod(x+.019,y,z+.095,x+.074,y,z+.117,.009,p.bronze);
}
function basin(b:Batch,x:number,y:number,z:number,w:number,d:number,p:Palette,chrome=false){
  b.box(x,y,z,w,d,.012,chrome?p.steel:p.porcelain,.006);
  b.box(x,y-.003,z+.010,w-.063,d-.060,.008,chrome?p.coal:p.trim,.004);
  b.box(x,y,z+.016,w-.11,d-.10,.009,chrome?p.steel:p.porcelain,.004);
  b.cyl(x,y+.03,z+.025,.018,.018,.005,p.chrome,10);
  faucet(b,x,y+d*.47,z+.012,p);
}
function paperPendant(b:Batch,x:number,y:number,ceiling:number,base:number,rad:number,p:Palette){
  const h=rad*1.52;
  b.cyl(x,y,ceiling-.029,.054,.054,.03,p.coal,12);
  b.rod(x,y,ceiling-.027,x,y,base+h-.012,.006,p.coal);
  b.ball(x,y,base,rad*2,rad*2,h,p.ivory,32);
  for(let j=1;j<10;j++){const v=j/10,r=rad*Math.sqrt(1-(2*v-1)**2);b.cyl(x,y,base+h*v,r,r,.004,p.chalk,32);}
}
function fiddleFig(b:Batch,w:number,p:Palette){
  const radius=w*.345;
  b.turned(0,0,0,[[.001,0],[radius*.76,.003],[radius*.83,.038],[radius,.375],[radius*.97,.390],[radius*.89,.387],[radius*.87,.350]],p.gunmetal,40);
  b.cyl(0,0,.349,radius*.88,radius*.86,.019,p.bark,30);
  for(let k=0;k<2;k++){
    const side=k?1:-1,z=k?1.86:1.55;
    b.tube([[.027*side,0,.366],[.054*side,.026,.79],[.085*side,-.036,1.20],[.071*side,.042,z]],k?.013:.011,p.bark,false,13);
    for(let j=0;j<10;j++){
      const a=j*2.399+k*1.72,Z=.80+(z-.80)*(j/10),dx=Math.cos(a),dy=Math.sin(a),X=side*.073+dx*.059,Y=dy*.071;
      b.rod(side*.072,0,Z,X,Y,Z+.047,.004,p.bark,.002,6);
      const len=(.16+.054*Math.sin(j+1))*(1-j*.023);
      const blade=(u:number,v:number):Point3=>{
        const s=(v-.5)*2,width=Math.sin(u*Math.PI)**.79*.066*(1+.19*Math.cos(u*2*Math.PI)),rise=.081*Math.sin(u*Math.PI*.85)-.025*u;
        return [X+dx*u*len-dy*s*width,Y+dy*u*len+dx*s*width,Z+.047+rise+.016*(1-s*s)*Math.sin(Math.PI*u)];
      };
      b.surface(7,4,blade,p.leaf,.19,1);b.surface(7,4,blade,p.leafLight,.19,1,true);
      b.tube(Array.from({length:6},(_,j)=>blade(j/5,.5)),.0016,p.leafLight,false,6);
    }
  }
}
export function furnish(b:Batch,i:Item,p:Palette,ceil:number,sofa?:Seat['sofa']){
  const {w,d,k,style}=i;
  b.at(i.x,i.y,0,i.a,()=>{
    if(!('mountCm' in i)&&!['rug','art','wallTv','shower'].includes(k))b.disc(0,0,.019,w*1.29,d*1.38,p.shadow);
    switch(k){
      case 'outlet':{
        const z=i.mountCm/100;
        b.box(0,0,z-w/2,w,d,w,p.white,.006);
        b.box(0,-d/2,z-.031,.062,.005,.062,p.trim,.004);
        for(const [x,h] of [[-.01,.006],[.01,.006],[0,-.011]])
          b.rod(x,-d/2,z+h,x,-d/2-.003,z+h,.003,p.coal);
        break;
      }
      case 'rug':{
        if(style){
          b.cyl(0,0,.003,w/2,w/2,.014,style===2?p.braid:p.rug,72,d/w);
          if(style===2)for(let j=1;j<=23;j++){
            const r=w*.49*j/23;
            b.tube(Array.from({length:48},(_,n)=>[r*Math.cos(n*Math.PI/24),r*d/w*Math.sin(n*Math.PI/24),.017]),.0024,p.rush,true,64);
          }
          break;
        }
        b.box(0,0,.003,w,d,.014,p.binding,.007);b.box(0,0,.016,w-.045,d-.046,.006,p.jute);
        for(const s of [-1,1])for(let n=0;n<3;n++)b.box(0,s*(d/2-.080-n*.021),.022,w-.14,.008,.001,p.binding);
        for(const s of [-1,1])for(let j=0;j<Math.floor(w/.028);j++){const x=-w/2+.027+j*.028;b.rod(x,s*d/2,.014,x+.004*Math.sin(j),s*(d/2+.038+.008*Math.cos(j)),.008,.0028,p.rush,.0018,4);}
        break;
      }
      case 'sofa':linenSofa(b,w,d,p,style===3?3:2,sofa);break;
      case 'shoeBench':entrySeat(b,w,d,p);break;
      case 'patioSeat':gardenSeat(b,w,d,p);break;
      case 'patioTable':gardenTable(b,w,d,p);break;
      case 'outdoorKitchen':prepCounter(b,w,d,p);break;
      case 'lounge':caneChair(b,w,d,p);break;
      case 'armchair':
        if(style===2)upholstered(b,w,d,p,-1,p.rose,true);
        else upholstered(b,w,d,p,style?1:-1);
        break;
      case 'hamper':laundryBasket(b,w,p);break;
      case 'wallTv':wallScreen(b,w,d/2,wallTvCenter-screenHeight(w)/2,p);break;
      case 'coffee':{
        if(style===2){teaTable(b,w,p);break;}
        for(const s of [-1,1])b.turned(s*w*.199,0,.014,[[.001,0],[w*.105,0],[w*.123,.014],[w*.14,.06],[w*.125,.22],[w*.108,.291]],p.travertine,36);
        b.cyl(0,0,.299,w/2,w/2-.006,.061,p.travertine,64,d/w);
        book(b,-w*.15,.03,.365,.235,.175,.032,p.olive,p,-9);book(b,-w*.14,.028,.398,.213,.16,.026,p.coal,p,-3);
        vase(b,w*.21,.025,.366,.64,p,true);break;
      }
      case 'bed':{
        if(style===2){primaryBed(b,w,d,p);break;}
        b.box(0,.02,.058,w-.14,d-.12,.135,p.walnut,.034);b.box(0,0,.17,w,d,.17,p.oat,.066);
        b.box(0,0,.326,w-.035,d-.04,.229,p.whiteLinen,.095);
        const head=(u:number,v:number):[number,number,number]=>[(u-.5)*w,d*.465,.23+v*(.65+.32*Math.sqrt(Math.max(0,1-(2*u-1)**2)))];
        b.surface(40,4,head,p.cane,w,.95);b.tube(Array.from({length:33},(_,j)=>head(j/32,1)),.029,p.ash);
        for(const u of [0,1])b.rod(...head(u,0),...head(u,1),.027,p.ash);
        const n=w>1.40?2:1,span=(w-.13)/n;
        for(let j=0;j<n;j++)b.at((j-(n-1)/2)*span,d*.312,.54,j?1.5:-2,()=>cushion(b,0,0,0,span-.032,.37,.14,p.whiteLinen,0,true));
        cushion(b,0,-d*.133,.535,w+.022,d*.70,.112,p.whiteLinen);
        b.box(.003,-d*.298,.622,w+.052,.49,.063,style?p.teal:p.clay,.030);
        for(let j=0;j<3;j++)b.box(0,-d*.30+.185+j*.014,.684,w-.028,.005,.002,p.oat);
        break;
      }
      case 'nightstand':{
        oakNightstand(b,w,d,p);
        if(style){
          book(b,-.061,-.025,.55,.151,.195,.027,p.olive,p,-7);
          potted(b,.102,.064,.55,.181,p);
        }else vase(b,.015,.047,.55,.60,p,true);
        break;
      }
      case 'desk':{
        legs(b,w-.09,d-.065,.73,p.coal,.023);b.box(0,0,.73,w,d,.047,p.oak,.016);
        b.box(w*.06,d*.13,.778,.36,.245,.016,p.coal,.006);b.box(w*.06,d*.32,.795,.36,.016,.218,p.screen,.007);
        book(b,-w*.29,d*.04,.778,.16,.21,.019,p.olive,p,6);
        b.at(0,-d*.56,0,180,()=>chair(b,p));break;
      }
      case 'closet':if(style===1)paneledCloset(b,w,d,ceil,p);else closedCloset(b,w,d,ceil,p);break;
      case 'entryCloset':welcomeBench(b,w,d,ceil,p,style===1);break;
      case 'kitchen':case 'fridge':kitchen(b,i,ceil,p);break;
      case 'dining':{
        if(style)b.cyl(0,0,.03,.13,.26,.70,p.walnut,24);
        else for(const s of [-1,1])b.box(s*w*.29,0,.02,.17,d*.67,.70,p.walnut,.045);
        b.cyl(0,0,.72,w/2,w/2-.009,.055,p.oak,48,d/w);
        for(const side of [-1,1])for(let j=0;j<(style?1:2);j++)b.at(style?0:(j-.5)*w*.45,side*(d/2+.22),0,side===1?0:180,()=>chair(b,p));
        if(style)for(const s of [-1,1])b.at(s*(w/2+.19),0,0,s===1?-90:90,()=>chair(b,p));
        vase(b,0,0,.775,.82,p,true);
        hangingLight(b,0,0,light=>paperPendant(light,0,0,ceil,1.93,style?.23:.33,p));break;
      }
      case 'media':mediaFixtures(b,w,d,ceil,style===1,p);break;
      case 'shelf':{
        b.box(0,.01,.063,w-.08,d-.06,.58,p.oak);b.box(0,0,.648,w,d,.052,p.stone);
        for(let j=0;j<Math.floor(w/.5);j++)b.box(-w/2+.52+j*.50,-d*.479,.082,.009,.012,.54,p.walnut);
        b.box(0,d*.46,.701,w,.035,1.27,p.walnut);
        for(let k=0;k<2;k++){
          const z=.703+k*.60;b.box(0,0,z+.55,w,d*.87,.044,p.oak);
          const x=-w*.32+k*.16;for(let j=0;j<7;j++)b.box(x+j*.044,0,z,.037,.14,.18+.08*Math.abs(Math.sin(j*6+k)),[p.chalk,p.clay,p.olive,p.coal][(j+k)%4]);
          vase(b,w*.24-k*.1,.01,z,.97-k*.22,p,k===0);
        }break;
      }
      case 'vanity':{
        b.box(0,0,.28,w,d,.50,p.oak,.015);b.box(0,0,.779,w+.015,d+.01,.048,p.stone,.012);
        basin(b,0,-.012,.829,w*.72,d*.77,p);b.box(0,d*.475,1.09,w*.84,.034,.80,p.bronze,.012);
        b.box(0,d*.475-.022,1.105,w*.84-.034,.012,.766,p.mirror);break;
      }
      case 'shower':{
        const {length,center}=showerScreen(d,style);
        b.box(0,0,.008,w,d,.025,p.limestone);b.box(-w/2+.016,center,.033,.020,length,1.91,p.glass);
        b.box(-w/2+.016,center,1.94,.027,length,.016,p.bronze);
        b.rod(0,d*.44,.82,0,d*.44,1.97,.012,p.chrome);b.rod(0,d*.44,1.97,0,d*.20,1.97,.012,p.chrome);
        b.cyl(0,d*.20,1.94,.092,.092,.016,p.chrome,24);b.box(0,0,.036,.13,.096,.003,p.steel);break;
      }
      case 'toilet':{
        b.ball(0,-d*.063,.040,w*.75,d*.72,.36,p.porcelain);b.ball(0,-d*.075,.25,w,d*.82,.21,p.porcelain);
        b.box(0,d*.35,.27,w*.82,d*.22,.40,p.porcelain,.070);b.ball(0,-d*.083,.437,w*.94,d*.73,.045,p.white);break;
      }
      case 'plant':if(style===2)fiddleFig(b,w,p);else potted(b,0,0,0,w,p,Math.round(i.x*100+i.y*10));break;
      case 'lamp':{
        if(style===1){opalFloorLamp(b,w,d,p);break;}
        b.cyl(0,0,.008,.14,.16,.040,p.walnut);b.cyl(0,0,.048,.012,.016,1.14,p.bronze,12);
        b.cyl(0,0,1.17,w*.41,w*.54,.26,p.ivory,32);break;
      }
      case 'art':{
        const h=w*.76,z=1.53-h/2;b.box(0,0,z,w,d,h,p.walnut);
        b.box(0,-d/2-.003,z+.023,w-.046,.007,h-.046,p.chalk);
        b.picture(0,-d/2-.009,z+h*.075,w*.86,h*.85,style%2?p.art2:p.art1);break;
      }
    }
  });
}
