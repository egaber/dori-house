import { stop } from './plan';
import type { Item,Level,Stop } from './plan';
import { isYardView,yardStop,type YardId } from './yardPlans';
import { homeGaps,homeItem,homeLine,isAddedItem } from './structure';

export interface LivingDesign {
  northSofa:'plan'|'glass'|'garden';
  chairLayout:'tv'|'sofa'|'split';
  coffeeGap:number;
}
export const livingKeys=['northSofa','chairLayout','coffeeGap'] as const;
export const defaultLiving:LivingDesign={northSofa:'plan',chairLayout:'tv',coffeeGap:45};
export const minCoffeeGap=35,maxCoffeeGap=60;
export function readLiving(params:URLSearchParams):LivingDesign{
  const northSofa=params.get('northSofa'),chairs=params.get('chairLayout'),gap=Number(params.get('coffeeGap'));
  if(northSofa!=='glass'&&northSofa!=='garden')return {...defaultLiving};
  return {
    northSofa,chairLayout:chairs==='sofa'||chairs==='split'?chairs:'tv',
    coffeeGap:Number.isInteger(gap)&&gap>=minCoffeeGap&&gap<=maxCoffeeGap?gap:defaultLiving.coffeeGap,
  };
}
export function writeLiving(params:URLSearchParams,d:LivingDesign){
  for(const k of livingKeys){
    if(d.northSofa==='plan'||d[k]===defaultLiving[k])params.delete(k);
    else params.set(k,String(d[k]));
  }
}

export const sideLiving=(l:Level)=>l.id==='G'&&!l.cinema&&!l.central&&!l.sketch&&!l.main;
// Identified by the drawn position, so a piece moved in the plan editor keeps its role.
// Copies added in the editor are ordinary furniture.
export const northSeat=(l:Level,i:Item)=>sideLiving(l)&&!isAddedItem(i)&&homeItem(i).y>9&&
  (i.k==='sofa'||i.k==='entryArmchair'||i.k==='coffee'||(i.k==='rug'&&i.style===0));
const face=(i:Item,x:number,y:number,target:Item):Item=>
  ({...i,x,y,a:Math.atan2(target.x-x,y-target.y)*180/Math.PI});

export function livingPieces(l:Level,items=l.items){
  // Identify the pieces by their original positions, even after a manual move.
  const parts=items.filter((_,j)=>northSeat(l,l.items[j]));
  return {sofa:parts.find(i=>i.k==='sofa')!,chairs:parts.filter(i=>i.k==='entryArmchair'),
    table:parts.find(i=>i.k==='coffee')!,rug:parts.find(i=>i.k==='rug')!};
}

// Use the fixed north pane on the TV side of the house, not the central garden door.
export function livingRoom(l:Level,d:LivingDesign){
  const {sofa:couch,chairs:pair,table:coffee,rug:mat}=livingPieces(l);
  const tv=l.items.find(i=>i.k==='media'&&homeItem(i).y>9)!;
  const east=tv.a===-90,wall=l.walls.find(w=>w.axis==='x'&&homeLine(w)===16.05)!;
  // A pane removed in the plan editor still sets where the presets face.
  const id=east?'G03':'G01',glass=wall.gaps.find(g=>g.id===id)??homeGaps(wall).find(g=>g.id===id)!;
  const x=glass.at+glass.w/2,back=wall.line-wall.t/2-.10,mid=back-1.85;
  const moved=d.northSofa!=='plan',side=east?1:-1,dir=d.northSofa==='garden'?-1:1;
  const sofa=moved?{...couch,x,y:mid+dir*(back-mid-couch.d/2),a:dir===1?0:180}:couch;
  const table=moved?{...coffee,x,y:sofa.y-dir*((sofa.d+coffee.d)/2+d.coffeeGap/100)}:coffee;
  const rug=moved?{...mat,x,y:mid}:mat;
  const chairs=pair.map((chair,j)=>{
    if(!moved)return chair;
    if(d.chairLayout==='sofa'||(d.chairLayout==='split'&&j===1)){
      const offset=d.chairLayout==='split'?side*.46:(j===0?-.69:.69);
      return face(chair,x+offset,mid-dir*1.33,sofa);
    }
    // The west TV is farther from the glass. Allow room for the deeper diagonal backs.
    const row=east?(dir===1?[13.04,14.23]:[13.69,14.86]):[mid-dir*1.10,mid+dir*.19];
    return face(chair,x-side*(east?1.74:1.59),d.chairLayout==='split'?mid:row[j],tv);
  });
  const positions=new Map<Item,Item>([[couch,sofa],[coffee,table],[mat,rug],[pair[0],chairs[0]],[pair[1],chairs[1]]]);
  // A preset places the pieces itself; plan editor moves shift them from there.
  if(moved)for(const [source,placed] of positions){
    const home=homeItem(source);
    positions.set(source,{...placed,x:placed.x+source.x-home.x,y:placed.y+source.y-home.y,a:placed.a+source.a-home.a});
  }
  return {sofa:positions.get(couch)!,chairs:pair.map(c=>positions.get(c)!),table:positions.get(coffee)!,rug:positions.get(mat)!,tv,east,glass,x,mid,positions};
}
export function withLiving(l:Level,d:LivingDesign){
  if(!sideLiving(l)||d.northSofa==='plan')return l.items;
  const {positions}=livingRoom(l,d);
  return l.items.map(i=>positions.get(i)??i);
}

export const livingOverview='North seating',livingAbove='Seating from above',livingChairs='Living armchairs';
export function livingViews(l:Level){
  const {x,mid,east}=livingRoom(l,defaultLiving);
  const overview=east?stop(livingOverview,[7.08,11.38],[x,mid],-.46,94,72):
    stop(livingOverview,[6.36,14.68],[x,mid-.70],-.36,92,68);
  // In the west bay the comparison also includes the original sofa and dining set.
  return [overview,stop(livingAbove,east?[6.64,14.85]:[5.34,15.26],[x,east?mid:mid-.99])];
}

// These original camera marks are in the path of the rearranged seating.
export function livingStop(l:Level,s:Stop,d:LivingDesign&{yard?:YardId}):Stop{
  if(l.id==='G'&&isYardView(s.name))return yardStop(s,d.yard);
  if(!sideLiving(l)||d.northSofa==='plan')return s;
  if(s.name==='Stair profile'&&s.pos[0]===8.30)return {...s,pos:[8,11.78]};
  if(s.name==='Opal floor lamp')return {...s,pos:s.look[0]>6?[8.65,14.56]:[3.54,11.62]};
  if(s.name==='TV & fireplace'&&s.look[0]<6)return {...s,pos:[3.51,11.76]};
  if(s.name===livingChairs){
    const {chairs,east}=livingRoom(l,d);
    const [x,y]=east?[11.07,13.95]:[.86,13.82];
    // Aim between their bearings, including when one chair is much closer in Split.
    const angles=chairs.map(c=>Math.atan2(c.y-y,Math.abs(c.x-x)));
    const angle=(angles[0]+angles[1])/2;
    return stop(livingChairs,[x,y],[x+(east?-1:1)*Math.cos(angle),y+Math.sin(angle)],
      d.chairLayout==='tv'?-.34:-.5,d.chairLayout==='split'?99:72,d.chairLayout==='tv'?57:70);
  }
  return s;
}
