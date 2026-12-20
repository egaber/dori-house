import { MathUtils } from 'three';
import { Batch } from './batch';
import { random } from './materials';
import type { Palette } from './materials';
import type { Rect } from './plan';
import { bins,driveGate,foyer,gardenGate,poolBed,southBeds,southWalls } from './south';
import { mainPlan } from './plans';
import { bays,bayLength,bayWidth,driveway } from './parking';
import { streetPlanting } from './streetPlanting';
import type { StreetMaterials } from './streetMaterials';

export type Foliage=Pick<StreetMaterials,'hedge'|'crown'>;
const middle=(r:Rect)=>(r.x+r.X)/2;
const gateTrack=gardenGate.Y+.12;
const lintel=2.24;

function gates(b:Batch,p:Palette){
  const pedestrian=new Batch();
  for(const gate of [gardenGate,driveGate]){
    const entry=gate===gardenGate,center=middle(gate),width=gate.X-gate.x;
    const h=lintel,y=entry?gateTrack:gate.y+.08;
    for(const x of [gate.x-.12,gate.X+.12]){
      b.box(x,gate.y+.11,-.04,.24,.22,h+.04,p.travertine,.004);
      b.box(x,gate.y+.222,.44,.064,.022,1.28,p.gunmetal);
      b.box(x,gate.y+.236,.48,.014,.008,1.2,p.led);
    }
    b.box(center,gate.y+.16,h,width+.48,.32,.074,p.gunmetal,.004);
    b.box(center,gate.y+.27,h-.01,width,.023,.01,p.led);
    const panel=entry?pedestrian:b,span=entry?width+.16:width;
    // A continuous dark backing closes the sight lines between the timber fins.
    panel.box(center,y,.034,span,.054,h-.055,p.gunmetal);
    const n=entry?18:44,step=span/n;
    for(let j=0;j<n;j++){
      const x=center-span/2+step*(j+.5);
      for(const side of [-1,1])panel.box(x,y+side*.038,.066,step-.014,.025,h-.13,entry?p.stairOak:p.charredOak);
    }
    if(entry){
      const x=gate.x+.13;
      for(const z of [.59,1.65])panel.box(x,y+.084,z,.026,.081,.027,p.bronze);
      panel.box(x,y+.129,.51,.032,.036,1.25,p.bronze,.006);
    }else panel.box(center,y+.051,.04,.013,.009,h-.08,p.bronze);
  }
  return pedestrian.finish('South pedestrian gate');
}

function planting(p:Palette,foliage:Foliage){
  const b=new Batch(),r=random(814);
  const {spray,palm,shrub}=streetPlanting(b,{...foliage,trunk:p.bark,bark:p.bark,leaf:p.leaf,leafDark:p.leafDark});
  // Overlapping evergreen crowns on separate, slightly leaning stems. Keep
  // the lowest growth inside the narrow strip between the wall and the coping.
  function screen(length:number,base:number,variation:number){
    const count=Math.ceil(length/.54),step=length/count;
    for(let i=0;i<count;i++){
      const x=(i+.5)*step,h=base+r()*variation+.21*Math.sin(2*i),lean=(r()-.5)*.36;
      b.rod(x,0,.11,x+lean,0,h-.40,.044,p.bark,.012,7);
      const layers=Math.ceil(h/.78);
      for(let k=0;k<layers;k++){
        const t=(k+.5)/layers,z=.28+(h-.63)*t,low=z<3.25;
        for(let side=-1;side<=1;side++){
          const a=side*(low?.075:.37)+(r()-.5)*.09;
          const width=(1.02+.40*r())*(1-.26*t**5);
          spray(x+t*lean+side*.13,side*.04,z+.18*r(),width,.99+.48*r(),a,side!==1||r()>.38,low?.16:.55);
        }
      }
    }
  }
  const line=(poolBed.y+poolBed.Y)/2;
  b.at(poolBed.x,line,0,0,()=>screen(poolBed.X-poolBed.x,5.04,1.02));
  b.at(.22,-.79,0,-90,()=>screen(4.45,2.76,1.36));
  b.at(14.61,-5.43,0,90,()=>screen(12.10,2.35,1.43));
  palm(.44,line,.12,5.73);palm(7.07,line,.12,5.07);
  shrub(9.94,-5.10,.12,1.07,3.42);palm(10.09,-5.06,.12,4.28);

  // Train the foliage across the lintels, above the sliding leaf and its track.
  for(const gate of [gardenGate,driveGate]){
    const n=Math.ceil((gate.X-gate.x)/.36);
    for(let i=0;i<=n;i++){
      const x=gate.x+(gate.X-gate.x)*i/n,y=gate.y+.20;
      const h=.60+.39*r()+.29*Math.cos(2.4*i);
      spray(x,y,lintel+.31,.86,.64,.14*r(),true,.4);
      spray(x,y+.035,lintel+.42+h*.48,1.27,h+.57,.26*r(),i%3!==0);
      spray(x,y+.075,lintel+.33+h,1.41,h+.19,-.32*r(),false);
    }
  }

  // Folded, arching bird-of-paradise leaves break up the finer evergreen canopy.
  function fan(x:number,y:number,size:number){
    for(let i=-4;i<=4;i++){
      const reach=(i*.19+(r()-.5)*.24)*size,stem=(.22+.45*r())*size;
      const h=(1.08-.16*Math.abs(i)+.37*r())*size,half=(.085+.067*r())*size;
      const u=x+reach*.30,z=.12+stem,bend=.068+r()*.10;
      b.rod(x,y,.12,u,y+.016,z,.012,p.leafDark,.007,6);
      const blade=(t:number,s:number):[number,number,number]=>{
        const bow=Math.sin(t*Math.PI),w=(s*2-1)*half*bow**.65;
        return [u+reach*t+w*h,y+.016+bow*bend+Math.abs(w)*.6,z+h*t+.23*size*bow-w*reach];
      };
      b.surface(8,4,blade,i%3?p.leaf:p.leafDark);
      b.surface(8,4,blade,i%2?p.leafDark:p.leafLight,1,1,true);
      b.surface(8,1,(t,s)=>{
        const [a,d,c]=blade(t,.49+s*.02);
        return [a,d+.003,c];
      },p.leafLight);
    }
    for(let i=0;i<18;i++)b.leaf(x+(r()-.5)*.35,y,.12,r()*Math.PI,.10+r()*.16,.04,.14+r()*.46,p.leafLight);
    for(let j=0;j<3;j++){
      const u=x+(r()-.5)*.56,z=.12+(.46+r()*.39)*size;
      b.rod(x,y,.12,u,y+.155,z,.005,p.leaf,.003,5);
      for(let k=0;k<5;k++)b.leaf(u,y+.155,z,k*1.26,.045,.033,.018+r()*.043,p.chalk);
    }
  }
  for(const [x,h] of [[.78,.98],[1.59,.54],[2.32,.79],[3.17,1.16],[4.08,.51],[5.24,1.05],[6.13,.59],[6.93,.92]])
    fan(x,poolBed.Y-.136,h);
  fan(9.98,-4.91,.84);
  for(let j=0;j<7;j++)b.at(14.53,-4.78+j*1.72,0,90,()=>fan(0,0,.78+r()*.49));
  return b.finish('South planting · evergreen screen, palms and broad leaves');
}

function entrance(b:Batch,p:Palette){
  for(const r of bins){
    const x=middle(r),y=(r.y+r.Y)/2;
    b.box(x,y,.115,.60,.74,.91,p.leafDark,.057);
    b.box(x,y,1.02,.66,.815,.075,p.leaf,.025);
    b.box(x,r.Y-.035,1.095,.43,.045,.04,p.coal,.012);
    for(const s of [-1,1])b.rod(x+s*.25,y+.25,.114,x+s*.31,y+.25,.114,.113,p.coal,.113,16);
  }
  for(let x=foyer.X-.45;x>foyer.x;x-=.45)b.box(x,(foyer.y+foyer.Y)/2,0,.008,foyer.Y-foyer.y,.003,p.concrete);
  for(let y=foyer.Y-.45;y>foyer.y;y-=.45)b.box(middle(foyer),y,0,foyer.X-foyer.x,.008,.003,p.concrete);
  // Flush inlays stop at the edges of the lightwell. The steel grate stays exposed.
  for(const {x,y,inner} of bays){
    for(const s of [-1,1]){
      const end=y+s*bayLength/2;
      for(const side of [-1,1])b.box(x+side*(bayWidth/2-.19),end,.003,.38,.043,.004,p.chalk);
    }
    const edge=x+(x<foyer.X?1:-1)*bayWidth/2;
    const length=inner&&x<foyer.X?2.58:bayLength;
    b.box(edge,y-bayLength/2+length/2,0,.05,length,.005,p.travertine);
  }
  const leaves=new Batch(),r=random(36);
  for(let j=0;j<26;j++)for(let i=0;i<7;i++)
    leaves.leaf(driveway.x-.59+(r()-.5)*.26,-4.60+j*.176,0,r()*6.28,.12+r()*.11,.048,.12+r()*.24,i%2?p.leaf:p.leafLight);
  return leaves.finish('South planted strip');
}

export function courtyard(p:Palette,foliage:Foliage){
  const b=new Batch();
  const height=mainPlan?1.25:2.01;
  for(const wall of southWalls){
    b.block(wall,-.05,height+.05,p.plaster);
    b.block(wall,height,.016,p.gunmetal);
    b.block(wall,height+.016,.053,p.travertine);
  }
  for(const bed of southBeds){
    b.block(bed,.01,.105,p.travertine);
    b.box(middle(bed),(bed.y+bed.Y)/2,.115,bed.X-bed.x-.048,bed.Y-bed.y-.048,.006,p.walnut);
  }
  const gate=mainPlan?undefined:gates(b,p),plants=mainPlan?entrance(b,p):planting(p,foliage);
  const group=b.finish(mainPlan?'South entry and parking':'South garden walls and gates');
  group.add(plants);
  if(gate)group.add(gate);
  function position(walking:boolean,x:number,y:number){
    if(!gate)return false;
    const distance=Math.hypot(y-gateTrack,Math.max(0,gardenGate.x-x,x-gardenGate.X));
    const slide=walking?(gardenGate.X-gardenGate.x+.16)*(1-MathUtils.smoothstep(distance,.32,1.12)):0;
    if(slide===gate.position.x)return false;
    gate.position.x=slide;return true;
  }
  return {group,plants,gate,position};
}
