import { Box3,Group,Vector3 } from 'three';
import { Batch } from './batch';
import type { M } from './batch';
import { site } from './plan';
import { mainPlan } from './plans';
import { bays,carRect,vehicles,type Parking,type Vehicle } from './parking';
import type { Pt } from './plan';
import { streetMaterials } from './streetMaterials';
import type { StreetBase,StreetMaterials,StreetPhotos } from './streetMaterials';
import { streetPlanting } from './streetPlanting';

// Approximate registration to the street photographs, not cadastral dimensions.
// South is decreasing plan Y. Keep every layer outside the modelled pool deck.
const near=site.front-3.35,far=near-8.15,opposite=far-2.55;
const paving=-.035,road=-.18;
const lamps:Pt[]=[[-3.55,near-1.12],[mainPlan?16.5:13.66,near-1.12],[-1.85,far+1.12],[23.8,far+1.12]];
const pits=[-20.6,-14.35,-6.3,.41,mainPlan?5.35:10.16,17.88,25.35,33.6];
const pitY=site.front-1.54;

function publicWay(b:Batch,m:StreetMaterials){
  function strip(x:number,X:number,y:number,Y:number,top:number,mat:M){
    b.box((x+X)/2,(y+Y)/2,-.41,X-x,Y-y,top+.41,mat);
  }
  for(const [x,X] of mainPlan?[[-104,9],[16,116]]:[[-104,116]]){
    strip(x,X,near,near+.17,paving,m.curb);
    strip(x,X,near+.17,site.front-2.10,paving,m.parking);
  }
  if(mainPlan){
    b.surface(1,1,(u,v)=>[9+7*u,near+.68*v,road+(paving-road)*v],m.curb);
    strip(9,16,near+.68,site.front-2.10,paving,m.parking);
  }
  strip(-104,116,site.front-2.10,site.front-1.99,paving,m.curb);
  strip(-104,116,site.front-1.99,site.front,paving,m.walk);
  strip(-104,116,far,near,road,m.asphalt);
  // Leave the cross street open beyond the right-hand corner and the
  // driveway clear to the left of the apartment block.
  strip(-14.5,-5.8,-54,far,road,m.asphalt);
  strip(-14.5,-5.8,-176,-54,-.06,m.grass);
  for(const [x,X] of [[-104,-14.5],[-5.8,116]]){
    strip(x,X,opposite,far,paving,m.walk);
    strip(x,X,-176,opposite,-.06,m.grass);
  }
  for(const x of [-14.61,-5.69])b.box(x,(far-54)/2,road,.22,54+far,paving-road+.012,m.curb);
  for(const y of [near,far]){
    const hand=y===near?1:-1;
    for(let k=-42;k<51;k++){
      if(y===far&&k< -5&&k>=-15||mainPlan&&y===near&&k>=9&&k<16)continue;
      const ramp=y===far&&k>=14&&k<19;
      b.box(k+.5,y+hand*.091,road,.994,.182,paving-road+.013,k< -2&&k>=-5&&k%2?m.marking:m.curb);
      if(!ramp)b.box(k+.5,y-hand*.093,road,.996,.186,.009,m.curb);
    }
  }
  for(let i=0;i<9;i++)b.box(-3.72,near-.61-i*.87,road+.002,2.48,.40,.006,m.marking);
  for(const x of [-1.65,6.92,16.42,26.12]){
    b.box(x,near-.35,road,.63,.31,.011,m.dark);
    for(let k=-5;k<=5;k++)b.box(x+k*.055,near-.35,road+.011,.018,.31,.004,m.railing);
  }
  for(const x of pits){
    b.box(x,pitY,paving,1.04,.90,.017,m.curb);
    b.box(x,pitY,paving+.017,.91,.78,.007,m.soil);
    b.disc(x,pitY,paving+.026,1.25,1.15,m.shadow);
  }
  for(const [x,y] of lamps){
    const side=y>far+3?1:-1,foot=y+side*1.48;
    b.turned(x,foot,paving,[[.17,0],[.17,.095],[.11,.15],[.087,.65],[.069,.69],[.049,6.55]],m.railing,12);
    b.tube([[x,foot,5.81],[x,foot-side*.55,6.41],[x,y,6.62]],.044,m.railing);
    b.ball(x,y,6.51,.32,.76,.17,m.dark);
    b.ball(x,y,6.475,.27,.60,.08,m.lamp);
  }
  strip(13.65,18.7,-43,opposite,paving,m.curb);
  strip(18.7,23.8,-43,opposite,paving,m.parking);
  for(let i=0;i<9;i++)b.box(21.25,opposite-.55-2.6*i,paving,5.05,.067,.005,m.marking);
  b.box(13.95,opposite-.3,paving,.25,.29,.85,m.terracotta,.02);
  b.box(13.95,opposite-.3,.74,.27,.31,.12,m.dark);
}

function car(b:Batch,m:StreetMaterials,x:number,y:number,z:number,angle:number,paint:M,wagon=false,model?:Vehicle){
  b.at(x,y,z,angle,()=>{
    const tesla=model?.id==='tesla',compact=model?.id==='picanto';
    const back=tesla?-1.01:compact?-1.68:model?.id==='i20'?-1.33:wagon?-1.51:-.86;
    const tail=tesla?-2.01:compact?-1.99:wagon?-1.96:-1.77;
    // The outer faces of the two plates define the template's overall length.
    const span=2*(2.162+.034/2),axle=model?span*model.wheelbase/model.length/2:0;
    const h=model?span*model.height/model.length-.11:wagon?1.55:1.40;
    if(!model)b.disc(0,0,.018,5.68,2.63,m.shadow);
    b.box(0,0,.175,4.28,1.69,.47,paint,.157);
    b.box(-.32,0,.427,3.65,1.768,.487,paint,.156);
    b.box(1.52,0,.427,1.30,1.72,.365,paint,.14);
    const profile=[[tail,.782,.911],[back,.635,h],[.46,.631,h-.023],[1.32,.776,.86],[2.07,.742,.747]];
    for(let i=0;i<profile.length-1;i++){
      const [a,w,t]=profile[i],[A,W,T]=profile[i+1];
      b.surface(4,4,(u,v)=>[a+u*(A-a),(w+u*(W-w))*(2*v-1),
        t+u*(T-t)+.048*Math.sin(Math.PI*v)+(i===1?.068:.016)*Math.sin(Math.PI*u)],i%2&&!(tesla&&i===1)?paint:m.carGlass);
    }
    for(const s of [-1,1]){
      b.surface(4,2,(u,v)=>[(tail+(1.32-tail)*u)*(1-v)+(back+(.46-back)*u)*v,s*(.78-.147*v+.047*Math.sin(v*Math.PI)),
        (.911-.051*u)*(1-v)+(h+.068*Math.sin(Math.PI*u)-.023*u)*v],m.carGlass,1,1,s>0);
      b.tube([[tail,s*.782,.91],[back,s*.636,h],[(back+.46)/2,s*.641,h+.057],[.46,s*.635,h-.023],[1.32,s*.78,.86]],.033,paint,false,14);
      b.rod(-.23,s*.804,.89,-.28,s*.65,h+.026,.04,m.dark,.04,5);
      b.rod(tail,s*.795,.911,1.32,s*.796,.86,.016,m.aluminium);
      b.rod(-1.19,s*.875,.76,1.17,s*.875,.71,.011,m.aluminium);
      b.rod(-.24,s*.887,.81,-.24,s*.874,.32,.007,m.railing);
      b.box(0,s*.862,.194,2.04,.048,.074,m.dark);
      b.ball(.96,s*(model?.84:.90),.94,.24,.20,.13,paint,8);
      for(const u of [-1.12,.11])b.box(u,s*.878,.73,.17,.024,.028,m.aluminium);
      b.box(s*2.162,0,.437,.034,.45,.12,m.plate);
      b.box(2.12,s*.595,.60,.088,.42,tesla?.065:.123,m.pearl,.034);
      b.box(-2.10,s*.662,.61,.13,.32,.18,m.tail,.041);
      for(const u of model?[-axle,axle]:[-1.38,1.35]){
        b.rod(u,s*.705,.321,u,s*.907,.321,.328,m.tyre,.328,18);
        b.tube(Array.from({length:9},(_,i)=>[u+.36*Math.cos(i*Math.PI/8),s*.864,.31+.36*Math.sin(i*Math.PI/8)]),.027,paint,false,12);
        b.rod(u,s*.907,.321,u,s*.917,.321,.217,m.aluminium,.217,16);
        b.rod(u,s*.917,.321,u,s*.919,.321,.174,m.dark,.174,16);
        for(let k=0;k<9;k++){
          const a=k*Math.PI*2/9;
          b.rod(u,s*.928,.321,u+.19*Math.cos(a),s*.926,.321+.19*Math.sin(a),.027,m.aluminium,.013,4);
        }
      }
    }
    if(tesla){
      b.box(2.153,0,.641,.026,1.32,.024,m.pearl);
      b.box(-2.151,0,.718,.027,1.42,.038,m.tail);
    }else b.box(2.161,0,.575,.035,.83,.133,m.dark);
    b.box(2.13,0,.345,.033,1.30,.074,model?m.dark:m.tyre);
  });
}

export function parkedVehicle(m:StreetMaterials,model:Vehicle){
  const b=new Batch(),paint=m.pearl.clone();
  if(model.id==='sportage')paint.color.copy(m.graphite.color);
  if(model.id==='picanto')paint.color.set(0xaa4137);
  if(model.id==='i20')paint.color.set(0x597e91);
  car(b,m,0,0,0,90,paint,model.id!=='tesla',model);
  const body=b.finish(model.name),box=new Box3().setFromObject(body,true),size=box.getSize(new Vector3());
  body.scale.set(model.width/size.x,model.height/size.y,model.length/size.z);
  body.position.y=-box.min.y*body.scale.y;
  b.disc(0,0,.012,model.width+.55,model.length+.72,m.shadow);
  b.attach(body);
  return b.finish(`Parked ${model.name}`);
}

function parkingCars(m:StreetMaterials){
  const group=new Group(),shapes=vehicles.map(v=>parkedVehicle(m,v));
  group.name='Driveway cars';
  // Clones share the same four sets of geometries and materials, even for duplicate models.
  const slots=bays.map((bay,i)=>{
    const slot=new Group();
    slot.name=`${bay.unit} · ${bay.inner?'inner':'street'}`;
    slot.add(...(i?shapes.map(s=>s.clone()):shapes));group.add(slot);
    return slot;
  });
  function update(parking:Parking){
    parking.forEach((car,i)=>{
      const slot=slots[i],r=carRect(i,car);
      slot.visible=!car.removed;
      slot.position.set((r.x+r.X)/2,0,-(r.y+r.Y)/2);
      slot.children.forEach((shape,j)=>{shape.visible=vehicles[j]===car.model;});
    });
  }
  return {group,update};
}

function apartment(b:Batch,m:StreetMaterials){
  function opening(x:number,y:number,z:number,w:number,h:number,lit:boolean,blind=0){
    b.box(x,y+.029,z,w,.068,h,m.railing);
    b.box(x,y+.07,z+.052,w-.104,.028,h-.11,lit?m.lit:m.window);
    const n=Math.max(2,Math.ceil(w/1.12));
    for(let i=1;i<n;i++)b.box(x+w*(i/n-.5),y+.099,z+.046,.052,.042,h-.092,m.aluminium);
    if(lit&&w>2)for(const s of [-1,1])for(let i=0;i<4;i++)
      b.box(x+s*(w*.5-.094-i*.068),y+.092,z+.053,.072,.013,h-.114,i%2?m.blind:m.recess);
    b.box(x,y+.065,z-.045,w+.15,.24,.054,m.cream);
    if(blind){
      b.box(x,y+.11,z+h-blind,w-.072,.044,blind,m.blind);
      for(let k=.08;k<blind;k+=.098)b.box(x,y+.14,z+h-k,w-.074,.024,.022,m.recess);
    }
  }
  function balcony(x:number,w:number,d:number,z:number){
    b.box(x,d/2,z-.24,w,d,.24,m.recess);
    b.box(x,d+.055,z-.24,w+.12,.22,.62,m.sand);
    b.box(x,d+.166,z-.191,w+.15,.065,.075,m.cream);
    b.box(x,d+.05,z+.38,w+.16,.25,.057,m.cream);
    for(const at of [z+.96,z+1.06])b.box(x,d+.084,at,w+.08,.045,.04,m.railing);
    const n=Math.ceil(w/.135);
    for(let j=0;j<=n;j++)b.box(x+w*(j/n-.5),d+.08,z+.41,j%8?.017:.036,.029,.585,m.railing);
    for(const side of [-1,1]){
      const X=x+side*(w/2-.046);
      b.box(X,d/2,z-.23,.19,d,.64,m.sand);
      b.box(X,d/2,z+1.056,.045,d+.12,.044,m.railing);
      for(let j=.06;j<d;j+=.14)b.box(X,j,z+.4,.031,.02,.666,m.railing);
    }
  }
  b.at(5.65,opposite-4.94,0,-3.6,()=>{
    b.box(0,-5.12,2.87,14.78,10.24,9.39,m.cream);
    b.box(0,-6.43,-.08,14.66,7.62,3.03,m.recess);
    b.box(5.77,-.05,-.08,3.22,2.49,13.69,m.cream);
    b.box(-1.31,-1.1,-.08,5.55,2.36,3.09,m.limestone);
    opening(-1.3,.08,.01,2.66,2.60,true);
    for(const x of [-6.89,-4.36,2.95,6.99])b.cyl(x,.08,-.07,.211,.211,2.97,m.cream,12);
    for(const x of [-6.71,-1.58])b.cyl(x,2.24,-.07,.137,.153,9.33,m.cream,16);
    for(let i=0;i<3;i++){
      const z=3+i*3.10;
      opening(5.75,1.195,z+.99,1.26,1.34,i===0,i===2?.38:1.26);
      b.box(5.75,1.29,z+.775,2.12,.37,.16,m.sand);
      b.box(5.75,1.29,z+.923,2.28,.46,.076,m.cream);
      opening(2.32,0,z+.79,2.75,1.54,i===1,i===0?.96:.28);
      opening(-3.62,0,z+.011,5.27,2.55,i!==1,i===1?.62:.16);
      if(i===2){
        b.box(-.53,.86,z,3.73,1.72,3.10,m.cream);
        opening(-.53,1.72,z+.74,3.29,1.63,true,.41);
        b.box(-.53,1.98,z-.21,4.03,.97,.87,m.sand);
        b.box(-.53,1.82,z+2.55,4.09,.48,.68,m.sand);
        balcony(-4.84,4.54,2.79,z);
      }else{
        balcony(-4.16,5.78,2.62,z);
        balcony(1.48,5.42,i===1?2.23:1.68,z);
      }
      const d=i===2?2.19:1.27;
      for(const x of (i===1?[2.05,2.66,3.27]:[-6.26,-5.74])){
        b.cyl(x,d,z,.246,.174,.49,i===1?m.terracotta:m.recess,9);
        for(let j=0;j<15;j++)b.leaf(x,d,z+.459,j*2.4,.26+.076*Math.sin(j),.091,.29+.16*Math.cos(j),j%4?m.leafDark:m.leafLight);
      }
      for(const s of [-1,1])b.at(s*7.39,-4.71,z,-s*90,()=>{
        for(const u of [-2.3,1.39])opening(u,0,.88,1.58,1.37,i===1&&u<0,.49);
      });
    }
    b.box(-.72,-5.2,12.26,10.2,7.82,2.54,m.cream);
    opening(-1.09,-1.29,12.64,5.68,1.64,false,.26);
    b.box(-.72,-5.19,14.80,10.62,8.24,.27,m.sand);
    b.box(.12,-.11,12.12,15.19,.32,.44,m.sand);
    b.box(.12,-.09,12.53,15.32,.42,.095,m.cream);
    b.box(-.73,-4.88,15.07,2.9,3.82,.45,m.cream);
  });
}

function neighbours(b:Batch,m:StreetMaterials){
  const y=site.front;
  b.box(-3.34,y+.53,-.06,6.31,.96,2.76,m.cream);
  b.box(-3.34,y+.047,2.13,5.52,.022,.24,m.window);
  for(let i=0;i<3;i++)b.box(-3.34,y+.48,2.66+i*.073,6.4+.092*i,1.04+i*.11,.072,m.cream);
  b.box(-4.96,y+5.61,-.065,9.38,8.35,6.16,m.cream);
  b.box(-4.96,y+5.61,6.08,9.56,8.48,.22,m.cream);
  b.box(-.15,y+1.49,-.06,.25,2.93,2.76,m.cream);
  b.box(-.15,y+1.49,2.67,.34,3.02,.14,m.cream);
  b.box(-.02,y+1.47,2.15,.022,2.34,.23,m.window);
  for(const x of [-2.36,-5.96]){
    b.box(x,y+1.41,3.51,1.64,.08,1.98,m.window);
    b.box(x,y+1.29,3.34,1.91,.37,.16,m.cream);
  }
  // Lattice and stucco return at the timber-gabled neighbour, not a fence
  // across the front house's sight line.
  const next=site.plotWidth+3.79;
  b.box(next,y+3,-.06,7.14,5.21,2.75,m.cream);
  b.box(site.plotWidth+.15,y+2.29,-.06,.21,2.03,2.74,m.cream);
  for(const s of [-1,1])b.slope(next,y+3.1,3.94,next+s*3.94,y+3.1,2.65,5.78,.15,m.roofTile);
  b.box(next,y+.22,-.06,7.43,.28,.39,m.limestone);
  for(let k=0;k<=4;k++){
    const x=site.plotWidth+.19+k*1.8;
    b.box(x,y+.22,.32,.23,.28,1.31,m.cream);b.box(x,y+.22,1.63,.296,.38,.085,m.sand);
    if(k===4)continue;
    b.box(x+.9,y+.22,1.48,1.61,.106,.086,m.soil);
    for(let j=-4;j<=6;j++){
      const a=Math.max(.12,.12+j*.24),A=Math.min(1.68,1.28+j*.24);
      if(A<=a)continue;
      for(const s of [-1,1])b.rod(x+.9+s*(a-.9),y+.19,.34+a-.12-j*.24,x+.9+s*(A-.9),y+.19,.34+A-.12-j*.24,.029,m.soil,.029,4);
    }
  }
  for(const [x,Y,w,h] of [[-25,-28,16,6.8],[29,-31,13.84,10.1],[43,-24,13,6.68],[-14,-58,23,9.4],[4,-49,12,7.16],[-32,-48,13,9.4],[22,-54,18,12.7]]){
    b.at(x,Y,0,x<0?6:-6,()=>{
      b.box(0,-4.6,-.08,w,9.2,h+.08,m.cream);
      for(const s of [-1,1]){
        b.slope(0,-4.6,h+1.04,0,-4.6+s*5.09,h,w+.98,.18,m.roofTile);
        for(let j=0;j<5;j++)b.box(s*(w/2-.053),-4.6,h+j*.2,.12,9.2-j*1.74,.21,m.cream);
      }
      const side=x<0?1:-1;
      b.at(side*w/2,-4.6,0,-side*90,()=>{
        for(let j=1;j<h-1;j+=3.13){
          for(const u of [-2.61,0,2.61]){
            b.box(u,.022,j,1.19,.07,1.5,m.window);
            b.box(u,.078,j+1,1.23,.059,.51,m.blind);
            b.box(u,.121,j-.056,1.33,.29,.09,m.cream);
          }
          b.box(0,.71,j-.89,4.35,1.51,.78,m.sand);
          b.box(0,1.45,j+.09,4.38,.062,.049,m.railing);
          for(let k=-2;k<=2;k++)b.box(k,1.45,j-.12,.039,.055,.23,m.railing);
        }
      });
      for(let j=1;j<h-1;j+=3.13)for(let i=-2;i<=2;i++){
        const u=i*w*.185;
        b.box(u,.05,j,1.47,.12,1.47,(i+j)%3===0?m.lit:m.window);
        b.box(u,.06,j-.13,1.82,.27,.14,m.sand);
        b.box(u,.13,j,.058,.035,1.5,m.cream);
        if(i===-1||i===1){
          b.box(u,.72,j-.97,4.45,1.54,.83,m.sand);
          b.box(u,1.46,j+.12,4.46,.065,.05,m.railing);
          for(let k=-2;k<3;k++)b.box(u+k,1.46,j-.16,.035,.052,.31,m.railing);
        }
      }
    });
  }
}

export function southStreet(base:StreetBase,photos:StreetPhotos){
  const m=streetMaterials(base,photos,lamps),way=new Batch(),block=new Batch(),plants=new Batch();
  const {tree,shrub,palm,thicket}=streetPlanting(plants,m);
  publicWay(way,m);neighbours(way,m);
  apartment(block,m);
  block.box(5.49,opposite-1.38,-.09,16.21,2.72,1.19,m.soil);
  block.box(5.49,opposite,-.09,16.29,.29,1.22,m.limestone);
  block.box(5.49,opposite,1.13,16.36,.37,.084,m.sand);
  for(const x of [-2.54,13.53]){
    block.box(x,opposite-2.03,-.09,.27,4.03,1.22,m.limestone);
    block.box(x,opposite-2.03,1.13,.33,4.08,.081,m.sand);
  }
  for(const [x,h] of [[-1.61,3.2],[-.39,4.1],[.81,3.26],[2.17,3.43],[7.98,3.37],[9.24,4.48],[11.27,5.71],[12.49,3.65]])
    shrub(x,opposite-.89,1.1,1.66,h);
  for(let i=0;i<16;i++)shrub(-1.9+i,opposite-.43,1.10,1.21,.65+.26*(i%3));
  tree(4.15,opposite-1.36,1.10,4.57,true);
  palm(-1.01,opposite-1.89,1.10,7.92);palm(-17.46,-20.9,0,7.92);palm(26.48,-21.72,0,6.58);
  pits.forEach((x,i)=>tree(x,pitY,paving+.023,[5.4,4.68,5.86,5.24,4.75,5.11,4.58,5.59][i]));
  for(const [x,y] of [[-22,-21.5],[-27,-22],[-16,-31],[-4.1,-28],[24.52,-23],[30,-24],[34,-21],[39,-22],[-4,-39],[16,-41],[22,1],[-9,2]])
    tree(x,y,-.06,5.23+Math.cos(x)*1.17,true);
  // Keep the sight lines down the side street and the parking aisle layered
  // even from the top terrace, above the nearer tree crowns.
  for(let i=-8;i<=9;i++)thicket(i*5.57,-49.3+3*Math.sin(i),-.08,7.3,4.83+2.3*Math.cos(i*2.42));
  for(const [x,y,h] of [[-18,-24,3.1],[-20,-23,2.64],[-23.6,-25,3.47],[-16.1,-38,4.77],[-4.4,-30,4.86],
    [24,-22.26,3.1],[25.6,-26,4.66],[19.26,-40,3.7],[28,-20.48,2.04],[31.1,-20.67,2.78],[-2.8,site.front+.98,3.87]])
    thicket(x,y,-.04,4.57,h);
  for(const side of [-1,1]){
    const x=side<0?-27:33;
    way.box(x,opposite-.09,-.08,18,.27,.92,m.limestone);
    way.box(x,opposite-.09,.84,18,.36,.087,m.sand);
  }
  car(way,m,.58,far+1.19,road,181,m.graphite);
  car(way,m,11.43,far+1.15,road,178,m.pearl,true);
  car(way,m,mainPlan?19.6:15.63,near-1.16,road,0,m.graphite);
  car(way,m,21.3,opposite-1.83,paving,0,m.graphite,true);
  car(way,m,21.3,opposite-4.40,paving,0,m.pearl);
  car(way,m,-19.42,near-1.16,road,0,m.pearl);
  const group=way.finish('Yaakov Dori street');
  group.add(block.finish('Opposite residence'),plants.finish('Street planting'));
  return {group,setNight:m.setNight,foliage:{hedge:m.hedge,crown:m.crown},parking:mainPlan?parkingCars(m):undefined};
}
