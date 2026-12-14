import { rect } from './plan';
import type { Item,Level,Pt,Rect } from './plan';

export const ceilingOptions={none:'ללא הנמכה',kitchen:'מטבח צפוני',living:'סלון צפוני',north:'מטבח וסלון צפוניים',ground:'כל קומת הקרקע'} as const;
export interface HomeDesign {
  gardenTrees:boolean;
  pergola:boolean;
  ceiling:keyof typeof ceilingOptions;
  kitchenSwap:boolean;
  curtains:boolean;
  flooring:'original'|'herringbone';
  entryStorage:'all'|'bench'|'bench-plus';
}
export const defaultHome:HomeDesign={gardenTrees:true,pergola:false,ceiling:'none',kitchenSwap:false,curtains:false,flooring:'original',entryStorage:'all'};
export function readHome(params:URLSearchParams):HomeDesign{
  const ceiling=params.get('ceiling'),entry=params.get('entryStorage');
  return {
    gardenTrees:params.get('gardenTrees')!=='off',pergola:params.get('pergola')==='on',
    ceiling:ceiling&&Object.hasOwn(ceilingOptions,ceiling)?ceiling as HomeDesign['ceiling']:'none',
    kitchenSwap:params.get('kitchenSwap')==='on',curtains:params.get('curtains')==='on',
    flooring:params.get('flooring')==='herringbone'?'herringbone':'original',
    entryStorage:entry==='bench'||entry==='bench-plus'?entry:'all',
  };
}
export function writeHome(params:URLSearchParams,d:HomeDesign){
  for(const key of Object.keys(defaultHome) as (keyof HomeDesign)[]){
    if(d[key]===defaultHome[key])params.delete(key);
    else params.set(key,typeof d[key]==='boolean'?(d[key]?'on':'off'):String(d[key]));
  }
}
export const mainEntry=(l:Level,i:Item)=>l.id==='G'&&i.k==='entryCloset'&&i.y>10;
export const extraEntry=(l:Level,i:Item)=>l.id==='G'&&i.k==='closet'&&i.style===1&&i.y>10;
export const pergolaFootprint=rect(.04,16.22,11.93,19.42);
export const pergolaPosts:Rect[]=[.15,11.82].flatMap(x=>[16.33,19.31].map(y=>rect(x-.065,y-.065,x+.065,y+.065)));
export function ceilingZones(l:Level,mode:HomeDesign['ceiling']):Rect[]{
  if(l.id!=='G'||mode==='none')return [];
  if(mode==='ground')return l.floor;
  if(mode==='north')return [rect(0,10.58,11.97,16.16)];
  const kitchen=l.items.find(i=>i.k==='kitchen'&&i.fit!=='sink-niche');
  const leftKitchen=!!kitchen&&kitchen.x<6;
  return [(mode==='kitchen')===leftKitchen?rect(0,10.58,6.12,16.16):rect(6.12,10.58,11.97,16.16)];
}
export function ceilingDrop(l:Level,at:Pt,mode:HomeDesign['ceiling']){
  return ceilingZones(l,mode).some(r=>at[0]>=r.x&&at[0]<=r.X&&at[1]>=r.y&&at[1]<=r.Y)?.15:0;
}
