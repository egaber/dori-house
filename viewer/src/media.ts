import type { Batch } from './batch';
import type { Palette } from './materials';
import { random } from './materials';

export function mediaSize(width:number){
  const tv=width*.738;
  return {stone:width*.82,tv,height:tv*9/16,fire:width*.735};
}

function firebox(b:Batch,w:number,front:number,p:Palette){
  const low=.245,high=.638,depth=.148;
  b.box(0,front+depth,low,w,.012,high-low,p.black);
  b.picture(0,front+depth-.009,low+.019,w-.018,high-low-.031,p.flame);
  for(const s of [-1,1]){
    b.box(s*(w/2-.009),front+depth/2,low,.018,depth,high-low,p.gunmetal);
    b.box(0,front+depth/2,s<0?low:high-.017,w,depth,.017,p.black);
    b.box(s*(w/2-.009),front,low,.023,.015,high-low,p.black,.003);
    b.box(0,front,s<0?low:high-.022,w,.015,.022,p.black,.003);
  }
  const r=random(712);
  for(let j=0;j<86;j++){
    const x=(r()-.5)*(w-.13);
    b.ball(x,front+.038+r()*.071,low+.018,.022+r()*.045,.023,.018+r()*.026,j%4?p.coal:p.ember,7);
  }
  for(let j=0;j<7;j++){
    const x=(j-3)*w*.124;
    b.rod(x-.106,front+.077,low+.057,x+.108,front+.060,low+.06+.065*r(),.026,p.charredOak,.014,10);
  }
  b.picture(0,front+.006,low+.02,w-.04,high-low-.04,p.smokedGlass);
}

// All faces share the item's centreline and stay inside its solid wall bay.
export function mediaWall(b:Batch,w:number,d:number,h:number,hearth:boolean,p:Palette){
  const size=mediaSize(w),face=-d/2+.056,top=h-.025,base=.14;
  const rim=(w-size.stone)/2;
  b.box(0,d/2-.012,.01,w,.024,top-.01,p.charredOak);
  for(const s of [-1,1]){
    const x=s*(w-rim)/2;
    b.box(x,.015,.024,rim,d-.046,top-.024,p.walnut);
    const n=Math.max(3,Math.round(rim/.041));
    for(let j=0;j<n;j++)b.box(x+((j+.5)/n-.5)*rim,-d/2+.025,.024,rim/n-.009,.028,top-.024,p.brushedOak,.003);
  }
  const stone=(x:number,width:number,z:number,Z:number)=>{
    b.box(x,(face+d/2)/2,z,width,d/2-face,Z-z,p.travertine,.004);
  };
  if(hearth){
    stone(0,size.stone,base,.245);
    for(const s of [-1,1])stone(s*(size.stone+size.fire)/4,(size.stone-size.fire)/2,.245,.638);
    stone(0,size.stone,.638,top);
    firebox(b,size.fire,face,p);
    b.box(0,.02,.036,size.stone-.046,d-.07,base-.036,p.charredOak);
    b.box(0,0,.114,size.stone,d,.055,p.travertine,.006);
    b.box(0,face+.002,.104,size.stone-.062,.016,.01,p.glow);
  }else{
    stone(0,size.stone,.49,top);
    b.box(0,0,.175,size.stone,d,.312,p.brushedOak,.009);
    for(let j=-1;j<=1;j++)b.box(j*size.stone/3,face-.05,.184,size.stone/3-.005,.012,.292,p.walnut,.002);
  }
  const bottom=hearth?.956:.83;
  b.box(0,face-.006,bottom+.04,size.tv-.10,.012,size.height-.08,p.coal);
  b.box(0,face-.026,bottom,size.tv,.032,size.height,p.black,.006);
  b.box(0,face-.044,bottom+.012,size.tv-.018,.005,size.height-.021,p.television,.002);
  b.box(0,face-.044,bottom-.001,.06,.006,.007,p.gunmetal);
}
