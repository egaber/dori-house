import { Batch } from './batch';
import { random } from './materials';
import type { Palette } from './materials';
import { site,trees } from './plan';

function olive(b:Batch,x:number,y:number,h:number,seed:number,p:Palette){
  const r=random(seed), S=h/3.5;
  b.at(x,y,.012,0,()=>{
    b.disc(0,0,.014,2.0*S,1.46*S,p.shadow);
    b.rod(0,0,0,.08*S,-.03*S,.83*S,.126*S,p.bark,.102*S,12);
    for(let j=0;j<7;j++){
      const a=j*2.399+r()*.70,rad=(.64+r()*.50)*S, bx=Math.cos(a)*rad,by=Math.sin(a)*rad,base=(1.68+r()*.59)*S;
      b.rod(.08*S,-.03*S,.8*S,bx*.52,by*.52,base*.74,.077*S,p.bark,.044*S);
      b.rod(bx*.52,by*.52,base*.74,bx,by,base,.046*S,p.bark,.022*S);
      for(let k=0;k<8;k++){
        const a2=r()*6.28,dist=(.22+r()*.54)*S,tx=bx+Math.cos(a2)*dist,ty=by+Math.sin(a2)*dist,tz=base+(.27+r()*.58)*S;
        b.rod(bx,by,base,tx,ty,tz,.018*S,p.bark,.005*S,5);
        for(let q=0;q<31;q++){
          const ang=r()*6.28,off=Math.sqrt(r())*.34*S, lx=tx+Math.cos(ang)*off,ly=ty+Math.sin(ang)*off,lz=tz+(r()-.47)*.44*S;
          b.leaf(lx,ly,lz,ang,(.10+r()*.14)*S,(.052+r()*.062)*S,(r()-.40)*.27*S,[p.leaf,p.leafLight,p.leafDark][q%3]);
        }
      }
    }
  });
}
function grassClump(b:Batch,x:number,y:number,s:number,seed:number,p:Palette){
  const r=random(seed);
  for(let j=0;j<27;j++){
    const a=r()*6.28,v=r()*.12*s;b.leaf(x+Math.cos(a)*v,y+Math.sin(a)*v,.035,a,(.13+r()*.27)*s,(.018+r()*.038)*s,(.24+r()*.36)*s,j%3?p.leafLight:p.leaf);
  }
}
export function garden(p:Palette){
  const b=new Batch(),context=new Batch(),studio=new Batch(),boundary=new Batch(),neighbours=new Batch();
  // Ground outside the plot must not cap the basement or its two open lightwells.
  context.box(-100,11,-.36,200,400,.32,p.grass);context.box(115,11,-.36,200,400,.32,p.grass);
  context.box(7.5,128.1,-.36,15,200,.32,p.grass);context.box(7.5,-8.60,-.36,15,5.6,.32,p.pavers);
  context.box(7.5,-111.4,-.36,15,200,.32,p.grass);
  for(const x of [-.035,15.035])studio.box(x,11.15,-3.22,.07,34.02,3.225,p.concrete);
  for(const y of [-5.835,28.135])studio.box(7.5,y,-3.22,15.13,.07,3.225,p.concrete);
  studio.box(7.5,11,-3.25,200,200,.025,p.roof);
  boundary.box(-.095,11.15,-.06,.18,33.9,1.30,p.plaster);boundary.box(15.09,11.15,-.06,.18,33.9,1.30,p.plaster);
  boundary.box(7.5,28.18,-.06,15.36,.18,1.49,p.plaster);boundary.box(7.5,28.18,1.43,15.39,.22,.06,p.stone);
  for(let j=0;j<5;j++)boundary.box(7.50,28.15,1.55+j*.08,14.98,.058,.040,p.walnut);
  const f=site.yardFeature,fx=(f.x+f.X)/2,fy=(f.y+f.Y)/2;
  b.box(fx,fy,-.158,7,3.5,.10,p.water);
  for(const y of [f.y-.075,f.Y+.075])b.box(fx,y,-.12,7.30,.15,.15,p.stone);
  for(const x of [f.x-.075,f.X+.075])b.box(x,fy,-.12,.15,3.5,.15,p.stone);
  for(let j=0;j<4;j++)b.box(10.03,20.78+j*1.41,.006,2.29,.89,.032,p.pavers);
  for(let j=0;j<5;j++)b.box(14.03,8.3+j*1.61,.011,1.26,.94,.038,p.pavers);
  for(const [x,y,h,seed] of trees){
    olive(b,x,y,h,seed,p);
    b.cyl(x,y,.012,.53,.53,.04,p.stone,36);b.cyl(x,y,.052,.455,.45,.012,p.walnut,36);
  }
  for(let j=0;j<28;j++)grassClump(b,.46+j*.514,27.68,.73+(j%4)*.11,j+733,p);
  for(let j=0;j<12;j++)grassClump(b,14.68,16.9+j*.88,1.12-(j%3)*.10,j+5,p);
  for(const [x,y,h,s] of [[-5,33,5.2,103],[6,38,5.65,177],[18,33,5.3,217],[2,-13,4.6,197],[13,-16,5.1,93]])olive(neighbours,x,y,h,s,p);
  for(const [x,y,h,s] of [[17.5,10.7,4.5,367],[19.2,15.4,5.8,291],[16.9,17.7,3.32,913],[-3.3,17.6,4.54,423],[11,31,4.2,516]])
    olive(neighbours,x,y,h,s,p);
  return {site:b.finish('Site and garden'),boundary:boundary.finish('Proposed boundary walls'),context:context.finish('Surrounding ground'),neighbours:neighbours.finish('Illustrative surroundings'),studio:studio.finish('Study plinth')};
}
