import type { Batch } from './batch';
import type { Palette } from './materials';
import type { Id, Level, Pt } from './plan';
import { placedPoint } from './plan';
import { benchLayout } from './entry';

interface Spot {at:Pt; aim:Pt; height:number; intensity:number}
interface Slot {at:Pt; length:number; angle:number}
interface Wash extends Slot {height:number; source:'hearth'|'niche'|'slot'}

// Coordinates are fixture centre lines, not offsets from the camera.
const ceiling:Record<Id,Pt[]>={
  G:[[5.01,13.6],[8.28,12.15],[3.3,4.55],[1.57,1.58],[5.04,1.58],[10.35,8.7],[7.51,8.22],[8.33,6.43]],
  B:[[1.62,13.24],[5.45,13.38],[9.67,14.23],[8.77,9.44],[10.62,10.91],[3.24,5.42],[7.78,13.75],[8.43,4.72]],
  F:[[2.1,13.86],[5.9,15.1],[7.93,11.3],[10.8,14.5],[10.78,8.6],[7.38,4.7],[4.12,5.4],[1.8,2.2]],
  A:[[7.3,2.7],[9.5,1.25],[2.45,2.15],[2.3,9],[8.9,8.6],[5.65,10.65],[8.8,5.3],[5.67,7.41]],
};
export function fixtures(l:Level){
  const spots:Spot[]=ceiling[l.id].map(at=>({at,aim:at,height:0,intensity:l.id==='B'?11:5.6}));
  const slots:Slot[]=[],washes:Wash[]=[];
  if(l.id==='G'){
    slots.push({at:[9.4,11.61],length:3.65,angle:0},{at:[3.44,7.16],length:3.53,angle:0});
    slots.push({at:[5.88,13.83],length:1.76,angle:90});
  }else if(l.id==='F'){
    slots.push({at:[5.74,13.19],length:2.62,angle:0},{at:[9.42,6.45],length:4.04,angle:0});
  }else if(l.id==='A'){
    for(const side of [-1,1])slots.push({at:[5.67+side*.34,8.36],length:1.76,angle:90});
    slots.push({at:[8.33,.82],length:3.41,angle:0});
  }else slots.push({at:[9.46,11.16],length:2.83,angle:0});
  for(const i of l.items){
    if(i.k==='entryCloset'){
      const {seat,soffit,opening}=benchLayout(i.w,i.d,l.clear,i.style===1);
      washes.push({source:'niche',at:placedPoint(i,(seat.x+seat.X)/2,-i.d*.28),angle:i.a,length:opening-.074,height:soffit-.035});
    }else if(i.k==='media'&&i.style===1){
      washes.push({source:'hearth',at:placedPoint(i,0,-i.d/2-.014),angle:i.a,length:i.w*.68,height:.39});
      for(const x of [-.64,.64])spots.push({at:placedPoint(i,x,-.92),aim:placedPoint(i,x,-.13),height:1.44,intensity:3.45});
    }else if(i.k==='kitchen'&&i.fit!=='low-galley'){
      slots.push({at:placedPoint(i,0,-.86),length:i.w-.54,angle:i.a});
      if(i.fit==='appliance-wall')washes.push({source:'niche',at:placedPoint(i,-i.w/2+1.27,-.12),height:1.94,length:1.12,angle:i.a});
    }
  }
  for(const slot of slots)washes.push({...slot,source:'slot',height:l.clear-.026});
  return {spots,slots,washes};
}

export function downlights(l:Level,b:Batch,p:Palette){
  const {spots,slots}=fixtures(l),z=l.clear;
  for(const {at:[x,y],height} of spots){
    const pair=height===0&&l.id==='G'&&y>10;
    for(const u of pair?[-.113,.113]:[0]){
      b.cyl(x+u,y,z-.008,.061,.059,.008,p.trim,32);
      b.cyl(x+u,y,z-.011,.049,.048,.006,p.black,32);
      b.cyl(x+u,y,z-.013,.033,.030,.004,p.bronze,32);
      b.cyl(x+u,y,z-.014,.024,.026,.003,p.led,28);
      b.disc(x+u,y,z-.017,.46,.46,p.halo);
    }
  }
  for(const {at:[x,y],angle,length} of slots)b.at(x,y,z,angle,()=>{
    b.box(0,0,-.011,length,.046,.011,p.gunmetal,.002);
    b.box(0,0,-.013,length-.014,.029,.005,p.led,.002);
    b.disc(0,0,-.015,length*1.58,.50,p.halo);
  });
}
