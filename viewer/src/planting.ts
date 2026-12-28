import { random } from './materials';
import type { HerbKind } from './plants';
import type { SpeciesId } from './foliage';
import { groundAt,yard,yardGrounds,type YardPlan } from './yardPlans';

/** What grows between the paving, in plan metres. Tall plants stand at the walls, low ones at the edges. */
export interface Shrub {id:SpeciesId;x:number;y:number;h:number;r:number;turn:number}
/** A plant trained on a garden wall. `turn` points it into the garden. */
export interface Climber {id:SpeciesId;x:number;y:number;turn:number;width:number;height:number}
export interface Clump {kind:HerbKind;x:number;y:number;size:number;turn:number;hue:number;stretch:number;level?:number}
export interface Planting {shrubs:Shrub[];climbers:Climber[];clumps:Clump[]}

function drift(seed:number){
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
export function plantingFor(y:YardPlan):Planting{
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
    const shade=Y<yard.y||y.trees.some(t=>t.crown!=='olive'&&Math.hypot(t.x-x,t.y-Y)<t.r*.62);
    spots.push({x,y:Y,clear,wall:Math.min(x-yard.x,yard.X-x,yard.Y-Y),shade,q:r()});
  }
  const taken=[...y.trees.map(t=>({x:t.x,y:t.y,room:t.crown==='screen'?.40:.20})),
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
  return {shrubs,climbers:climbersFor(y,r),clumps};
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
    if(y.trees.some(q=>q.crown==='screen'&&off(q)<1.2&&Math.abs(along(q)-t)<1.15))continue;
    out.push({id:'ivy',x,y:v,turn,width:.86+.26*r(),height:.90+.12*r()});
  }
  // One or two of them flower: the ones seen across the water, or across the lawn.
  const centre=y.pool?[(y.pool.water.x+y.pool.water.X)/2,(y.pool.water.y+y.pool.water.Y)/2]:[7.5,24];
  const best=[...out].sort((a,b)=>Math.hypot(a.x-centre[0],a.y-centre[1])-Math.hypot(b.x-centre[0],b.y-centre[1]));
  for(const c of best.filter((_,i)=>i===0||i===3))c.id='bougainvillea';
  return out;
}
