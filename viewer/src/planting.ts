import { random } from './materials';
import type { HerbKind } from './plants';
import type { SpeciesId } from './foliage';
import { isScreen,type TreeId,type YardTree } from './trees';
import { groundAt,yard,yardGrounds,yardPlan,type YardId,type YardPlan } from './yardPlans';

/** What grows in a garden, in plan metres. Tall plants stand at the walls, low ones at the edges. */
export interface Shrub {id:SpeciesId;x:number;y:number;h:number;r:number;turn:number}
/** A tree in one of the places for trees. */
export interface Seedling extends Shrub {slot:string}
/** A plant trained on a garden wall. `turn` points it into the garden. */
export interface Climber {id:SpeciesId;x:number;y:number;turn:number;width:number;height:number}
export interface Clump {kind:HerbKind;x:number;y:number;size:number;turn:number;hue:number;stretch:number;level?:number}
/** Leaves of one picture that have dropped under the trees. */
export interface Litter {picture:string;length:number;tint:[number,number,number];spots:Omit<Clump,'kind'>[]}
export interface Planting {trees:Seedling[];shrubs:Shrub[];climbers:Climber[];clumps:Clump[];litter:Litter[]}

/** The scanned or grown plant that stands for each kind of tree. */
export const grownAs:Record<TreeId,SpeciesId>={willow:'willow',olive:'olive',carob:'shade',pistache:'feather',lemon:'citrus',orange:'orange',pomegranate:'pomegranate',lagerstroemia:'myrtle',laurel:'column'};
/** A tree as the nursery needs it. Its turn belongs to the place, so a tree that comes back looks the same. */
export const seedling=({slot,kind,x,y,h,r}:YardTree):Seedling=>
  ({slot,id:grownAs[kind],x,y,h,r:r*(isScreen(kind)?1.15:1.25),turn:Number(slot.split('.')[1]??1)*2.4+x});

/** Soft noise from 0 to 1 over the plan. */
export function drift(seed:number){
  const h=(i:number,j:number)=>{const v=Math.sin(i*127.1+j*311.7+seed*17.3)*43758.5453;return v-Math.floor(v);},s=(t:number)=>t*t*(3-2*t);
  return (x:number,y:number)=>{
    const i=Math.floor(x),j=Math.floor(y),u=s(x-i),v=s(y-j);
    return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v;
  };
}
/** Radius kept free around each plant, the open bed it needs and the size it grows to. */
const habit:Record<HerbKind,{room:number;clear:number;size:[number,number]}>={
  fountain:{room:.36,clear:.27,size:[.78,1.02]},agapanthus:{room:.30,clear:.22,size:[.80,1.05]},lavender:{room:.25,clear:.16,size:[.82,1.12]},
  arum:{room:.33,clear:.25,size:[.75,1.0]},fern:{room:.28,clear:.18,size:[.78,1.08]},
  gazania:{room:.17,clear:.09,size:[.85,1.15]},vinca:{room:.16,clear:.09,size:[.80,1.10]},mondo:{room:.15,clear:.07,size:[.75,1.15]},
};
type Beds=Pick<Planting,'shrubs'|'climbers'|'clumps'>;
const sown=new Map<YardId,Beds>();
/** Another tree changes nothing in the beds around it. `ivy` leaves out the climbers that a green wall replaces. */
export function plantingFor(y:YardPlan,trees:readonly YardTree[]=y.trees,ivy=true):Planting{
  let beds=sown.get(y.id);
  if(!beds)sown.set(y.id,beds=sow(yardPlan(y.id)));
  const climbers=ivy?beds.climbers:beds.climbers.filter(c=>c.id!=='ivy');
  return {...beds,climbers,trees:trees.map(seedling),litter:litterFor(y,trees,climbers)};
}
function sow(y:YardPlan):Beds{
  const seed=y.id.length*31+y.id.charCodeAt(0),r=random(9000+seed),patch=drift(seed),pitch=.13;
  const bed=(u:number,v:number)=>groundAt(y,u,v)==='bed';
  const spots:{x:number;y:number;clear:number;wall:number;shade:boolean;q:number}[]=[];
  for(const g of yardGrounds)for(let v=g.y+pitch/2;v<g.Y;v+=pitch)for(let u=g.x+pitch/2;u<g.X;u+=pitch){
    const x=u+(r()-.5)*.09,Y=v+(r()-.5)*.09;
    if(!bed(x,Y))continue;
    let clear=0;
    for(const d of [.07,.11,.16,.22,.28,.35,.43,.52]){
      // A wall behind a plant is not a path in front of it.
      const free=Array.from({length:10},(_,k)=>k*Math.PI/5).every(a=>{
        const U=x+Math.cos(a)*d,V=Y+Math.sin(a)*d;
        return U<yard.x||U>yard.X||V>yard.Y||bed(U,V);
      });
      if(!free)break;
      clear=d;
    }
    if(!clear)continue;
    const shade=Y<yard.y||y.trees.some(t=>t.kind!=='olive'&&Math.hypot(t.x-x,t.y-Y)<t.r*.62);
    spots.push({x,y:Y,clear,wall:Math.min(x-yard.x,yard.X-x,yard.Y-Y),shade,q:r()});
  }
  const taken=[...y.trees.map(t=>({x:t.x,y:t.y,room:isScreen(t.kind)?.40:.20})),
    ...y.fittings.filter(f=>f.k==='shower').map(f=>({x:f.x,y:f.y,room:.45}))];
  const fits=(x:number,v:number,room:number)=>taken.every(t=>Math.hypot(t.x-x,t.y-v)>(t.room+room)*.88);
  const order=[...spots].sort((a,b)=>a.q-b.q),shrubs:Shrub[]=[],clumps:Clump[]=[];
  for(const s of order){
    if(s.clear<.35||s.wall>.85||s.shade&&s.y>yard.y||!fits(s.x,s.y,.50))continue;
    const flowering=patch(s.x*.34+5,s.y*.34)>.5,h=.72+.42*r();
    shrubs.push({id:flowering?'plumbago':'pittosporum',x:s.x,y:s.y,h,r:.42+.12*r(),turn:r()*6.28});
    taken.push({x:s.x,y:s.y,room:.46});
  }
  const grow=(choose:(s:typeof spots[number],n:number)=>HerbKind|undefined)=>{
    for(const s of order){
      const kind=choose(s,patch(s.x*.62,s.y*.62));
      if(!kind)continue;
      const {room,clear,size:[low,high]}=habit[kind];
      if(s.clear<clear||!fits(s.x,s.y,room))continue;
      clumps.push({kind,x:s.x,y:s.y,size:low+(high-low)*r(),turn:r()*6.28,hue:r()*1.2-.6,stretch:.88+.26*r()});
      taken.push({x:s.x,y:s.y,room});
    }
  };
  // The same plant in one drift, then the next: tall clumps, lavender, and carpets along the edges.
  grow((s,n)=>s.shade?(n>.5?'arum':'fern'):n<.30?'agapanthus':n>.72?'fountain':undefined);
  grow((s,n)=>s.shade?undefined:n<.36?'agapanthus':'lavender');
  grow((s,n)=>s.shade?(n>.45?'vinca':'mondo'):n>.60?'gazania':n>.36?'mondo':'vinca');
  clumps.push(...boxed(y,r));
  return {shrubs,climbers:climbersFor(y,r),clumps};
}

/** Raised planters and the bowl on the terrace table. */
function boxed(y:YardPlan,r:()=>number):Clump[]{
  const out:Clump[]=[],kinds=['lavender','vinca','gazania','fern'] as const;
  y.fittings.forEach((f,i)=>{
    const a=f.a*Math.PI/180,at=(u:number,v:number)=>({x:f.x+u*Math.cos(a)-v*Math.sin(a),y:f.y+u*Math.sin(a)+v*Math.cos(a)});
    if(f.k==='dining')for(const u of [-.21,0,.21])out.push({kind:u?'lavender':'fern',...at(u,0),size:u?.44:.40,turn:r()*6.28,hue:r()-.5,stretch:u?.80:1,level:.772});
    if(f.k!=='planter')return;
    const wide=f.w>f.d,long=Math.max(f.w,f.d)-.24,deep=Math.min(f.w,f.d),rows=deep>.55?2:1,n=Math.max(2,Math.round(long/.24));
    for(let j=0;j<rows;j++)for(let k=0;k<n;k++){
      const u=((k+.5)/n-.5)*long,v=(j-(rows-1)/2)*deep*.42+(r()-.5)*.04;
      out.push({kind:kinds[(Math.floor(k/3)+j+i)%kinds.length],...at(wide?u:v,wide?v:u),size:.62+.16*r(),turn:r()*6.28,hue:r()-.5,stretch:1,level:f.h-.07});
    }
  });
  return out;
}
const tops={flag:.004,slab:.004,coping:.018,deck:.023,lawn:.012,bed:-.040};
/** What has dropped from each tree and climber. It stays the same while others are replaced. */
function litterFor(y:YardPlan,trees:readonly YardTree[],climbers:Climber[]):Litter[]{
  const drop:Partial<Record<SpeciesId,[string,number,[number,number,number]]>>={
    shade:['laurel',.078,[1.9,1.25,.55]],citrus:['laurel',.082,[2.1,1.6,.5]],orange:['laurel',.082,[2.1,1.6,.5]],pomegranate:['birch',.048,[2.5,1.9,.5]],feather:['leaflet',.055,[2.2,1.7,.5]],myrtle:['birch',.058,[2.2,1.1,.5]],
    bougainvillea:['bract',.034,[1,1,1]],willow:['strap',.085,[2.0,1.5,.45]],
  };
  const out=new Map<string,Litter>();
  const scatter=(id:SpeciesId,x:number,v:number,reach:number,count:number)=>{
    const d=drop[id];
    if(!d)return;
    const [picture,length,tint]=d,key=picture+tint.join();
    if(!out.has(key))out.set(key,{picture,length,tint,spots:[]});
    const r=random(5100+Math.round(x*37+v*101));
    for(let i=0;i<count;i++){
      const a=r()*6.28,q=reach*Math.sqrt(r())*(.35+.95*r()),X=x+Math.cos(a)*q,Y=v+Math.sin(a)*q,on=groundAt(y,X,Y);
      if(!on||on==='water'||on==='grate'||y.fittings.some(f=>Math.hypot(f.x-X,f.y-Y)<Math.max(f.w,f.d)*.55))continue;
      out.get(key)!.spots.push({x:X,y:Y,level:tops[on],size:.7+.5*r(),turn:r()*6.28,hue:r()*1.6-.8,stretch:.3+1.1*r()});
    }
  };
  for(const t of trees)scatter(grownAs[t.kind],t.x,t.y,t.r*1.25,Math.round(26*t.r));
  for(const c of climbers)scatter(c.id,c.x+Math.sin(c.turn)*.55,c.y-Math.cos(c.turn)*.55,1.25,34);
  return [...out.values()].filter(l=>l.spots.length);
}

function climbersFor(y:YardPlan,r:()=>number):Climber[]{
  const out:Climber[]=[],step=3.05,ways=[
    {from:yard.y+.4,to:yard.Y-.5,at:(t:number)=>[yard.x,t] as const,turn:Math.PI/2,foot:[.14,0] as const},
    {from:yard.x+.7,to:yard.X-.7,at:(t:number)=>[t,yard.Y] as const,turn:0,foot:[0,-.14] as const},
    {from:yard.y+.4,to:yard.Y-.5,at:(t:number)=>[yard.X,t] as const,turn:-Math.PI/2,foot:[-.14,0] as const},
  ];
  for(const {from,to,at,turn,foot} of ways)for(let t=from+step/2;t<to-.9;t+=step*(.92+.16*r())){
    const [x,v]=at(t),along=(p:{x:number;y:number})=>turn?p.y:p.x,off=(p:{x:number;y:number})=>turn?Math.abs(p.x-x):Math.abs(p.y-v);
    // It needs soil at its foot and no hedge in front of it.
    if([-.9,0,.9].filter(d=>{const [u,w]=at(t+d);return groundAt(y,u+foot[0],w+foot[1])==='bed';}).length<2)continue;
    if(y.trees.some(q=>isScreen(q.kind)&&off(q)<1.2&&Math.abs(along(q)-t)<1.15))continue;
    out.push({id:'ivy',x,y:v,turn,width:.86+.26*r(),height:.90+.12*r()});
  }
  // One or two of them flower: the ones seen across the water, or across the lawn.
  const centre=y.pool?[(y.pool.water.x+y.pool.water.X)/2,(y.pool.water.y+y.pool.water.Y)/2]:[7.5,24];
  const best=[...out].sort((a,b)=>Math.hypot(a.x-centre[0],a.y-centre[1])-Math.hypot(b.x-centre[0],b.y-centre[1]));
  for(const c of best.filter((_,i)=>i===0||i===3))c.id='bougainvillea';
  return out;
}
