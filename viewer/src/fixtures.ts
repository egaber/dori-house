import type { Batch } from './batch';
import type { Palette } from './materials';
import type { Id, Item, Level, Pt } from './plan';
import { centralHearth,tvTop,withCentralWall,type CentralDesign } from './centralDesign';
import { screenFit } from './media';
import { eastBankFace } from './eastKitchen';
import { inside,placedPoint } from './plan';
import { withEntry } from './entry';
import { withFurniture,type Poses } from './furniture';
import { ceilingPlan,type CeilingPlan } from './ceiling';
import { spinPendant } from './kitchen';
import { ceilingSupport } from './navigation';
import type { Ceiling,EntryDesign,HeightDesign } from './homeDesign';
import { bridgeDeck } from './levels';
import { vault } from './roof';
import { activePlan } from './options';

interface Spot {at:Pt; aim:Pt; height:number; intensity:number; mount?:number; fixture?:'downlight'|'pendant'}
interface Slot {at:Pt; length:number; angle:number; mount?:number}
interface Wash extends Slot {height:number; source:'hearth'|'niche'|'slot'|'globe'|'perimeter'}

const globeBase=1.23,slotHalo=1.58;
export function opalFloorLamp(b:Batch,w:number,d:number,p:Pick<Palette,'black'|'travertine'|'bronze'|'opal'>){
  const foot=d*.49,bottom=1.50-w,rim=.009,r=w/2-rim;
  b.cyl(0,0,0,foot-.010,foot-.010,.012,p.black,36);
  b.turned(0,0,0,[[0,.012],[foot-.005,.012],[foot,.018],[foot,.222],[foot-.004,.228],[0,.228]],p.travertine,48);
  b.cyl(0,0,.228,.022,.025,.012,p.bronze,32);
  b.cyl(0,0,.24,.009,.012,bottom-.24,p.black,20);
  b.cyl(0,0,bottom-.025,.013,.013,.033,p.bronze,24);
  b.tube(Array.from({length:40},(_,j)=>{
    const a=j*Math.PI/20;
    return [r*Math.cos(a),0,bottom+w/2+r*Math.sin(a)];
  }),rim,p.black,true,80);
  b.turned(0,0,globeBase,[[.027,.201],[.027,.211],[.014,.218],[.014,.261],[0,.261]],p.bronze,28);
  b.ball(0,0,globeBase,.208,.208,.208,p.opal,48);
}

// Coordinates are fixture centre lines, not offsets from the camera.
const ceiling:Record<Id,Pt[]>={
  G:[[5.01,13.6],[8.28,12.15],[3.3,4.55],[1.57,1.58],[5.04,1.58],[10.35,8.7],[7.51,8.22],[8.33,6.43]],
  B:[[1.62,13.24],[5.45,13.38],[9.67,14.23],[8.77,9.44],[10.62,10.91],[3.24,5.42],[7.78,13.75],[8.43,4.72]],
  F:[[2.1,13.86],[5.9,15.1],[7.93,11.3],[10.8,14.5],[10.78,8.6],[7.38,4.7],[4.12,5.4],[1.8,2.2]],
  A:[[7.3,2.7],[9.5,1.25],[2.38,2.1],[2.3,8.65],[8.9,8.6],[5.17,10.65],[8.8,5.53],[5.18,7.41]],
};
const studyCeiling:Partial<Record<Id,Pt[]>>={
  G:[[2.42,14.48],[8.24,11.53],[3.3,4.55],[1.57,1.58],[5.04,1.58],[7.14,4.92],[9,5.2],
    [10.55,8.97],[7.94,10.34],[8.22,8.11],[5.30,9.91],[9.12,14.08]],
  B:[[1.62,13.24],[5.45,13.38],[9.67,14.23],[8.77,9.90],[10.62,10.91],[3.24,5.42],[7.51,14.88],[8.43,4.72],[7.72,11.58]],
};
function hearthSpots(i:Item,main=false):Spot[]{
  // Even with the office removed, the new pair is mounted under solid ceiling.
  const offset=i===centralHearth||main&&i.a===0?-1.90:-.92;
  return [-.64,.64].map(x=>({at:placedPoint(i,x,offset),aim:placedPoint(i,x,-.13),height:1.44,intensity:3.45}));
}
// A linear light crossing the edge of a lowered panel follows both ceiling planes.
function mountedSlots(l:Level,slots:Slot[],{zones,dropAt}:CeilingPlan){
  if(!zones.length)return slots;
  return slots.flatMap(slot=>{
    const {at:[x,y],angle,length}=slot,a=angle*Math.PI/180,u=Math.cos(a),v=Math.sin(a);
    const at=(t:number):Pt=>[x+u*t,y+v*t];
    const cuts=new Set([-length/2,length/2]);
    for(const {r} of zones){
      if(Math.abs(u)>.0001)for(const edge of [r.x,r.X]){
        const t=(edge-x)/u;
        if(Math.abs(t)<length/2&&at(t)[1]>=r.y&&at(t)[1]<=r.Y)cuts.add(t);
      }
      if(Math.abs(v)>.0001)for(const edge of [r.y,r.Y]){
        const t=(edge-y)/v;
        if(Math.abs(t)<length/2&&at(t)[0]>=r.x&&at(t)[0]<=r.X)cuts.add(t);
      }
    }
    const points=[...cuts].sort((a,b)=>a-b);
    const spans:{start:number;end:number;mount:number}[]=[];
    for(let j=1;j<points.length;j++){
      const start=points[j-1],end=points[j],last=spans.at(-1);
      if(end-start<.00001)continue;
      const mount=l.clear-dropAt(at((start+end)/2));
      if(last?.mount===mount)last.end=end;
      else spans.push({start,end,mount});
    }
    return spans.flatMap(({start,end,mount})=>end-start<.015?[]:[{at:at((start+end)/2),length:end-start,angle,mount}]);
  });
}
export function fixtures(l:Level,swap=false,entry?:EntryDesign&Poses&Partial<CentralDesign&HeightDesign>,mode:Ceiling=entry??'none'){
  const plan=ceilingPlan(l,mode),{dropAt}=plan;
  // The comparison sheets' basement adds two washrooms beside the switchback shaft.
  const extra:Pt[]=l.id==='B'&&!l.main&&activePlan.id!=='placement'?[[1.62,10.25],[3.70,10.30]]:[];
  const points=l.sketch?studyCeiling[l.id]??ceiling[l.id]:ceiling[l.id];
  const spots:Spot[]=[...points,...extra].map(at=>({at,aim:at,height:0,intensity:l.id==='B'?11:5.6}));
  const slots:Slot[]=[],washes:Wash[]=[],speakers:{at:Pt;mount:number}[]=[];
  let support:ReturnType<typeof ceilingSupport>|undefined;
  if(l.id==='G'){
    slots.push(l.sketch?{at:[10.01,11.22],length:1.74,angle:0}:{at:[9.4,11.61],length:3.65,angle:0});
    slots.push(l.openAbove
      ?{at:[(bridgeDeck.x+bridgeDeck.X)/2,bridgeDeck.y+.55],length:2.24,angle:0}
      :l.sketch?{at:[5.88,14.46],length:1.62,angle:90}:{at:[5.88,13.83],length:1.76,angle:90});
  }else if(l.id==='F'){
    slots.push({at:[5.74,13.19],length:2.62,angle:0},{at:[9.42,6.45],length:4.04,angle:0});
  }else if(l.id==='A'){
    const {soffit,ridge,ridgeBase,purlins}=vault(l);
    for(const spot of spots){
      spot.mount=soffit(spot.at[0])-.133;
      spot.intensity*=(spot.mount/l.clear)**2;
    }
    slots.push({at:[ridge,8.65],length:2.28,angle:90,mount:ridgeBase});
    for(const {x,base} of purlins)slots.push({at:[x,1.94],length:2.55,angle:90,mount:base});
  }else slots.push(l.sketch?{at:[10.01,11.45],length:2.08,angle:0}:{at:[9.46,11.16],length:2.83,angle:0});
  const items=withCentralWall(l,entry,entry?.furniture?withFurniture(l,entry):l.items);
  for(const {unit:i,bench,cubbies} of withEntry(l,entry,items)){
    if(i.deleted)continue;
    if(i.k==='downlight'||i.k==='pendant'||i.k==='speaker'){
      support??=ceilingSupport(l);
      if(!support.some(r=>inside(r,i.x,i.y)))continue;
      const at:Pt=[i.x,i.y],mount=l.id==='A'?vault(l).soffit(i.x)-.133:l.clear-dropAt(at);
      if(i.k==='speaker')speakers.push({at,mount});
      else spots.push({at,aim:at,height:0,intensity:i.k==='pendant'?4.2:6.2,mount:mount-i.mountCm/100,fixture:i.k});
    }else if(bench){
      const {seat,soffit,opening}=bench;
      washes.push({source:'niche',at:placedPoint(i,(seat.x+seat.X)/2,-i.d*.28),angle:i.a,length:opening-.074,height:soffit-.035});
    }else if(cubbies){
      washes.push({source:'niche',at:placedPoint(i,0,cubbies.front+.065),angle:i.a,length:i.w-.09,height:cubbies.light});
    }else if(i.k==='media'&&i.style===1){
      if(i!==centralHearth||screenFit(i.w,tvTop(l,entry?.tvHeight)).fire)
        washes.push({source:'hearth',at:placedPoint(i,0,-i.d/2-.014),angle:i.a,length:i.w*.68,height:.39});
      spots.push(...hearthSpots(i,l.main));
    }else if(i.k==='lamp'&&i.style===1){
      const scale=i.editScale??1;
      washes.push({source:'globe',at:[i.x,i.y],height:(globeBase-.004)*scale,length:.14*scale,angle:i.a});
    }else if(i.k==='kitchen'){
      const at=placedPoint(i,0,-.86),opening=l.openAbove;
      let length=i.w-.54;
      if(i.fit==='return'){at[0]+=.49;length-=.98;}
      if(opening&&i.a===0&&inside(opening,at[0]-i.w/2,at[1])){
        // Fit the east kitchen strip and its glow under the remaining ceiling.
        const span=at[0]+i.w/2-opening.X;
        at[0]=opening.X+span/2;
        length=(span-.54)/slotHalo;
      }
      if(l.eastKitchen&&i.fit==='window-run'){
        const trim=Math.max(0,at[0]+length/2-eastBankFace+.14);
        at[0]-=trim/2;length-=trim;
      }
      if(length>0)slots.push({at,length,angle:i.a});
      if(i.fit==='sink-niche')washes.push({source:'niche',at:placedPoint(i,0,.03),height:1.545,length:i.w-2.48,angle:i.a});
      if(i.fit==='appliance-wall')washes.push({source:'niche',at:placedPoint(i,-i.w/2+1.27-(swap?1.475:0),-.12),height:1.94,length:1.12,angle:i.a});
    }
  }
  for(const s of spots)if(s.mount===undefined){
    const drop=dropAt(s.at);
    if(drop)s.mount=l.clear-drop;
  }
  const mounted=mountedSlots(l,slots,plan);
  for(const slot of mounted)washes.push({...slot,source:'slot',height:(slot.mount??l.clear)-.026});
  if(plan.led)for(const {axis,line,lo,hi,out} of plan.edges()){
    if(hi-lo<.02)continue;
    const mid=(hi+lo)/2,edge=line+out*.007;
    washes.push({source:'perimeter',at:axis==='x'?[mid,edge]:[edge,mid],angle:axis==='x'?0:90,length:hi-lo,height:l.clear-plan.drop+.018});
  }
  return {spots,slots:mounted,washes,speakers,dropAt};
}

function spotFittings(l:Level,b:Batch,p:Palette,spots:Spot[],dropAt:CeilingPlan['dropAt']){
  for(const {at:[x,y],height,mount,fixture} of spots){
    const z=mount??(l.clear-dropAt([x,y]));
    if(fixture==='pendant'){
      const top=l.id==='A'?vault(l).soffit(x):l.clear-dropAt([x,y]);
      b.at(x,y,0,0,()=>spinPendant(b,0,top,.18,p,p.brass,z));
      continue;
    }
    if(l.id==='A')b.cyl(x,y,z-.008,.058,.058,.177,p.white,32);
    const pair=!fixture&&height===0&&l.id==='G'&&y>10;
    for(const u of pair?[-.113,.113]:[0]){
      b.cyl(x+u,y,z-.008,.061,.059,.008,p.trim,32);
      b.cyl(x+u,y,z-.011,.049,.048,.006,p.black,32);
      b.cyl(x+u,y,z-.013,.033,.030,.004,p.bronze,32);
      b.cyl(x+u,y,z-.014,.024,.026,.003,p.led,28);
      b.disc(x+u,y,z-.017,.46,.46,p.halo);
    }
  }
}
export function centralFittings(l:Level,b:Batch,p:Palette,ceiling:Ceiling='none'){
  spotFittings(l,b,p,hearthSpots(centralHearth),ceilingPlan(l,ceiling).dropAt);
}
export function downlights(l:Level,b:Batch,p:Palette,ceiling:Ceiling='none'){
  const {spots,slots,speakers,washes,dropAt}=fixtures(l,false,undefined,ceiling);
  spotFittings(l,b,p,spots,dropAt);
  for(const {at:[x,y],mount} of speakers){
    b.cyl(x,y,mount-.012,.12,.12,l.id==='A'?.20:.012,p.white,40);
    b.cyl(x,y,mount-.014,.106,.106,.003,p.gunmetal,40);
    for(let n=0;n<9;n++){
      const r=.01+n*.011;
      b.turned(x,y,mount-.015,[[r-.003,0],[r+.003,0],[r+.003,.002]],p.trim,40);
    }
  }
  for(const {at:[x,y],angle,length,mount} of slots)b.at(x,y,mount??(l.clear-dropAt([x,y])),angle,()=>{
    b.box(0,0,-.011,length,.046,.011,p.gunmetal,.002);
    b.box(0,0,-.013,length-.014,.029,.005,p.led,.002);
    b.disc(0,0,-.015,length*slotHalo,.50,p.halo);
  });
  for(const {at:[x,y],angle,length,height,source} of washes)if(source==='perimeter')b.at(x,y,height,angle,()=>{
    b.box(0,0,-.012,length,.014,.012,p.trim);
    b.box(0,0,-.019,length,.011,.007,p.led);
    b.disc(0,0,-.021,length,.19,p.coveGlow);
    b.disc(0,0,l.clear-height-.001,length,.34,p.coveGlow);
  });
}
