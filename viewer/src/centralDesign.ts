import { footprint,item,rect,rearWell,stop } from './plan';
import type { Gap,Item,Level,Pt } from './plan';
import { livingAbove } from './living';

export interface CentralDesign { centralTv:boolean }
export const entryDining:Pt=[10.08,14.03];
const center=5.98;
export const centralHearth=item('media',center,15.78,1.98,.28,0,1);
export const centralSeating=[
  item('rug',center,14.08,3.86,3.04),
  item('sofa',center,12.99,2.64,.94,180,3),
  item('coffee',center,14.32,1.10,.84),
  item('entryArmchair',center-1.42,14.22,.89,.86,114),
  item('entryArmchair',center+1.42,14.22,.89,.86,-114),
  item('lamp',4.33,15.40,.40,.18,25,1),
];

// G02 stays glazed in both states. The left leaf of G03 stacks to its right,
// keeping the aisle between the armchair and the dining chairs open to the garden.
export const centralSlider=(lo=8.02)=>({lo,hi:lo+1.42,right:true});
export const centralCrossing=rect(7.68,rearWell.y,9.56,rearWell.Y);
export function withCentralWall(l:Level,design?:Partial<CentralDesign>,items:Item[]=l.items){
  return l.central&&design?.centralTv?[...items,centralHearth]:items;
}

// A light source at the middle of the glass would now be inside the solid surround.
export function uncoveredGlass(g:Gap):Gap[]{
  if(g.id!=='G02'&&g.id!=='Panorama')return [g];
  const {x,X}=footprint(centralHearth);
  return [{...g,id:g.id+'-west',w:x-g.at},{...g,id:g.id+'-east',at:X,w:g.at+g.w-X}];
}

export const centralOverview=stop('Garden living',[11.46,11.48],[7.86,14.38],-.165,106,65);
export const centralViews={
  dining:stop('Entry dining',[7.63,11.63],entryDining,-.19,86,65),
  living:stop('Central living',[8.57,11.52],[5.88,14.26],-.185,87,64),
  wall:stop('TV & fireplace',[center,11.53],[center,centralHearth.y],-.114,86,61),
  layout:stop(livingAbove,[8.52,12.12],[6,13.24]),
};
