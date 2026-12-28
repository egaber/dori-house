import { Group } from 'three';
import { Batch } from './batch';
import type { Nursery } from './foliage';
import { growLawn } from './lawn';
import { random } from './materials';
import { inside,rect,southLawns,trees } from './plan';
import type { Clump,Planting } from './planting';
import { plant,type YardMaterials } from './yard';

/** Stepping stones from the lawn to the pool, and the bed along the wall to the parking. */
export const steps=[0,1,2].map(j=>rect(4.69,-1.39-j*.72,5.85,-.85-j*.72));
const strip=rect(8.30,-4.755,9.09,-1.858);
const [olive]=trees;

function scheme():Planting{
  const r=random(6007),clumps:Clump[]=[];
  const add=(kind:Clump['kind'],x:number,y:number,size:number,level=.012)=>clumps.push({kind,x,y,size:size*(.9+.2*r()),turn:r()*6.28,hue:r()-.5,stretch:.9+.2*r(),level});
  // Tall growth against the wall, lavender along the paving.
  for(let i=0;i<5;i++)add(i%2?'fountain':'agapanthus',8.86,-4.45+i*.58,.86);
  for(let i=0;i<8;i++)add('lavender',8.47+(r()-.5)*.05,-4.58+i*.355,.62);
  for(let i=0;i<5;i++)add('gazania',8.66+(r()-.5)*.08,-4.2+i*.56,.9);
  for(let i=0;i<13;i++){const a=i*2.4,q=.16+.24*Math.sqrt(i/13);add('mondo',olive[0]+q*Math.cos(a),olive[1]+q*Math.sin(a),.72,.055);}
  return {
    trees:[{id:'olive',x:olive[0],y:olive[1],h:3.30,r:1.18,turn:2.2}],shrubs:[],clumps,
    climbers:[
      {id:'bougainvillea',x:.005,y:-1.42,turn:Math.PI/2,width:.62,height:.70},
      {id:'ivy',x:9.085,y:-3.30,turn:-Math.PI/2,width:.98,height:.72},
    ],
    litter:[{picture:'bract',length:.034,tint:[1,1,1],spots:Array.from({length:26},()=>({x:.15+1.5*r()**1.6,y:-1.5+(r()-.5)*1.3,level:.012,size:.7+.5*r(),turn:r()*6.28,hue:r()-.5,stretch:.3+r()}))}],
  };
}

/** The courtyard between the front pool and the south living room of 26-20 Main. */
export function frontGarden(m:YardMaterials,nursery:Nursery){
  const group=new Group(),plants=plant(scheme(),nursery),b=new Batch();
  group.name='Front garden';
  for(const s of steps)b.box((s.x+s.X)/2,(s.y+s.Y)/2,.006,s.X-s.x,s.Y-s.y,.026,m.slab,.008);
  b.block(strip,.001,.008,m.bed);
  b.cyl(olive[0],olive[1],.02,.455,.45,.034,m.bed,36);
  const lawn=growLawn(southLawns.slice(0,2),(x,y)=>southLawns.slice(0,2).some(q=>inside(q,x,y))&&!steps.some(q=>inside(q,x,y))&&Math.hypot(x-olive[0],y-olive[1])>.62,0,m.lawn.map!);
  group.add(b.finish('Front beds'),plants.group,lawn.group);
  return {group,trees:plants.trees,beds:plants.beds,lawn};
}
export type FrontGarden=ReturnType<typeof frontGarden>;
