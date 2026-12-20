import { footprint,item,rect,rearWell,stop } from './plan';
import type { Gap,Item,Level,Pt,Rect } from './plan';
import { livingAbove } from './living';

export interface CentralDesign { centralTv:boolean;tvHeight:number }
export const isCentralPlan=(id:string)=>id==='central'||id==='north-tv';
// The maximum slider setting means a solid wall up to the ceiling.
export const tvHeightRange={min:100,max:300};
export const tvTransom='TV transom';
export function readTvHeight(params:URLSearchParams){
  const cm=Number(params.get('tvHeight'));
  return Number.isInteger(cm)&&cm>=tvHeightRange.min&&cm<=tvHeightRange.max?cm:tvHeightRange.max;
}
export function writeTvHeight(params:URLSearchParams,cm:number){
  if(cm===tvHeightRange.max)params.delete('tvHeight');
  else params.set('tvHeight',String(cm));
}
export const tvTop=(l:Level,cm=tvHeightRange.max)=>cm===tvHeightRange.max?l.clear:Math.min(l.clear,cm/100);
export const entryDining:Pt=[10.08,14.03];
export const northTvDining:Pt=[9.82,14.26];
const center=5.98;
// Keep the fire at the same position and meet the inside face of the garden wall at 15.94 m.
export const centralHearth=item('media',center,15.79,1.98,.30,0,1);
export const centralSeating=[
  item('rug',center,14.08,3.86,3.04),
  item('sofa',center,12.99,2.64,.94,180,3),
  item('coffee',center,14.32,1.10,.84),
  item('entryArmchair',center-1.42,14.22,.89,.86,114),
  item('entryArmchair',center+1.42,14.22,.89,.86,-114),
  item('lamp',4.33,15.40,.40,.18,25,1),
];
// 16 Dec: 3.49 m from the inner garden face to the sofa back, 4.51 m across the chairs.
export const northTvSeating=[
  item('rug',center,14.54,3.50,2.70),
  item('sofa',center,12.92,2.64,.94,180,3),
  item('coffee',center,14.42,1.40,1.24),
  item('entryArmchair',center-1.825,14.56,1.04,.86,90),
  item('entryArmchair',center+1.825,14.56,1.04,.86,-90),
];

// The left leaf of G03 stacks to its right, clear of the TV wall in both states.
export const centralSlider=(lo=8.02)=>({lo,hi:lo+1.42,right:true});
export const centralCrossing=rect(7.68,rearWell.y,9.56,rearWell.Y);
export function withCentralWall(l:Level,design?:Partial<CentralDesign>,items:Item[]=l.items){
  return l.central&&design?.centralTv?[...items,centralHearth]:items;
}

// Leave a full-thickness pier between the two jambs. Only the east side of
// Panorama carries the sliding leaf; copying it to the west would cut a second passage.
export function uncoveredGlass(g:Gap,{x,X}:Pick<Rect,'x'|'X'>=footprint(centralHearth)):Gap[]{
  if(g.id!=='G02'&&g.id!=='Panorama')return [g];
  const end=g.at+g.w;
  if(end<=x||g.at>=X)return [g];
  const sides:Gap[]=[];
  if(g.at<x)sides.push({...g,id:g.id+'-west',w:x-g.at,pass:false,slider:undefined});
  if(end>X)sides.push({...g,id:g.id+'-east',at:X,w:end-X,pass:!!g.slider});
  return sides;
}

export const centralOverview=stop('Garden living',[11.46,11.48],[7.86,14.38],-.165,106,65);
export const centralViews={
  dining:stop('Entry dining',[7.63,11.63],entryDining,-.19,86,65),
  living:stop('Central living',[8.57,11.52],[5.88,14.26],-.185,87,64),
  wall:stop('TV & fireplace',[center,11.53],[center,centralHearth.y],-.114,86,61),
  facade:stop('Garden glazing',[center,22.68],[center,16.05],.015,96),
  layout:stop(livingAbove,[8.52,12.12],[6,13.24]),
};
