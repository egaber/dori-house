import { Group,Mesh } from 'three';
import { Batch } from './batch';
import type { Nursery } from './foliage';
import { frontTrees,greenOn,type GardenChoice } from './gardenChoices';
import { growLawn } from './lawn';
import { random } from './materials';
import { frontTreeAt,inside,rect,southLawns } from './plan';
import { mainPlan } from './plans';
import { seedling,type Clump,type Planting } from './planting';
import { plant,type YardMaterials } from './yard';

/** Stepping stones from the lawn to the pool, and the bed along the wall to the parking. */
export const steps=[0,1,2].map(j=>rect(4.69,-1.39-j*.72,5.85,-.85-j*.72));
const strip=rect(8.30,-4.755,9.09,-1.858);
// The earlier drawings plant their own screens along these walls, and only this lawn lies beside the pool.
const lawns=southLawns.slice(0,mainPlan?2:1),level=mainPlan?0:.01;

function scheme(d:GardenChoice):Planting{
  const r=random(6007),clumps:Clump[]=[],[x,y]=frontTreeAt;
  const add=(kind:Clump['kind'],x:number,y:number,size:number,level=.012)=>clumps.push({kind,x,y,size:size*(.9+.2*r()),turn:r()*6.28,hue:r()-.5,stretch:.9+.2*r(),level});
  if(mainPlan){
    // Tall growth against the wall, lavender along the paving.
    for(let i=0;i<5;i++)add(i%2?'fountain':'agapanthus',8.86,-4.45+i*.58,.86);
    for(let i=0;i<8;i++)add('lavender',8.47+(r()-.5)*.05,-4.58+i*.355,.62);
    for(let i=0;i<5;i++)add('gazania',8.66+(r()-.5)*.08,-4.2+i*.56,.9);
  }
  for(let i=0;i<13;i++){const a=i*2.4,q=.16+.24*Math.sqrt(i/13);add('mondo',x+q*Math.cos(a),y+q*Math.sin(a),.72,.055);}
  return {
    trees:frontTrees(d.trees).map(seedling),shrubs:[],clumps,
    climbers:mainPlan?[
      {id:'bougainvillea',x:.075,y:-1.42,turn:Math.PI/2,width:.62,height:.70},
      ...(greenOn(d,'garden')?[]:[{id:'ivy' as const,x:9.085,y:-3.30,turn:-Math.PI/2,width:.98,height:.72}]),
    ]:[],
    litter:mainPlan?[{picture:'bract',length:.034,tint:[1,1,1],spots:Array.from({length:26},()=>({x:.15+1.5*r()**1.6,y:-1.5+(r()-.5)*1.3,level:.012,size:.7+.5*r(),turn:r()*6.28,hue:r()-.5,stretch:.3+r()}))}]:[],
  };
}

/** The garden between the front pool and the south living room. */
export function frontGarden(d:GardenChoice,m:YardMaterials,nursery:Nursery){
  const group=new Group(),planting=scheme(d),plants=plant(planting,nursery),b=new Batch(),[x,y]=frontTreeAt;
  group.name='Front garden';
  for(const s of steps)b.box((s.x+s.X)/2,(s.y+s.Y)/2,.006,s.X-s.x,s.Y-s.y,.026,m.slab,.008);
  if(mainPlan)b.block(strip,.001,.008,m.bed);
  b.cyl(x,y,.02,.455,.45,.034,m.bed,36);
  const lawn=growLawn(lawns,(u,v)=>lawns.some(q=>inside(q,u,v))&&!steps.some(q=>inside(q,u,v))&&Math.hypot(u-x,v-y)>.62,level,m.lawn.map!);
  const beds=b.finish('Front beds');
  group.add(beds,plants.group,lawn.group);
  return {group,plants,lawn,replant(trees:GardenChoice['trees']){plants.replant(frontTrees(trees).map(seedling),planting.litter);},dispose(){
    plants.dispose();lawn.dispose();group.removeFromParent();
    beds.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
  }};
}
export type FrontGarden=ReturnType<typeof frontGarden>;
