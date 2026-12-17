import { installed,item,wallParts,type Installation,type InstallationKind,type Item,type Level,type Wall } from './plan';

const fitting=(k:InstallationKind,w:number,d:number,mountCm=0):Installation=>
  ({k,x:0,y:0,w,d,a:0,style:0,mountCm});
export const mounts={
  gypsum:{label:'Ceiling drop',min:5,max:50},
  pendant:{label:'Pendant drop',min:25,max:150},
  outlet:{label:'Height above floor',min:10,max:240},
} as const;
export const mountRange=(i:Installation)=>i.k==='speaker'||i.k==='downlight'?undefined:mounts[i.k];

// Keys are stable model sources, independent of the pieces on the selected drawing.
export const catalog={
  gypsum:{group:'Ceiling & electrical',name:'Gypsum ceiling',piece:fitting('gypsum',3,3,15)},
  downlight:{group:'Ceiling & electrical',name:'Recessed light',piece:fitting('downlight',.12,.12)},
  pendant:{group:'Ceiling & electrical',name:'Brass pendant',piece:fitting('pendant',.36,.36,85)},
  speaker:{group:'Ceiling & electrical',name:'Ceiling speaker',piece:fitting('speaker',.24,.24)},
  outlet:{group:'Ceiling & electrical',name:'Wall outlet',piece:fitting('outlet',.09,.02,30)},
  fig:{group:'Plants & decor',name:'Fiddle-leaf fig',piece:item('plant',0,0,.60,.60,0,2)},
  pot:{group:'Plants & decor',name:'Potted foliage',piece:item('plant',0,0,.45,.45)},
  floorLamp:{group:'Plants & decor',name:'Opal floor lamp',piece:item('lamp',0,0,.40,.18,0,1)},
  jute:{group:'Plants & decor',name:'Woven rug',piece:item('rug',0,0,2.8,2)},
  braid:{group:'Plants & decor',name:'Braided rug',piece:item('rug',0,0,1.8,1.8,0,2)},
  basket:{group:'Plants & decor',name:'Wicker basket',piece:item('hamper',0,0,.42,.42)},
  linen:{group:'Furniture',name:'Linen sofa',piece:item('sofa',0,0,2.64,.94,0,3)},
  cane:{group:'Furniture',name:'Cane lounge chair',piece:item('lounge',0,0,.78,.80)},
  rose:{group:'Furniture',name:'Rose armchair',piece:item('armchair',0,0,.85,.82,0,2)},
  stoneTable:{group:'Furniture',name:'Travertine table',piece:item('coffee',0,0,1.1,.84)},
  tea:{group:'Furniture',name:'Tea table',piece:item('coffee',0,0,.62,.62,0,2)},
  desk:{group:'Furniture',name:'Oak desk & chair',piece:item('desk',0,0,1.45,.65)},
  bed:{group:'Furniture',name:'Cane double bed',piece:item('bed',0,0,1.6,2.1)},
  nightstand:{group:'Furniture',name:'Oak bedside table',piece:item('nightstand',0,0,.48,.42,0,1)},
  shelf:{group:'Furniture',name:'Display shelves',piece:item('shelf',0,0,1.5,.4)},
  wardrobe:{group:'Furniture',name:'Wardrobe',piece:item('closet',0,0,1.65,.60)},
} satisfies Record<string,{group:string;name:string;piece:Item}>;
export type CatalogId=keyof typeof catalog;
export const catalogIds=Object.keys(catalog) as CatalogId[];
export const isCatalogId=(key:string):key is CatalogId=>Object.hasOwn(catalog,key);

export function validCatalogSize(id:CatalogId,level:Level['id'],w:number,d:number,a:number,cm:unknown){
  const i=catalog[id].piece;
  if(!installed(i))return cm===undefined;
  const range=mountRange(i);
  if(cm!==undefined&&(!range||typeof cm!=='number'||!Number.isInteger(cm)||cm<range.min||cm>range.max))return false;
  if(i.k==='gypsum')return level!=='A'&&a===0;
  return w===i.w&&d===i.d&&(i.k==='outlet'?a%90===0:a===0);
}

// Only solid wall faces that support the entire plate at its mounting height qualify.
export function outletPose(l:Level,walls:Wall[],x:number,y:number,cm:number){
  let best:{x:number;y:number;a:number}|undefined,distance=.45;
  const {w,d}=catalog.outlet.piece;
  for(const wall of walls)for(const part of wallParts(wall,l.clear)){
    if(part.type!=='wall'||part.bottom>cm/100-w/2||part.top<cm/100+w/2)continue;
    const r=part.bounds,horizontal=wall.axis==='x';
    const lo=(horizontal?r.x:r.y)+w/2,hi=(horizontal?r.X:r.Y)-w/2;
    if(hi<lo)continue;
    const along=Math.max(lo,Math.min(hi,horizontal?x:y));
    for(const sign of [-1,1]){
      const face=wall.line+sign*(wall.t+d)/2;
      const pose=horizontal?{x:along,y:face,a:sign<0?0:180}:{x:face,y:along,a:sign*90};
      const gap=Math.hypot(pose.x-x,pose.y-y);
      if(gap<distance){best=pose;distance=gap;}
    }
  }
  return best;
}
