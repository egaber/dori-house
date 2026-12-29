import { frontTreeAt } from './plan';
import { pickTree,planted,treeKinds,type TreePick,type TreePicks,type YardTree } from './trees';
import { defaultYard,yardPlan,yardPlans,type YardId } from './yardPlans';

/** What is chosen for the garden. None of it depends on the plan of the house. */
export interface GardenChoice {yard:YardId;trees:TreePicks;greenWalls:GreenWalls}
/** Climbers cover the garden walls, the walls of the lightwells, or both. */
export type GreenWalls='all'|'garden'|'wells'|'off';
const partly=['garden','wells','off'] as const;
export const greenOn=(d:Pick<GardenChoice,'greenWalls'>,part:'garden'|'wells')=>d.greenWalls==='all'||d.greenWalls===part;
export function toggleGreen(d:Pick<GardenChoice,'greenWalls'>,part:'garden'|'wells'):GreenWalls{
  const garden=greenOn(d,'garden')!==(part==='garden'),wells=greenOn(d,'wells')!==(part==='wells');
  return garden?wells?'all':'garden':wells?'wells':'off';
}
export const defaultGarden:GardenChoice={yard:defaultYard,trees:{},greenWalls:'all'};

/** The tree beside the front pool stands there with every layout. */
export const frontTree:YardTree={slot:'front',x:frontTreeAt[0],y:frontTreeAt[1],h:3.30,r:.944,kind:'olive'};
export const frontTrees=(picks:TreePicks={})=>planted([frontTree],picks);
export const rearTrees=(yard:YardId,picks:TreePicks={})=>planted(yardPlan(yard).trees,picks);
export const gardenTrees=(d:Pick<GardenChoice,'yard'|'trees'>)=>[...rearTrees(d.yard,d.trees),...frontTrees(d.trees)];
const slots=new Map([...yardPlans.flatMap(y=>y.trees),frontTree].map(t=>[t.slot,t]));
/** The layout's own tree at a place, before any choice. */
export const treeAt=(slot:string)=>slots.get(slot);
const inYard=(slot:string,yard:YardId)=>slot===frontTree.slot||slot.startsWith(`${yard}.`);
/** Picks that show in this layout. The others wait for their own. */
export const picksHere=(d:Pick<GardenChoice,'yard'|'trees'>)=>Object.keys(d.trees).filter(s=>inYard(s,d.yard));

const isPick=(v:string):v is TreePick=>v==='none'||treeKinds.some(k=>k.id===v);
/** `plan.2.olive~front.none`, or null if it names an unknown place or tree. */
export function readTrees(value:string|null):TreePicks|null{
  let picks:TreePicks={};
  if(value===null)return picks;
  const seen=new Set<string>();
  for(const entry of value.split('~')){
    const cut=entry.lastIndexOf('.'),slot=entry.slice(0,Math.max(0,cut)),pick=entry.slice(cut+1),tree=treeAt(slot);
    if(!tree||!isPick(pick)||seen.has(slot))return null;
    seen.add(slot);picks=pickTree(picks,tree,pick);
  }
  return picks;
}
export function readGarden(params:URLSearchParams):GardenChoice|null{
  const id=params.get('garden'),yard=id===null?defaultYard:yardPlans.find(y=>y.id===id)?.id;
  const trees=readTrees(params.get('trees')),green=params.get('greenWalls'),greenWalls=green===null?'all':partly.find(v=>v===green);
  return yard&&trees&&greenWalls?{yard,trees,greenWalls}:null;
}
export function writeGarden(params:URLSearchParams,{yard,trees,greenWalls}:GardenChoice){
  const picks=[...slots.keys()].filter(s=>trees[s]).map(s=>`${s}.${trees[s]}`).join('~');
  for(const [key,value] of [['garden',yard===defaultYard?'':yard],['trees',picks],['greenWalls',greenWalls==='all'?'':greenWalls]]){
    if(value)params.set(key,value);else params.delete(key);
  }
}