import { H,rect,win } from './plan';
import type { FittedKitchen,Item,Level,Wall } from './plan';

export type Island=Extract<FittedKitchen,{k:'island'}>;
export type KitchenRun=Extract<FittedKitchen,{k:'kitchen'}>;
export const maxPull=34;
export const tucked:readonly number[]=[0,0,0,0,0,0];
export interface GardenDesign {
  islandEnd:'waterfall'|'oak'|'fluted';
  worktop:'quartz'|'marble';
  islandFront:'oak'|'glass';
  glazing:'plan'|'panorama';
  stools:readonly number[];
}
export function readDesign(params:URLSearchParams):GardenDesign{
  const end=params.get('islandEnd'),stools=params.get('stools')?.split(',').map(Number);
  return {
    islandEnd:end==='oak'||end==='fluted'?end:'waterfall',
    worktop:params.get('worktop')==='marble'?'marble':'quartz',
    islandFront:params.get('islandFront')==='glass'?'glass':'oak',
    glazing:params.get('glazing')==='panorama'?'panorama':'plan',
    stools:stools?.length===6&&stools.every(n=>Number.isInteger(n)&&n>=0&&n<=maxPull)?stools:tucked,
  };
}
export function writeDesign(params:URLSearchParams,d:GardenDesign){
  const defaults=readDesign(new URLSearchParams());
  for(const key of ['islandEnd','worktop','islandFront','glazing'] as const){
    if(d[key]===defaults[key])params.delete(key);else params.set(key,d[key]);
  }
  if(d.stools.some(Boolean))params.set('stools',d.stools.join(','));
  else params.delete('stools');
}

export const isGardenIsland=(i:Item):i is Island&{fit:'oak'}=>i.k==='island'&&i.fit==='oak';
export const isGardenRun=(l:Level,i:Item)=>l.id==='G'&&i.k==='kitchen'&&i.fit!=='low-galley';

export function hobZones({x,y,w,d}:{x:number;y:number;w:number;d:number}){
  const cols=w>.45?2:1,rad=d>.45?.091:cols===1?.066:.079;
  return Array.from({length:cols*2},(_,j)=>({
    x:x+(Math.floor(j/2)-(cols-1)/2)*w*.50,y:y+(j%2?1:-1)*d*.233,rad,
  }));
}

export function wallFit(i:KitchenRun,garden:boolean){
  const {w,fit}=i,l=-w/2,r=w/2,tall=fit==='appliance-wall',small=fit==='window-run';
  const workLeft=tall?l+.675+1.19:l,hand=i.a===-90?-1:1;
  const sinkX=tall?workLeft+(r-workLeft)*.34:small?(garden?hand:1)*(l+w*.34):-w*.11;
  const hob=garden?{x:hand*(r-.80),y:0,w:.60,d:.50}:small?{x:r-.38,y:.012,w:.32,d:.43}:null;
  return {l,r,workLeft,sinkX,sinkW:garden||!small?.575:.445,hob};
}

// Work from the dining end toward the hob. The two east-wall kitchens are mirrored.
export function islandLayout(i:Island){
  const {w,d}=i,hand=i.a===-90?-1:1,seatEnd=-w/2,cookEnd=w/2;
  const start=seatEnd+.43,deep=seatEnd+1.335,last=cookEnd-.052;
  const face=-d/2+.38,spine=d/2-.38,back=d/2-.038;
  const wineW=.42,wineX=last-.014-wineW/2;
  const displayEnd=wineX-wineW/2-.014;
  const hob={x:hand*(cookEnd-.365),y:d*.14,w:.30,d:.50};
  return {hand,seatEnd,cookEnd,start,deep,last,face,spine,back,wineW,wineX,displayEnd,hob};
}
export function frontBody(i:Island){
  const back=i.d/2-.026,front=-i.d/2+Math.min(.30,i.d*.275);
  return {front,back,cy:(front+back)/2,depth:back-front,w:i.w-.060};
}
export function islandSeats(i:Island,pulls:readonly number[]=tucked){
  const {w,d}=i;
  function seat(x:number,y:number,a:number){
    const sideways=Math.abs(a)===90,u=sideways?.245:.209,v=sideways?.209:.245;
    return {x,y,a,bounds:rect(x-u,y-v,x+u,y+v)};
  }
  if(i.fit==='pine')return Array.from({length:6},(_,j)=>seat((j-2.5)*w/6,-d/2-.072,180));
  const {hand,seatEnd}=islandLayout(i);
  // The two end seats occupy the corners; start the opposing pairs past their legs.
  const inset=(index:number)=>.085-pulls[index]/100;
  const side=(index:number,offset:number,sign:number)=>seat(hand*(seatEnd+offset),sign*(d/2-inset(index)),sign===1?0:180);
  const end=(index:number,sign:number)=>seat(hand*(seatEnd+inset(index)),sign*.25,hand*90);
  return [end(0,1),side(1,.56,1),side(2,1.06,1),side(3,1.06,-1),side(4,.56,-1),end(5,-1)];
}

export const isGardenWall=(l:Level,w:Wall)=>l.id==='G'&&w.axis==='x'&&w.line===16.05;
export function gardenFront(l:Level,glazing:GardenDesign['glazing']){
  const walls=l.walls.filter(w=>isGardenWall(l,w));
  if(glazing==='plan'||!walls.length)return walls;
  const {lo,line,t}=walls[0],hi=walls[walls.length-1].hi;
  const glass=win('Panorama',lo+t,hi-lo-2*t,l.clear,0,true);
  return [H(line,lo,hi,t,[{...glass,slider:{lo:4.62,hi:7.35}}])];
}
export function visibleWalls(l:Level,glazing:GardenDesign['glazing']){
  return l.id==='G'&&glazing==='panorama'
    ?[...l.walls.filter(w=>!isGardenWall(l,w)),...gardenFront(l,glazing)]:l.walls;
}
