import { Batch } from './batch';
import type { M,Point3 } from './batch';
import type { FittedKitchen } from './plan';
import { rect } from './plan';
import type { Palette } from './materials';

const top=.91,slab=.023,plinth=.085,tau=2*Math.PI;

function grip(b:Batch,x:number,y:number,z:number,length:number,p:Palette,out=-1){
  for(const s of [-1,1])b.rod(x+s*length*.46,y,z,x+s*length*.46,y+out*.019,z,.005,p.brass);
  b.box(x,y+out*.020,z-.004,length,.012,.011,p.brass,.003);
}
function fronts(b:Batch,x:number,face:number,w:number,low:number,high:number,lines:number[],m:M,p:Palette,out=-1){
  const breaks=[low,...lines,high];
  for(let j=1;j<breaks.length;j++){
    const a=breaks[j-1],z=breaks[j];
    b.box(x,face-out*.010,a+.003,w-.005,.020,z-a-.006,m,.002);
    if(z-a>.12)grip(b,x,face+out*.003,z-.046,Math.min(.24,w*.42),p,out);
  }
}
function topCupboards(b:Batch,left:number,right:number,d:number,z:number,h:number,m:M,p:Palette){
  const w=right-left,n=Math.max(1,Math.round(w/.56)),dw=w/n,f=-d/2;
  b.box((left+right)/2,.010,z,w,d-.020,h,p.edge);
  for(let j=0;j<n;j++){
    const x=left+(j+.50)*dw;
    b.box(x,f+.008,z+.003,dw-.005,.018,h-.006,m,.002);
    b.ball(x+(j%2?-1:1)*(dw/2-.046),f-.017,z+.055,.032,.033,.032,p.brass,16);
  }
}
function grille(b:Batch,x:number,y:number,z:number,w:number,p:Palette){
  b.box(x,y,z,w,.010,.082,p.black);
  for(let k=0;k<4;k++)b.box(x,y-.008,z+.011+k*.019,w-.016,.008,.008,p.gunmetal);
  for(let k=1;k<Math.ceil(w/.33);k++)b.box(x-w/2+w*k/Math.ceil(w/.33),y-.009,z+.009,.008,.009,.063,p.gunmetal);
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
function cup(b:Batch,x:number,y:number,z:number,scale:number,p:Palette,m:M=p.porcelain){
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
function induction(b:Batch,x:number,y:number,z:number,w:number,p:Palette,extraction:boolean){
  const d=.43;b.box(x,y,z,w,d,.009,p.screen,.004);
  const cols=w>.45?2:1,rad=cols===1?.066:.079;
  for(let j=0;j<cols;j++)for(const s of [-1,1]){
    const X=x+(j-(cols-1)/2)*w*.50,Y=y+s*.100;
    for(let arc=0;arc<4;arc++){
      const pts:Point3[]=Array.from({length:7},(_,k)=>{const a=arc*Math.PI/2+.11+k*.208;return [X+rad*Math.cos(a),Y+rad*Math.sin(a),z+.0095];});
      b.tube(pts,.0010,p.steel,false,7);
    }
  }
  if(extraction){
    b.box(x,y,z+.010,.055,.267,.004,p.black,.002);
    for(let j=0;j<12;j++)b.box(x,y+(j-5.5)*.020,z+.014,.044,.004,.002,p.gunmetal);
  }
  for(let k=0;k<5;k++)b.box(x+(k-2)*.021,y-d/2+.022,z+.0095,.008,.002,.001,p.trim);
}
export function sinkSlab(b:Batch,left:number,right:number,d:number,sx:number,sw:number,m:M,p:Pick<Palette,'steel'|'chrome'>){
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
  b.cyl(sx,f,top,.025,.029,.048,p.steel,20);
  b.tube([[sx,f,top+.033],[sx,f,top+.212],[sx,f-.013,top+.275],[sx,f-.065,top+.305],[sx,f-.133,top+.285],[sx,f-.154,top+.228]],.012,p.chrome,false,30);
  b.cyl(sx,f-.154,top+.203,.016,.015,.029,p.chrome,20);
  b.rod(sx+.015,f,top+.050,sx+.076,f-.019,top+.089,.006,p.chrome);
}
function baseCase(b:Batch,l:number,r:number,d:number,p:Palette,shell:M){
  const w=r-l,x=(r+l)/2;
  b.box(x,.018,0,w-.032,d-.072,plinth,p.coal);
  b.box(x,0,plinth,w,d-.035,.018,shell);
  b.box(x,d/2-.012,plinth+.018,w,.022,top-slab-plinth-.018,shell);
  for(const s of [-1,1])b.box(x+s*(w/2-.009),0,plinth,.018,d,top-slab-plinth,shell);
  b.box(x,-d/2+.041,top-slab-.031,w,.064,.031,p.coal);
}
function coffeeBay(b:Batch,left:number,w:number,d:number,h:number,p:Palette){
  const x=left+w/2,right=left+w,f=-d/2,lintel=1.99;
  baseCase(b,left,right,d,p,p.sage);
  fronts(b,x,f+.004,w-.025,plinth,top-slab,[.344,.604],p.sage,p);
  b.box(x,0,top-slab,w,d,slab,p.paleQuartz);
  b.box(x,d/2-.015,top,w,.030,lintel-top,p.brushedOak);
  for(let k=1;k<6;k++)b.box(left+w*k/6,d/2-.031,top+.001,.002,.003,lintel-top-.002,p.oak);
  for(const s of [-1,1])b.box(x+s*(w/2-.011),0,top,.022,d,lintel-top,p.brushedOak);
  b.box(x,.056,1.565,w-.044,d-.127,.023,p.brushedOak,.003);
  b.box(x,.05,lintel-.030,w-.025,d-.098,.030,p.brushedOak);
  b.box(x,-d*.20,lintel-.034,w-.070,.010,.004,p.glow);
  espresso(b,x+w*.215,-.004,top,p);herb(b,x-w*.32,.037,top,p);
  for(let j=0;j<3;j++)cup(b,left+.15+j*.156,.082,1.589,1.02,p,j===1?p.sage:p.chalk);
  for(let j=0;j<3;j++)b.cyl(right-.178,.070,1.589+j*.014,.084,.063,.016,p.porcelain,28);
  topCupboards(b,left,right,d,lintel,h-lintel,p.sage,p);
}
function tower(b:Batch,w:number,d:number,ceil:number,p:Palette,fridge:boolean){
  const h=ceil-.025,f=-d/2;
  if(fridge)b.box(0,0,.055,w,d-.06,h-.055,p.sage);
  else {
    b.box(0,d/2-.012,.055,w,.024,h-.055,p.sage);
    for(const s of [-1,1])b.box(s*(w/2-.008),0,.055,.016,d,h-.055,p.sage);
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
    topCupboards(b,-w/2,w/2,d,head+.006,h-.145-head-.006,p.sage,p);
  }else{
    fronts(b,0,f+.005,w-.014,.080,.667,[.373],p.sage,p);
    oven(b,0,f-.002,.671,w-.027,.595,p);oven(b,0,f-.002,1.273,w-.027,.407,p);
    topCupboards(b,-w/2,w/2,d,1.688,h-.145-1.688,p.sage,p);
  }
  b.box(0,f+.008,h-.145,w,.027,.145,p.sage);grille(b,0,f-.009,h-.124,w-.045,p);
}
export function wallFit(w:number,fit:'appliance-wall'|'low-galley'|'window-run'){
  const l=-w/2,r=w/2,workLeft=fit==='appliance-wall'?l+.675+1.19:l;
  const sinkX=fit==='appliance-wall'?workLeft+(r-workLeft)*.43:fit==='window-run'?l+w*.34:-w*.11;
  return {l,r,workLeft,sinkX,sinkW:fit==='window-run'?.445:.575};
}
function wallRun(b:Batch,w:number,d:number,fit:'appliance-wall'|'low-galley'|'window-run',ceil:number,p:Palette){
  const {l,r,workLeft,sinkX,sinkW}=wallFit(w,fit),h=ceil-.025,f=-d/2;
  const tall=fit==='appliance-wall',small=fit==='window-run';
  const doors=p.sage,worktop=p.paleQuartz;
  if(tall){
    b.at(l+.335,0,0,0,()=>tower(b,.67,d,ceil,p,false));
    coffeeBay(b,l+.675,1.19,d,h,p);
  }
  baseCase(b,workLeft,r,d,p,doors);sinkSlab(b,workLeft,r,d,sinkX,sinkW,worktop,p);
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
    else fronts(b,x,f+.005,mw,plinth,top-slab,[.354,.643],doors,p);
  }
  if(tall){
    b.box((r+workLeft)/2,d/2-.012,top,r-workLeft,.024,.668,worktop);
    const ud=.334,uy=d/2-ud/2,up=1.58;
    b.at((r+workLeft)/2,uy,0,0,()=>topCupboards(b,-(r-workLeft)/2,(r-workLeft)/2,ud,up,.84,p.sage,p));
    b.box((r+workLeft)/2,uy,up-.016,r-workLeft,ud,.016,p.brushedOak);
    b.box((r+workLeft)/2,uy-ud*.32,up-.020,r-workLeft-.060,.010,.004,p.glow);
    b.box((r+workLeft)/2,d/2-.060,2.426,r-workLeft,.120,h-2.426,p.plaster);
  }else{
    if(!small)b.box(0,d/2-.014,top,w,.027,.085,worktop);
    if(small)induction(b,r-.38,.012,top,.32,p,false);
    else espresso(b,r-.57,.034,top,p);
  }
  if(!small)herb(b,r-.195,d*.16,top,p);
  for(let j=0;j<(small?2:3);j++)b.cyl(workLeft+.18,d*.11,top+j*.013,.090,.071,.016,p.chalk,28);
}
function counterStool(b:Batch,p:Palette,dark:boolean){
  const shell=dark?p.pine:p.brushedOak,frame=dark?p.coal:p.oak;
  b.disc(0,0,.006,.69,.62,p.shadow);
  for(const sx of [-1,1])for(const sy of [-1,1]){
    b.rod(sx*.193,sy*.184,.009,sx*.143,sy*.133,.643,.014,frame,.022,12);
    b.rod(sx*.193,sy*.184,.002,sx*.190,sy*.181,.041,.015,p.brass,.015,12);
  }
  for(const side of [-1,1]){
    b.rod(side*.174,-.163,.257,side*.174,.163,.257,.008,p.gunmetal);
    b.rod(-.174,side*.163,.257,.174,side*.163,.257,.009,side<0?p.brass:p.gunmetal);
  }
  b.box(0,-.005,.608,.403,.368,.037,shell,.016);
  b.box(0,-.018,.641,.395,.332,.055,p.ivory,.027);
  const skin=(u:number,v:number,t:number):Point3=>[(u-.5)*.405,(.172-.058*(2*u-1)**2)+.052*v+t,.648+.018*(2*u-1)**2+v*(.193+.036*Math.cos((u-.5)*Math.PI))];
  b.surface(20,5,(u,v)=>skin(u,v,0),shell,.405,.24);
  b.surface(20,5,(u,v)=>skin(u,v,.017),shell,.405,.24,true);
  b.surface(20,1,(u,v)=>skin(u,1,v*.017),shell,.405,.017);
  for(const side of [0,1])b.surface(1,6,(u,v)=>skin(side,v,u*.017),shell,.017,.24,side===1);
}
function spinPendant(b:Batch,x:number,ceiling:number,rad:number,p:Palette){
  const z=2.03,h=rad*.93;
  b.cyl(x,0,ceiling-.029,.045,.045,.029,p.black,20);b.rod(x,0,ceiling-.026,x,0,z+h+.036,.0043,p.black);
  b.cyl(x,0,z+h-.005,.018,.020,.041,p.bronze,18);
  b.turned(x,0,z,[[rad*.954,0],[rad,.005],[rad*.97,.023],[rad*.84,h*.48],[rad*.57,h*.88],[rad*.19,h],[.001,h]],p.coal,48);
  b.cyl(x,0,z+.003,rad*.947,rad*.947,.007,p.glow,40);
}
const wrapsEnds=(w:number)=>w<6*.57;
export function islandSeats(w:number,d:number){
  const seat=(x:number,y:number,a:number)=>{
    const sideways=Math.abs(a)===90,u=sideways?.245:.209,v=sideways?.209:.245;
    return {x,y,a,bounds:rect(x-u,y-v,x+u,y+v)};
  };
  const wrap=wrapsEnds(w),count=wrap?4:6,pitch=Math.min(w/count,.68);
  const places=Array.from({length:count},(_,j)=>seat((j-(count-1)/2)*pitch,-d/2-.072,180));
  if(wrap)for(const end of [-1,1])places.push(seat(end*(w/2+.072),0,-90*end));
  return places;
}
export function islandBody(w:number,d:number){
  const back=d/2-.026,front=-d/2+Math.min(.30,d*.275);
  return {front,back,cy:(front+back)/2,depth:back-front,w:w-(wrapsEnds(w)?.56:.060)};
}
function island(b:Batch,w:number,d:number,fit:'oak'|'pine',ceil:number,p:Palette){
  const {front,back,cy,depth,w:bw}=islandBody(w,d),oak=fit==='oak',finish=oak?p.brushedOak:p.pine,stone=p.paleQuartz;
  b.box(0,cy,0,bw-.10,depth-.08,.099,p.coal);
  const wineW=.42,wineX=-bw/2+wineW/2+.022,left=wineX+wineW/2+.009;
  b.box((left+bw/2)/2,cy,.099,bw/2-left,depth,top-slab-.099,p.coal);
  b.box(wineX,front+.286,.102,wineW,.020,top-slab-.102,p.coal);
  b.box(0,0,top-slab,w,d,slab,stone,.007);
  const n=Math.round(bw/.72),dw=(bw-.032)/n;
  for(let j=0;j<n;j++)fronts(b,(j-(n-1)/2)*dw,back+.015,dw,.104,top-slab-.014,[.365,.638],finish,p,1);
  for(const s of [-1,1]){
    b.box(s*(bw/2-.008),cy,.097,.022,depth+.019,top-.125,finish,.003);
    b.box(s*(bw/2-.014),front-.014,.108,.024,.036,.763,finish);
  }
  b.box((left+bw/2)/2,front-.009,.103,bw/2-left,.020,.776,finish);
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
  induction(b,-w*.235,d*.124,top,.60,p,true);
  b.turned(w*.285,.038,top,[[.001,0],[.064,.002],[.117,.021],[.157,.047],[.152,.055],[.089,.027],[.002,.013]],p.chalk,36);
  for(let j=0;j<4;j++)b.ball(w*.285+.049*Math.cos(j*2.4),.038+.043*Math.sin(j*2.4),top+.027,.071,.070,.069,j%2?p.ceramic:p.leafLight,12);
  for(const seat of islandSeats(w,d))b.at(seat.x,seat.y,0,seat.a,()=>counterStool(b,p,!oak));
  for(let j=-1;j<=1;j++)spinPendant(b,j*w*.31,ceil,oak?.16:.146,p);
}
export function kitchen(b:Batch,i:FittedKitchen,ceil:number,p:Palette){
  switch(i.k){
    case 'fridge':tower(b,i.w,i.d,ceil,p,true);break;
    case 'kitchen':wallRun(b,i.w,i.d,i.fit,ceil,p);break;
    case 'island':island(b,i.w,i.d,i.fit,ceil,p);break;
  }
}
