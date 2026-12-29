/**
 * The trees a visitor can choose from, and which of them stands where. Sizes are metres,
 * some years after planting: `h` to the top of the crown and `r` out to its edge on the plan.
 */
interface TreeKind {
  id:string;name:string;he:string;note:string;h:number;r:number;
  /** Radius of the trunk that a visitor walks around. */
  stem:number;
  /** Narrow and green down to the ground, so it screens instead of shading. */
  screen?:true;
}
export const treeKinds=[
  {id:'willow',name:'Weeping willow',he:'ערבה בוכייה',note:'Thirsty. Keep its roots away from pipes and the pool.',h:5.4,r:1.85,stem:.24},
  {id:'olive',name:'Olive',he:'זית',note:'Evergreen and silver, needs little water.',h:3.7,r:1.30,stem:.22},
  {id:'carob',name:'Carob',he:'חרוב',note:'Evergreen, with the deepest shade.',h:4.1,r:1.50,stem:.20},
  {id:'pistache',name:'Chinese pistache',he:'אלה סינית',note:'Light shade in summer, red in autumn, bare in winter.',h:4.1,r:1.25,stem:.17},
  {id:'lemon',name:'Lemon',he:'לימון',note:'Evergreen, with fruit most of the year.',h:3.3,r:1.05,stem:.17},
  {id:'orange',name:'Orange',he:'תפוז',note:'Evergreen, with scented blossom in spring and fruit in winter.',h:3.4,r:1.10,stem:.17},
  {id:'pomegranate',name:'Pomegranate',he:'רימון',note:'Red flowers in spring and fruit in autumn. Bare in winter.',h:3.4,r:1.0,stem:.17},
  {id:'lagerstroemia',name:'Crape myrtle',he:'לגרסטרמיה',note:'Pink from June to September.',h:3.9,r:1.10,stem:.17},
  {id:'laurel',name:'Bay laurel',he:'ער אציל',note:'A dense evergreen column that hides the neighbours.',h:3.4,r:.75,stem:.34,screen:true},
] as const satisfies readonly TreeKind[];
export type TreeId=typeof treeKinds[number]['id'];
export const treeKind=(id:TreeId):TreeKind=>treeKinds.find(k=>k.id===id)!;
export const isScreen=(id:TreeId)=>!!treeKind(id).screen;

/** One place for a tree. `slot` names it in addresses and saved plans, such as `plan.2`. */
export interface YardTree {slot:string;x:number;y:number;h:number;r:number;kind:TreeId}
export type TreePick=TreeId|'none';
/** Trees that differ from the layout, by slot. */
export type TreePicks=Readonly<Record<string,TreePick>>;

/** A tree of another kind in the same place. It grows to its own size, within reason for the spot. */
export function replanted(tree:YardTree,pick:TreePick|undefined):YardTree|undefined{
  if(pick==='none')return;
  if(!pick||pick===tree.kind)return tree;
  const {h,r}=treeKind(pick),fit=Math.min(1.15,Math.max(.66,tree.r/r));
  return {...tree,kind:pick,r:+(r*fit).toFixed(3),h:+(h*(.4+.6*fit)).toFixed(3)};
}
export const planted=(trees:readonly YardTree[],picks:TreePicks)=>trees.flatMap(t=>replanted(t,picks[t.slot])??[]);
/** Choosing the layout's own tree again forgets the pick. */
export function pickTree(picks:TreePicks,{slot,kind}:YardTree,pick:TreePick):TreePicks{
  const {[slot]:_,...rest}=picks;
  return pick===kind?rest:{...rest,[slot]:pick};
}