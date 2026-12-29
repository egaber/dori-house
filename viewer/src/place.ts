import { useSyncExternalStore,type ReactNode } from 'react';

/** Where the visitor stands and looks. It changes with every step, so only the maps follow it, not the whole page. */
export interface Place {x:number;y:number;yaw:number}
let place:Place={x:0,y:0,yaw:0};
const followers=new Set<()=>void>();
function follow(f:()=>void){followers.add(f);return ()=>{followers.delete(f);};}
export function moveTo({x,y,yaw}:Place){
  place={x,y,yaw};
  for(const f of followers)f();
}
export const Here=({children}:{children:(p:Place)=>ReactNode})=>children(useSyncExternalStore(follow,()=>place));