import { rect } from './plan';

// Metres, body width excluding mirrors. The two tandem pairs face sheet north.
export const vehicles=[
  {id:'tesla',name:'Tesla Model Y',length:4.790,width:1.920,height:1.624,wheelbase:2.890},
  {id:'sportage',name:'Kia Sportage',length:4.515,width:1.865,height:1.645,wheelbase:2.680},
  {id:'picanto',name:'Kia Picanto',length:3.595,width:1.595,height:1.485,wheelbase:2.400},
  {id:'i20',name:'Hyundai i20',length:4.065,width:1.775,height:1.450,wheelbase:2.580},
] as const;
export type Vehicle=typeof vehicles[number];
export const bayWidth=2.40,bayLength=5,walkWidth=1.10;
// Align the left edge to the finished face of the divider, not the dashed line inside it.
const left=9.29,split=-.76,right=left+bayWidth+walkWidth;
export const driveway=rect(left,split-bayLength,right+bayWidth,split+bayLength);
export const walkCenter=left+bayWidth+walkWidth/2;
export const bays=[true,false].flatMap(inner=>[left,right].map((x,lane)=>({
  inner,unit:lane?'North':'South',mate:lane+(inner?2:0),
  x:x+bayWidth/2,y:split+(inner?1:-1)*bayLength/2,
})));

interface Car {model:Vehicle;dx:number;dy:number;removed:boolean}
export type Parking=readonly Car[];
export const defaultParking:Parking=vehicles.map(model=>({model,dx:0,dy:0,removed:false}));
export function carRect(index:number,{model,dx,dy}:Car){
  const x=bays[index].x+dx/100,y=bays[index].y+dy/100;
  return rect(x-model.width/2,y-model.length/2,x+model.width/2,y+model.length/2);
}

// Offsets are integer centimetres from the bay centre. A car can use the vacant
// part of its tandem lane, but cannot pass the other car or enter the footpath.
export function carLimits(parking:Parking,index:number){
  const {inner,mate}=bays[index],{model,removed}=parking[index],other=parking[mate];
  const halfCm=(metres:number)=>Math.floor(metres*50+1e-6);
  const side=halfCm(bayWidth-model.width),end=halfCm(bayLength-model.length);
  const gap=halfCm(2*bayLength-model.length-other.model.length);
  const back=removed||other.removed?end+bayLength*100:Math.max(-end,gap+(inner?-1:1)*other.dy);
  return rect(-side,inner?-back:-end,side,inner?end:back);
}
export function changeCar(parking:Parking,index:number,change:Partial<Car>):Parking{
  const next=parking.slice();
  next[index]={...parking[index],...change};
  // On a restore or a larger model, move the companion only if strictly necessary.
  for(const i of [index,bays[index].mate]){
    const r=carLimits(next,i),car=next[i];
    const dx=Math.max(r.x,Math.min(r.X,Math.round(car.dx))),dy=Math.max(r.y,Math.min(r.Y,Math.round(car.dy)));
    if(car.dx!==dx||car.dy!==dy)next[i]={...car,dx,dy};
  }
  const a=parking[index],b=next[index];
  if(a.model===b.model&&a.removed===b.removed&&a.dx===b.dx&&a.dy===b.dy)return parking;
  return next;
}
export function onePerUnit(parking:Parking,selected:number):Parking{
  return parking.map((car,i)=>{
    const {inner,mate}=bays[i],other=parking[mate];
    if(car.removed!==other.removed)return car;
    const keep=!car.removed&&(i===selected||mate===selected)?i===selected:inner;
    return {...car,removed:!keep};
  });
}

function encode(parking:Parking){
  return parking.map(c=>`${c.removed?'~':''}${c.model.id}.${c.dx}.${c.dy}`).join('_');
}
export function writeParking(params:URLSearchParams,parking:Parking){
  const value=encode(parking);
  if(value===encode(defaultParking))params.delete('parking');
  else params.set('parking',value);
}
export function readParking(value:string|null):Parking|null{
  if(value===null)return defaultParking;
  const cars:Car[]=[];
  for(const slot of value.split('_')){
    const m=/^(~?)(\w+)\.(-?\d{1,3})\.(-?\d{1,3})$/.exec(slot);
    const model=vehicles.find(v=>v.id===m?.[2]);
    if(!m||!model)return null;
    cars.push({model,dx:Number(m[3]),dy:Number(m[4]),removed:!!m[1]});
  }
  if(cars.length!==bays.length||encode(cars)!==value)return null;
  for(const [i,{dx,dy}] of cars.entries()){
    const r=carLimits(cars,i);
    if(dx<r.x||dx>r.X||dy<r.y||dy>r.Y)return null;
  }
  return cars;
}
