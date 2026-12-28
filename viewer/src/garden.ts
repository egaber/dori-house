import { BufferAttribute,Mesh } from 'three';
import { Batch } from './batch';
import { random } from './materials';
import type { Palette } from './materials';
import { pools,site,trees } from './plan';
import { mainPlan } from './plans';
import { courtyard } from './courtyard';
import type { Foliage } from './courtyard';
import { streetPlanting } from './streetPlanting';

export type Canopy={leaves:Batch;spray:ReturnType<typeof streetPlanting>['spray']};
export function olive(b:Batch,x:number,y:number,h:number,seed:number,p:Palette,canopy?:Canopy){
  const r=random(seed), S=h/3.5;
  function leaves(batch:Batch,tx:number,ty:number,tz:number){
    for(let q=0;q<31;q++){
      const ang=r()*6.28,off=Math.sqrt(r())*.34*S, lx=tx+Math.cos(ang)*off,ly=ty+Math.sin(ang)*off,lz=tz+(r()-.47)*.44*S;
      batch.leaf(lx,ly,lz,ang,(.10+r()*.14)*S,(.052+r()*.062)*S,(r()-.40)*.27*S,[p.leaf,p.leafLight,p.leafDark][q%3]);
    }
  }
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
        if(canopy){
          // Both crowns share the same branch tips. Their separate batches are in world coordinates.
          const X=x+tx,Y=y+ty,Z=tz+.012;
          leaves(canopy.leaves,X,Y,Z);
          canopy.spray(X,Y,Z+.09*S,1.12*S,.87*S,a2,false);
          canopy.spray(X,Y,Z,.86*S,.68*S,a2+1.57,k%4===0);
        }else leaves(b,tx,ty,tz);
      }
    }
  });
}
export function grassClump(b:Batch,x:number,y:number,s:number,seed:number,p:Palette){
  const r=random(seed);
  for(let j=0;j<27;j++){
    const a=r()*6.28,v=r()*.12*s;b.leaf(x+Math.cos(a)*v,y+Math.sin(a)*v,.035,a,(.13+r()*.27)*s,(.018+r()*.038)*s,(.24+r()*.36)*s,j%3?p.leafLight:p.leaf);
  }
}
function swimmingPools(p:Palette){
  const b=new Batch(),basin=new Batch();
  for(const f of pools){
    const x=(f.x+f.X)/2,y=(f.y+f.Y)/2,w=f.X-f.x,d=f.Y-f.y;
    basin.box(x,y,-.158,w,d,.10,p.water);
    for(const edge of [f.y-.075,f.Y+.075])b.box(x,edge,-.12,w+.30,.15,.15,p.stone,.006);
    for(const edge of [f.x-.075,f.X+.075])b.box(edge,y,-.12,.15,d,.15,p.stone,.006);
  }
  const {x,Y}=site.southPool;
  for(const u of [x+.27,x+.77]){
    b.tube([[u,Y+.075,.028],[u,Y+.075,.40],[u,Y+.02,.56],[u,Y-.13,.56],[u,Y-.19,.40],[u,Y-.19,-.11]],.019,p.chrome,false,32);
    b.cyl(u,Y+.075,.031,.043,.048,.016,p.chrome,24);
  }
  b.box(x+.52,Y-.19,-.029,.50,.062,.022,p.steel,.006);
  const group=b.finish('Garden and south pools'),water=basin.finish('Pool water');
  // The rear pool brightens the same material over its steps. These basins are one tone.
  for(const mesh of water.children)if(mesh instanceof Mesh){
    const {geometry}=mesh;
    geometry.setAttribute('color',new BufferAttribute(new Float32Array(geometry.attributes.position.count*4).fill(1),4));
  }
  return group.add(...water.children);
}
export function garden(p:Palette,foliage:Foliage){
  const b=new Batch(),context=new Batch(),studio=new Batch(),boundary=new Batch(),neighbours=new Batch();
  const leaves=new Batch(),crowns=new Batch(),corner=new Batch();
  const materials={...foliage,trunk:p.bark,bark:p.bark,leaf:p.leaf,leafDark:p.leafDark};
  const {spray}=streetPlanting(crowns,materials);
  // Ground outside the plot must not cap the basement or its two open lightwells.
  for(const x of [-100,site.plotWidth+100]){
    context.box(x,site.front+100,-.36,200,200,.32,p.grass);
    neighbours.box(x,site.front-100,-.36,200,200,.32,p.grass);
  }
  const {plotWidth:w,front,yardEnd}=site,cx=w/2,cy=(front+yardEnd)/2,depth=yardEnd-front;
  context.box(cx,yardEnd+100,-.36,w,200,.32,p.grass);
  neighbours.box(cx,front-2.8,-.36,w,5.6,.32,p.pavers);
  neighbours.box(cx,front-105.6,-.36,w,200,.32,p.grass);
  for(const x of [-.035,w+.035])studio.box(x,cy,-3.22,.07,depth+.12,3.225,p.concrete);
  for(const y of [front-.035,yardEnd+.035])studio.box(cx,y,-3.22,w+.13,.07,3.225,p.concrete);
  studio.box(cx,11,-3.25,200,200,.025,p.roof);
  // Main draws its own garden walls inside the rear plot line; see yard.ts.
  if(mainPlan)boundary.box(-.095,(front+16.16)/2,-.06,.18,16.16-front,1.30,p.plaster);
  else{
    for(const x of [-.095,w+.09])boundary.box(x,cy,-.06,.18,depth,1.30,p.plaster);
    boundary.box(cx,28.18,-.06,w+.36,.18,1.49,p.plaster);boundary.box(cx,28.18,1.43,w+.39,.22,.06,p.stone);
    for(let j=0;j<5;j++)boundary.box(cx,28.15,1.55+j*.08,w-.02,.058,.040,p.walnut);
  }
  if(!mainPlan)for(let j=0;j<3;j++)b.box(5.27,-1.12-j*.72,.006,1.16,.54,.026,p.pavers,.008);
  if(!mainPlan)for(let j=0;j<4;j++)b.box(10.20,.64+j*.67,.006,1.12,.52,.026,p.pavers,.008);
  if(!mainPlan){
    for(let j=0;j<4;j++)b.box(10.03,20.78+j*1.41,.006,2.29,.89,.032,p.pavers);
    for(let j=0;j<5;j++)b.box(14.03,8.3+j*1.61,.011,1.26,.94,.038,p.pavers);
  }
  // The nursery grows Main's front olive; see frontGarden.ts.
  for(const [x,y,h,seed] of trees){
    b.cyl(x,y,.012,.53,.53,.04,p.stone,36);
    if(mainPlan)continue;
    olive(b,x,y,h,seed,p,{leaves,spray});
    b.cyl(x,y,.052,.455,.45,.012,p.walnut,36);
  }
  if(!mainPlan){
    for(let j=0;j<28;j++)grassClump(b,.46+j*.514,27.68,.73+(j%4)*.11,j+733,p);
    for(let j=0;j<12;j++)grassClump(b,14.68,16.9+j*.88,1.12-(j%3)*.10,j+5,p);
  }
  for(const [x,y,h,s] of [[-5,33,5.2,103],[6,38,5.65,177],[18,33,5.3,217],[2,-13,4.6,197],[13,-16,5.1,93]])olive(neighbours,x,y,h,s,p);
  for(const [x,y,h,s] of [[17.5,10.7,4.5,367],[19.2,15.4,5.8,291],[16.9,17.7,3.32,913],[-3.3,17.6,4.54,423],[11,31,4.2,516]])
    olive(neighbours,x,y,h,s,p);
  // The hedge runs off the top and left of the rear photograph. Continue it
  // around the corner without obscuring the real gate or the neighbour's roof.
  const edge=streetPlanting(corner,materials),r=random(794);
  edge.shrub(.04,27.94,0,1.21,7.1);
  for(let i=0;i<10;i++){
    const x=i*.43,z=6.01+.3*Math.sin(1.24*i)+.23*r();
    edge.spray(x,28.04,z,1.58+.52*r(),1.38+.44*r(),r()*.36-.18,true,.4);
    edge.spray(x,27.86,z+.34,1.71+.48*r(),1.07+.43*r(),r()*.48-.24,false,.53);
  }
  const plot=b.finish('Site and garden'),plain=leaves.finish('Olive leaves'),photo=crowns.finish('Olive sprays'),rear=corner.finish('Rear hedge');
  plot.add(plain,photo,rear);
  function selectFoliage(detailed:boolean,walk:boolean){
    plain.visible=!detailed;photo.visible=detailed;rear.visible=detailed&&walk;
  }
  selectFoliage(false,false);
  return {court:courtyard(p,foliage),site:plot,selectFoliage,water:swimmingPools(p),boundary:boundary.finish('Proposed boundary walls'),context:context.finish('Surrounding ground'),neighbours:neighbours.finish('Illustrative surroundings'),studio:studio.finish('Study plinth')};
}
