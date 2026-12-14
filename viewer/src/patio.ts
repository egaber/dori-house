import { cushion } from './atelier';
import type { Batch } from './batch';
import { induction,sinkSlab,slab,top } from './kitchen';
import type { Palette } from './materials';
import { outdoorFit,patioSeatTop } from './south';

export function gardenSeat(b:Batch,w:number,d:number,p:Palette){
  const wood=p.stairOak,side=w/2-.037,back=d/2-.036;
  for(const s of [-1,1]){
    for(const end of [-1,1]){
      b.box(s*side,end*back,0,.057,.057,.586,wood,.006);
      b.box(s*side,end*back,0,.06,.06,.022,p.bronze,.004);
    }
    b.box(s*side,0,.573,.071,d,.047,wood,.009);
    b.box(s*side,0,.212,.068,d,.072,wood,.006);
    for(let j=0;j<17;j++){
      const y=(j-8)*.034;
      b.rod(s*side,y,.261,s*side,y+.024,.583,.007,p.rush);
      b.rod(s*side,y+.024,.261,s*side,y,.583,.006,p.ivory);
    }
    b.box(0,s*back,.219,w-.113,.062,.07,wood,.007);
  }
  b.box(0,0,.263,w-.085,d-.044,.04,p.brushedOak,.006);
  for(const z of [.38,.49,.60,.71])b.box(0,back,z,w-.064,.032,.069,wood,.006);
  for(const s of [-1,1])b.box(s*(side-.043),back,.282,.047,.05,.497,wood,.006);
  const n=w>1?3:1,bay=(w-.15)/n;
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*bay;
    cushion(b,x,-.026,.30,bay-.012,d-.066,patioSeatTop-.309,p.whiteLinen,0,true);
    cushion(b,x,back-.141,.415,bay-.012,.169,.367,p.whiteLinen,.034,true);
  }
  for(const s of n===1?[0]:[-1,1]){
    b.at(s*(w/2-.31),.034,.45,-s*9,()=>cushion(b,0,0,0,s?.38:.42,.124,s?.296:.21,s>0?p.clay:p.olive,.04,true));
  }
}

export function gardenTable(b:Batch,w:number,d:number,p:Palette){
  for(const s of [-1,1]){
    b.turned(s*w*.262,0,.01,[[.01,0],[.104,0],[.11,.022],[.078,.234],[.11,.304]],p.brushedOak,32);
  }
  b.cyl(0,0,.31,w/2,w/2-.018,.046,p.travertine,56,d/w);
  b.at(-w*.25,0,.356,0,()=>{
    b.cyl(0,0,0,.068,.069,.024,p.bronze,28);
    b.cyl(0,0,.024,.047,.051,.133,p.opal,28);
    for(let k=0;k<10;k++){
      const x=.06*Math.cos(k*Math.PI/5),y=.06*Math.sin(k*Math.PI/5);
      b.rod(x,y,.024,x,y,.16,.0035,p.bronze);
    }
    b.cyl(0,0,.16,.064,.068,.012,p.bronze,28);
    b.tube([[-.058,0,.16],[-.055,0,.23],[0,0,.25],[.055,0,.23],[.058,0,.16]],.004,p.bronze);
  });
  for(const s of [-1,1]){
    const x=.145+s*.06,y=s*.045;
    b.cyl(x,y,.356,.051,.051,.006,p.stoolOak,24);
    b.turned(x,y,.362,[[.001,0],[.03,.003],[.037,.11],[.034,.11],[.027,.01],[.001,.01]],p.smokedGlass,24);
  }
}

export function prepCounter(b:Batch,w:number,d:number,p:Palette){
  const {sinkX,sinkW,hob}=outdoorFit,front=-d/2,h=top-slab,stone=p.travertine;
  b.box(0,0,.011,w-.14,d-.10,.103,p.coal);
  b.box(0,front+.043,.10,w-.14,.012,.012,p.glow);
  b.box(0,0,.11,w-.048,d-.052,.025,p.charredOak);
  b.box(0,d/2-.017,.11,w-.048,.034,h-.11,p.charredOak);
  for(const s of [-1,1])b.box(s*(w/2-.014),0,.004,.028,d,h-.004,stone,.003);
  const bay=(w-.06)/3;
  for(const j of [-1,0,1]){
    const x=j*bay;
    if(j!==1)b.box(x+bay/2,.004,.13,.015,d-.071,h-.13,p.gunmetal);
    const stops=j===0?[.115,.39,.64,h]:[.115,h];
    for(let k=1;k<stops.length;k++){
      const z=stops[k-1],height=stops[k]-z;
      b.box(x,front+.037,z,bay-.006,.022,height-.002,p.gunmetal);
      for(let i=0;i<14;i++)
        b.box(x+bay*((i+.5)/14-.5),front+.017,z+.006,bay/14-.006,.019,height-.036,p.brushedOak,.003);
    }
  }
  sinkSlab(b,-w/2,w/2,d,sinkX,sinkW,stone,p,p.brass);
  induction(b,hob.x,hob.y,top,hob.w,p,false,hob.d);
  b.box(0,d/2-.014,top,w,.028,.086,stone,.004);
  b.box(0,d/2-.025,top+.083,w,.05,.014,p.bronze,.003);
  b.box(0,d/2-.039,top+.075,w-.064,.012,.008,p.glow);
}
